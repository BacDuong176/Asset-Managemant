import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { restoreDatabaseFromFile, isValidSqliteBuffer, isValidSqliteFile } from '@/lib/database-utils';
import os from 'os';
import path from 'path';
import fs from 'fs';

export async function POST(request: NextRequest) {
  const session = await getSession(request);
  if (!session || session.role !== 'ADMIN') {
    return NextResponse.json(
      { error: 'Chỉ tài khoản quản trị viên mới có quyền khôi phục cơ sở dữ liệu.' },
      { status: 403 }
    );
  }

  const contentType = request.headers.get('content-type') || '';

  try {
    // ─── Trường hợp 1: Tải file lên từ máy tính (Multipart Form Data) ───
    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file') as File | null;

      if (!file) {
        return NextResponse.json(
          { error: 'Vui lòng chọn file sao lưu (.db hoặc .sqlite) để khôi phục.' },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      if (buffer.length < 16) {
        return NextResponse.json(
          { error: 'File sao lưu không hợp lệ hoặc rỗng.' },
          { status: 400 }
        );
      }

      if (!isValidSqliteBuffer(buffer)) {
        return NextResponse.json(
          { error: 'Tệp tải lên không phải là cơ sở dữ liệu SQLite 3 hợp lệ.' },
          { status: 400 }
        );
      }

      // Lưu ra file tạm để khôi phục
      const tempPath = path.join(
        os.tmpdir(),
        `itam-restore-${Date.now()}-${Math.random().toString(36).substring(7)}.db`
      );
      fs.writeFileSync(tempPath, buffer);

      try {
        const result = await restoreDatabaseFromFile(tempPath);
        return NextResponse.json({
          success: true,
          message: 'Khôi phục cơ sở dữ liệu thành công!',
          userCount: result.userCount,
        });
      } finally {
        if (fs.existsSync(tempPath)) {
          try { fs.unlinkSync(tempPath); } catch {}
        }
      }
    }

    // ─── Trường hợp 2: Khôi phục từ đường dẫn file trên máy chủ (JSON) ───
    const body = await request.json();
    const { sourcePath } = body;

    if (!sourcePath || typeof sourcePath !== 'string' || !sourcePath.trim()) {
      return NextResponse.json(
        { error: 'Vui lòng nhập đường dẫn file sao lưu trên máy chủ.' },
        { status: 400 }
      );
    }

    const resolvedPath = path.resolve(sourcePath.trim());
    if (!fs.existsSync(resolvedPath)) {
      return NextResponse.json(
        { error: `Không tìm thấy file sao lưu tại đường dẫn: ${resolvedPath}` },
        { status: 404 }
      );
    }

    if (!isValidSqliteFile(resolvedPath)) {
      return NextResponse.json(
        { error: 'Tệp tại đường dẫn đã chỉ định không phải là cơ sở dữ liệu SQLite 3 hợp lệ.' },
        { status: 400 }
      );
    }

    const result = await restoreDatabaseFromFile(resolvedPath);
    return NextResponse.json({
      success: true,
      message: 'Khôi phục cơ sở dữ liệu thành công!',
      sourcePath: resolvedPath,
      userCount: result.userCount,
    });
  } catch (error) {
    console.error('Database restore error:', error);
    return NextResponse.json(
      { error: 'Lỗi trong quá trình khôi phục: ' + (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}

