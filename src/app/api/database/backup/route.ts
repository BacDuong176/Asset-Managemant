import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { createDatabaseBackup } from '@/lib/database-utils';
import os from 'os';
import path from 'path';
import fs from 'fs';

export async function GET(request: NextRequest) {
  const session = await getSession(request);
  if (!session || session.role !== 'ADMIN') {
    return NextResponse.json(
      { error: 'Chỉ tài khoản quản trị viên mới có quyền sao lưu cơ sở dữ liệu.' },
      { status: 403 }
    );
  }

  try {
    const tempBackupPath = path.join(
      os.tmpdir(),
      `itam-backup-${Date.now()}-${Math.random().toString(36).substring(7)}.db`
    );

    await createDatabaseBackup(tempBackupPath);

    const fileBuffer = fs.readFileSync(tempBackupPath);
    try {
      fs.unlinkSync(tempBackupPath);
    } catch {}

    const now = new Date();
    const dateStr = now.toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `itam-database-backup-${dateStr}.db`;

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/x-sqlite3',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': String(fileBuffer.length),
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    });
  } catch (error) {
    console.error('Database backup GET error:', error);
    return NextResponse.json(
      { error: 'Không thể tạo bản sao lưu: ' + (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession(request);
  if (!session || session.role !== 'ADMIN') {
    return NextResponse.json(
      { error: 'Chỉ tài khoản quản trị viên mới có quyền sao lưu cơ sở dữ liệu.' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const { targetPath } = body;

    if (!targetPath || typeof targetPath !== 'string' || !targetPath.trim()) {
      return NextResponse.json(
        { error: 'Vui lòng nhập đường dẫn tệp sao lưu hợp lệ.' },
        { status: 400 }
      );
    }

    let resolvedPath = targetPath.trim();
    // Tự động thêm đuôi .db nếu người dùng chưa chỉ định
    if (!resolvedPath.endsWith('.db') && !resolvedPath.endsWith('.sqlite')) {
      resolvedPath += '.db';
    }

    const { size } = await createDatabaseBackup(resolvedPath);

    return NextResponse.json({
      success: true,
      message: 'Đã sao lưu cơ sở dữ liệu thành công!',
      path: resolvedPath,
      sizeBytes: size,
    });
  } catch (error) {
    console.error('Database backup POST error:', error);
    return NextResponse.json(
      { error: 'Không thể sao lưu tới đường dẫn đã chọn: ' + (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}

