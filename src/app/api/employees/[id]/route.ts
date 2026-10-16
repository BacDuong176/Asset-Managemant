import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = params;
  const employee = await prisma.employee.findUnique({
    where: { id },
    include: {
      _count: { select: { assetAssignments: { where: { status: 'ACTIVE' } } } },
    },
  });
  if (!employee) return NextResponse.json({ error: 'Không tìm thấy nhân viên' }, { status: 404 });

  return NextResponse.json({ ...employee, assetCount: employee._count.assetAssignments });
}

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = params;
  try {
    const body = await request.json();
    const { employeeCode, fullName, email, department, position, status } = body;

    const employee = await prisma.employee.update({
      where: { id },
      data: {
        employeeCode: employeeCode || undefined,
        fullName: fullName || undefined,
        email: email || undefined,
        department: department || undefined,
        position: position || undefined,
        status: status || undefined,
      },
    });

    return NextResponse.json(employee);
  } catch (error) {
    console.error('Error updating employee:', error);
    return NextResponse.json({ error: 'Lỗi cập nhật nhân viên' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = params;
  try {
    // Check for active assignments
    const activeAssignments = await prisma.assetAssignment.count({
      where: { employeeId: id, status: 'ACTIVE' },
    });
    if (activeAssignments > 0) {
      return NextResponse.json(
        { error: 'Nhân viên đang có thiết bị được cấp phát, không thể xóa' },
        { status: 400 }
      );
    }

    await prisma.employee.delete({ where: { id } });
    return NextResponse.json({ message: 'Đã xóa nhân viên' });
  } catch (error) {
    console.error('Error deleting employee:', error);
    return NextResponse.json({ error: 'Lỗi xóa nhân viên' }, { status: 500 });
  }
}
