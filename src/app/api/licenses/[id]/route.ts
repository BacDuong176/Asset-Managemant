import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = params;
  let license = await prisma.softwareLicense.findUnique({ where: { id } });
  if (!license) return NextResponse.json({ error: 'Không tìm thấy license' }, { status: 404 });

  if (license.status === 'ACTIVE' && license.expirationDate && new Date(license.expirationDate) < new Date()) {
    license = await prisma.softwareLicense.update({
      where: { id },
      data: { status: 'EXPIRED' },
    });
  }

  return NextResponse.json(license);
}

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = params;
  try {
    const body = await request.json();
    const { softwareName, licenseKey, vendor, seatsTotal, purchaseDate, expirationDate, notes, status } = body;

    let computedStatus = status;
    if (expirationDate) {
      const exp = new Date(expirationDate);
      exp.setHours(23, 59, 59, 999);
      if (exp < new Date()) {
        computedStatus = 'EXPIRED';
      } else if (!computedStatus || computedStatus === 'EXPIRED') {
        computedStatus = 'ACTIVE';
      }
    } else {
      computedStatus = 'ACTIVE';
    }

    const license = await prisma.softwareLicense.update({
      where: { id },
      data: {
        softwareName,
        licenseKey,
        vendor: vendor || null,
        seatsTotal: seatsTotal ? parseInt(seatsTotal, 10) : undefined,
        purchaseDate: purchaseDate ? new Date(purchaseDate) : null,
        expirationDate: expirationDate ? new Date(expirationDate) : null,
        status: computedStatus,
        notes: notes || null,
      },
    });

    return NextResponse.json(license);
  } catch (error) {
    console.error('Error updating license:', error);
    return NextResponse.json({ error: 'Lỗi cập nhật license' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = params;
  try {
    // Delete associated assignments first
    await prisma.licenseAssignment.deleteMany({ where: { licenseId: id } });
    await prisma.softwareLicense.delete({ where: { id } });
    return NextResponse.json({ message: 'Đã xóa license' });
  } catch (error) {
    console.error('Error deleting license:', error);
    return NextResponse.json({ error: 'Lỗi xóa license' }, { status: 500 });
  }
}
