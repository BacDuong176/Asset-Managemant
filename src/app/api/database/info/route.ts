import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getDatabaseInfo } from '@/lib/database-utils';

export async function GET(request: NextRequest) {
  const session = await getSession(request);
  if (!session || session.role !== 'ADMIN') {
    return NextResponse.json(
      { error: 'Chỉ tài khoản quản trị viên mới có quyền xem thông tin cơ sở dữ liệu.' },
      { status: 403 }
    );
  }

  try {
    const info = await getDatabaseInfo();
    return NextResponse.json(info);
  } catch (error) {
    console.error('Database info error:', error);
    return NextResponse.json(
      { error: 'Không thể lấy thông tin cơ sở dữ liệu: ' + (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}

