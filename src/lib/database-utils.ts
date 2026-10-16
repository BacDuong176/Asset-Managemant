import path from 'path';
import fs from 'fs';
import { prisma } from '@/lib/prisma';

/**
 * Trả về đường dẫn tuyệt đối đến file SQLite đang hoạt động
 */
export function getDatabasePath(): string {
  const defaultAgentDb = 'C:\\Program Files\\ITAM\\database\\itam.db';
  const rawUrl = process.env.DATABASE_URL;

  if (rawUrl) {
    let cleanPath = rawUrl.replace(/^file:\/\/\/?/, '').replace(/^file:/, '');
    if (/^\/[a-zA-Z]:/.test(cleanPath)) {
      cleanPath = cleanPath.substring(1);
    }
    cleanPath = path.normalize(cleanPath);
    if (path.isAbsolute(cleanPath)) {
      return cleanPath;
    }
    const abs = path.resolve(process.cwd(), cleanPath);
    if (fs.existsSync(abs)) return abs;
  }

  // Ưu tiên đường dẫn mặc định của ITAM Server Agent nếu file tồn tại
  if (fs.existsSync(defaultAgentDb)) {
    return defaultAgentDb;
  }

  // Thử tương đối với process.cwd()
  const absPrisma = path.resolve(process.cwd(), 'prisma', 'dev.db');
  if (fs.existsSync(absPrisma)) return absPrisma;

  return path.resolve(process.cwd(), 'prisma/dev.db');
}

/**
 * Kiểm tra xem buffer có phải là tệp SQLite 3 hợp lệ hay không
 * SQLite 3 file magic header bắt đầu bằng 16 bytes: "SQLite format 3\0"
 */
export function isValidSqliteBuffer(buffer: Buffer): boolean {
  if (!buffer || buffer.length < 16) return false;
  const magic = buffer.subarray(0, 16).toString('utf-8');
  return magic.startsWith('SQLite format 3');
}

/**
 * Kiểm tra xem file có phải là tệp SQLite 3 hợp lệ hay không
 */
export function isValidSqliteFile(filePath: string): boolean {
  if (!fs.existsSync(filePath)) return false;
  try {
    const stat = fs.statSync(filePath);
    if (stat.size < 16) return false;
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(16);
    fs.readSync(fd, buf, 0, 16, 0);
    fs.closeSync(fd);
    return isValidSqliteBuffer(buf);
  } catch {
    return false;
  }
}

/**
 * Tạo bản snapshot sao lưu SQLite tại đường dẫn đích
 */
export async function createDatabaseBackup(targetPath: string): Promise<{ size: number }> {
  const targetDir = path.dirname(targetPath);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  // Xóa file cũ nếu đã tồn tại ở targetPath để VACUUM INTO không bị lỗi
  if (fs.existsSync(targetPath)) {
    fs.unlinkSync(targetPath);
  }

  const escapedTarget = targetPath.replace(/\\/g, '/');
  try {
    await prisma.$executeRawUnsafe(`VACUUM INTO '${escapedTarget}'`);
  } catch (vacuumErr) {
    console.warn('[Database Backup] VACUUM INTO thất bại, chuyển sang sao chép trực tiếp:', vacuumErr);
    const srcPath = getDatabasePath();
    if (!fs.existsSync(srcPath)) {
      throw new Error(`Không tìm thấy file cơ sở dữ liệu nguồn: ${srcPath}`);
    }
    fs.copyFileSync(srcPath, targetPath);
  }

  if (!isValidSqliteFile(targetPath)) {
    throw new Error('File sao lưu được tạo không phải là SQLite hợp lệ.');
  }

  const stat = fs.statSync(targetPath);
  return { size: stat.size };
}

/**
 * Khôi phục cơ sở dữ liệu từ file mới
 */
export async function restoreDatabaseFromFile(newDbFilePath: string): Promise<{ userCount: number }> {
  if (!isValidSqliteFile(newDbFilePath)) {
    throw new Error('Tệp tải lên không phải là cơ sở dữ liệu SQLite 3 hợp lệ.');
  }

  const currentDbPath = getDatabasePath();
  const dbDir = path.dirname(currentDbPath);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  const backupBeforeRestorePath = currentDbPath + '.pre-restore.bak';

  // 1. Sao lưu tạm thời file hiện tại để rollback nếu khôi phục lỗi
  if (fs.existsSync(currentDbPath)) {
    fs.copyFileSync(currentDbPath, backupBeforeRestorePath);
  }

  try {
    // 2. Ngắt kết nối Prisma để giải phóng lock
    await prisma.$disconnect();

    // 3. Ghi đè file database mới
    fs.copyFileSync(newDbFilePath, currentDbPath);

    // 4. Xóa các file journal / WAL cũ nếu có
    const journalPath = currentDbPath + '-journal';
    const walPath = currentDbPath + '-wal';
    const shmPath = currentDbPath + '-shm';
    if (fs.existsSync(journalPath)) try { fs.unlinkSync(journalPath); } catch {}
    if (fs.existsSync(walPath)) try { fs.unlinkSync(walPath); } catch {}
    if (fs.existsSync(shmPath)) try { fs.unlinkSync(shmPath); } catch {}

    // 5. Kết nối lại và kiểm tra truy vấn
    await prisma.$connect();
    const userCount = await prisma.user.count();

    // 6. Xóa file backup rollback sau khi thành công
    if (fs.existsSync(backupBeforeRestorePath)) {
      try { fs.unlinkSync(backupBeforeRestorePath); } catch {}
    }

    return { userCount };
  } catch (error) {
    console.error('[Database Restore] Lỗi khi khôi phục cơ sở dữ liệu:', error);
    // Rollback lại file cũ nếu có
    if (fs.existsSync(backupBeforeRestorePath)) {
      try {
        fs.copyFileSync(backupBeforeRestorePath, currentDbPath);
        await prisma.$connect();
      } catch (rollbackErr) {
        console.error('[Database Restore] Rollback thất bại:', rollbackErr);
      }
    }
    throw error;
  }
}

/**
 * Lấy thông tin thống kê về cơ sở dữ liệu hiện tại
 */
export async function getDatabaseInfo() {
  const dbPath = getDatabasePath();
  let size = 0;
  let lastModified: Date | null = null;
  let exists = false;

  if (fs.existsSync(dbPath)) {
    exists = true;
    const stat = fs.statSync(dbPath);
    size = stat.size;
    lastModified = stat.mtime;
  }

  const [
    totalUsers,
    totalAssets,
    totalEmployees,
    totalLicenses,
    totalAssignments,
    totalMaintenance,
  ] = await Promise.all([
    prisma.user.count().catch(() => 0),
    prisma.hardwareAsset.count().catch(() => 0),
    prisma.employee.count().catch(() => 0),
    prisma.softwareLicense.count().catch(() => 0),
    prisma.assetAssignment.count().catch(() => 0),
    prisma.maintenanceLog.count().catch(() => 0),
  ]);

  return {
    databasePath: dbPath,
    exists,
    sizeBytes: size,
    lastModified,
    stats: {
      users: totalUsers,
      hardwareAssets: totalAssets,
      employees: totalEmployees,
      licenses: totalLicenses,
      assignments: totalAssignments,
      maintenanceLogs: totalMaintenance,
    },
  };
}

