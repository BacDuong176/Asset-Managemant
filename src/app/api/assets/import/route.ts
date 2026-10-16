import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import * as XLSX from 'xlsx';

// Expected headers (flexible matching)
const HEADER_MAP: Record<string, string> = {
  'mã ts': 'assetTag',
  'ma ts': 'assetTag',
  'asset tag': 'assetTag',
  assettag: 'assetTag',
  'tên thiết bị': 'name',
  'ten thiet bi': 'name',
  name: 'name',
  'danh mục': 'category',
  'danh muc': 'category',
  category: 'category',
  'thương hiệu': 'brand',
  'thuong hieu': 'brand',
  brand: 'brand',
  model: 'model',
  'số serial': 'serialNumber',
  'so serial': 'serialNumber',
  serialnumber: 'serialNumber',
  'serial number': 'serialNumber',
  'thông số kỹ thuật': 'specifications',
  'thong so ky thuat': 'specifications',
  specifications: 'specifications',
  'ngày mua': 'purchaseDate',
  'ngay mua': 'purchaseDate',
  purchasedate: 'purchaseDate',
  'hết bảo hành': 'warrantyExpiry',
  'het bao hanh': 'warrantyExpiry',
  warrantyexpiry: 'warrantyExpiry',
  'trạng thái': 'status',
  'trang thai': 'status',
  status: 'status',
  'ghi chú': 'notes',
  'ghi chu': 'notes',
  notes: 'notes',
};

const STATUS_REVERSE_MAP: Record<string, string> = {
  'sẵn có': 'AVAILABLE',
  'san co': 'AVAILABLE',
  available: 'AVAILABLE',
  'đang sử dụng': 'IN_USE',
  'dang su dung': 'IN_USE',
  in_use: 'IN_USE',
  'in use': 'IN_USE',
  'đang bảo trì': 'UNDER_MAINTENANCE',
  'dang bao tri': 'UNDER_MAINTENANCE',
  under_maintenance: 'UNDER_MAINTENANCE',
  'hỏng': 'BROKEN',
  hong: 'BROKEN',
  broken: 'BROKEN',
  'đã thanh lý': 'LIQUIDATED',
  'da thanh ly': 'LIQUIDATED',
  liquidated: 'LIQUIDATED',
};

function normalizeHeader(header: string): string {
  return header.toLowerCase().trim();
}

function parseDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value === 'number') {
    // Excel serial date
    const date = XLSX.SSF.parse_date_code(value);
    if (date) {
      return new Date(date.y, date.m - 1, date.d);
    }
  }
  const parsed = new Date(String(value));
  return isNaN(parsed.getTime()) ? null : parsed;
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json(
        { error: 'Vui lòng chọn file Excel để import' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });

    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
      return NextResponse.json(
        { error: 'File Excel không có sheet nào' },
        { status: 400 }
      );
    }

    const worksheet = workbook.Sheets[sheetName];
    const rawRows = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as unknown[][];

    if (rawRows.length < 2) {
      return NextResponse.json(
        { error: 'File Excel không có dữ liệu' },
        { status: 400 }
      );
    }

    // Map headers
    const headerRow = rawRows[0] as string[];
    const fieldMap: Record<number, string> = {};
    headerRow.forEach((h, idx) => {
      const normalized = normalizeHeader(String(h || ''));
      const field = HEADER_MAP[normalized];
      if (field) fieldMap[idx] = field;
    });

    const errors: { row: number; message: string }[] = [];
    const toCreate: Record<string, unknown>[] = [];

    for (let i = 1; i < rawRows.length; i++) {
      const row = rawRows[i] as unknown[];
      if (!row || row.every((cell) => cell === null || cell === undefined || cell === '')) {
        continue; // skip empty rows
      }

      const rowNum = i + 1;
      const data: Record<string, unknown> = {};

      Object.entries(fieldMap).forEach(([idxStr, field]) => {
        const idx = parseInt(idxStr);
        data[field] = row[idx];
      });

      const assetTag = data.assetTag ? String(data.assetTag).trim() : '';
      const name = data.name ? String(data.name).trim() : '';
      const category = data.category ? String(data.category).trim() : '';

      if (!assetTag) {
        errors.push({ row: rowNum, message: 'Thiếu mã tài sản (Mã TS)' });
        continue;
      }
      if (!name) {
        errors.push({ row: rowNum, message: 'Thiếu tên thiết bị' });
        continue;
      }
      if (!category) {
        errors.push({ row: rowNum, message: 'Thiếu danh mục' });
        continue;
      }

      // Normalize status
      let statusRaw = data.status ? String(data.status).trim() : '';
      const statusNormalized = STATUS_REVERSE_MAP[statusRaw.toLowerCase()] || 'AVAILABLE';

      toCreate.push({
        assetTag,
        name,
        category,
        brand: data.brand ? String(data.brand).trim() : null,
        model: data.model ? String(data.model).trim() : null,
        serialNumber: data.serialNumber ? String(data.serialNumber).trim() : null,
        specifications: data.specifications ? String(data.specifications).trim() : null,
        purchaseDate: parseDate(data.purchaseDate),
        warrantyExpiry: parseDate(data.warrantyExpiry),
        status: statusNormalized,
        notes: data.notes ? String(data.notes).trim() : null,
      });
    }

    if (toCreate.length === 0 && errors.length === 0) {
      return NextResponse.json(
        { error: 'Không có dữ liệu hợp lệ để import' },
        { status: 400 }
      );
    }

    // Check for duplicate assetTags within import data
    const importTags = toCreate.map((r) => r.assetTag as string);
    const uniqueImportTags = new Set(importTags);
    if (uniqueImportTags.size !== importTags.length) {
      const duplicates: string[] = [];
      const seen = new Set<string>();
      importTags.forEach((tag) => {
        if (seen.has(tag)) duplicates.push(tag);
        seen.add(tag);
      });
      return NextResponse.json(
        { error: `File có mã tài sản trùng nhau: ${duplicates.join(', ')}` },
        { status: 400 }
      );
    }

    // Check existing tags in DB
    const existingAssets = await prisma.hardwareAsset.findMany({
      where: { assetTag: { in: importTags } },
      select: { assetTag: true },
    });

    const existingTags = new Set(existingAssets.map((a) => a.assetTag));
    const finalCreate = toCreate.filter((r) => {
      if (existingTags.has(r.assetTag as string)) {
        errors.push({
          row: importTags.indexOf(r.assetTag as string) + 2,
          message: `Mã tài sản "${r.assetTag}" đã tồn tại trong hệ thống`,
        });
        return false;
      }
      return true;
    });

    let successCount = 0;
    if (finalCreate.length > 0) {
      await prisma.hardwareAsset.createMany({
        data: finalCreate as Parameters<typeof prisma.hardwareAsset.createMany>[0]['data'],
      });
      successCount = finalCreate.length;
    }

    return NextResponse.json({
      success: successCount,
      errors,
      message: `Import thành công ${successCount} tài sản${errors.length > 0 ? `, ${errors.length} lỗi` : ''}`,
    });
  } catch (error) {
    console.error('Import assets error:', error);
    return NextResponse.json(
      { error: 'Lỗi khi import file Excel' },
      { status: 500 }
    );
  }
}
