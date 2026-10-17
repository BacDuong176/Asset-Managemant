import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import * as XLSX from 'xlsx';

export const dynamic = 'force-dynamic';

const HEADER_MAP: Record<string, string> = {
  // Mã nhân viên
  'mã nhân viên': 'employeeCode',
  'mã nv': 'employeeCode',
  'ma nhan vien': 'employeeCode',
  'ma nv': 'employeeCode',
  'employee code': 'employeeCode',
  'employeecode': 'employeeCode',
  'code': 'employeeCode',

  // Họ và tên
  'họ và tên': 'fullName',
  'họ tên': 'fullName',
  'ho va ten': 'fullName',
  'ho ten': 'fullName',
  'họ và tên nhân viên': 'fullName',
  'tên': 'fullName',
  'ten': 'fullName',
  'full name': 'fullName',
  'fullname': 'fullName',
  'name': 'fullName',

  // Email
  'email': 'email',
  'thư điện tử': 'email',
  'thu dien tu': 'email',
  'mail': 'email',

  // Phòng ban
  'phòng ban': 'department',
  'phong ban': 'department',
  'bộ phận': 'department',
  'bo phan': 'department',
  'phòng': 'department',
  'phong': 'department',
  'department': 'department',

  // Chức vụ
  'chức vụ': 'position',
  'chuc vu': 'position',
  'vị trí': 'position',
  'vi tri': 'position',
  'position': 'position',
  'title': 'position',
  'role': 'position',

  // Trạng thái
  'trạng thái': 'status',
  'trang thai': 'status',
  'tình trạng': 'status',
  'status': 'status',
};

const STATUS_REVERSE_MAP: Record<string, string> = {
  'đang làm việc': 'ACTIVE',
  'dang lam viec': 'ACTIVE',
  'hoạt động': 'ACTIVE',
  'active': 'ACTIVE',
  'đã nghỉ việc': 'INACTIVE',
  'da nghi viec': 'INACTIVE',
  'đã nghỉ': 'INACTIVE',
  'nghỉ việc': 'INACTIVE',
  'thôi việc': 'INACTIVE',
  'inactive': 'INACTIVE',
  'đang nghỉ phép': 'ON_LEAVE',
  'dang nghi phep': 'ON_LEAVE',
  'nghỉ phép': 'ON_LEAVE',
  'tạm nghỉ': 'ON_LEAVE',
  'on leave': 'ON_LEAVE',
  'on_leave': 'ON_LEAVE',
};

function normalizeHeader(header: string): string {
  return header.toLowerCase().trim().replace(/[\t\r\n]+/g, ' ');
}

/**
 * GET: Tải file Excel mẫu để nhập danh sách nhân viên
 */
export async function GET() {
  try {
    const sampleRows = [
      {
        'Mã nhân viên': 'NV001',
        'Họ và tên': 'Nguyễn Văn An',
        'Email': 'an.nguyen@company.com',
        'Phòng ban': 'Phòng IT',
        'Chức vụ': 'Kỹ sư phần mềm',
        'Trạng thái': 'Đang làm việc',
      },
      {
        'Mã nhân viên': 'NV002',
        'Họ và tên': 'Trần Thị Bình',
        'Email': 'binh.tran@company.com',
        'Phòng ban': 'Phòng Kế toán',
        'Chức vụ': 'Kế toán tổng hợp',
        'Trạng thái': 'Đang làm việc',
      },
      {
        'Mã nhân viên': 'NV003',
        'Họ và tên': 'Lê Hoàng Cường',
        'Email': 'cuong.le@company.com',
        'Phòng ban': 'Phòng Kinh doanh',
        'Chức vụ': 'Trưởng nhóm kinh doanh',
        'Trạng thái': 'Đang làm việc',
      },
      {
        'Mã nhân viên': 'NV004',
        'Họ và tên': 'Phạm Thu Dung',
        'Email': 'dung.pham@company.com',
        'Phòng ban': 'Phòng Nhân sự',
        'Chức vụ': 'Chuyên viên tuyển dụng',
        'Trạng thái': 'Đang làm việc',
      },
    ];

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(sampleRows);

    worksheet['!cols'] = [
      { wch: 16 }, // Mã nhân viên
      { wch: 26 }, // Họ và tên
      { wch: 30 }, // Email
      { wch: 22 }, // Phòng ban
      { wch: 24 }, // Chức vụ
      { wch: 18 }, // Trạng thái
    ];

    XLSX.utils.book_append_sheet(workbook, worksheet, 'Mẫu nhập nhân viên');
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="mau-nhap-nhan-vien.xlsx"',
        'Content-Length': buffer.length.toString(),
      },
    });
  } catch (err) {
    console.error('Error generating employee template:', err);
    return NextResponse.json({ error: 'Lỗi khi tạo file mẫu' }, { status: 500 });
  }
}

/**
 * POST: Nhập danh sách nhân viên từ file Excel
 */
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
    const workbook = XLSX.read(buffer, { type: 'buffer' });

    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
      return NextResponse.json(
        { error: 'File Excel không có sheet nào' },
        { status: 400 }
      );
    }

    const worksheet = workbook.Sheets[sheetName];
    const rawData = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
      defval: '',
    });

    if (rawData.length === 0) {
      return NextResponse.json(
        { error: 'File Excel không có dữ liệu để import' },
        { status: 400 }
      );
    }

    // Map column headers
    const rawHeaders = Object.keys(rawData[0] || {});
    const headerMapping: Record<string, string> = {};

    for (const raw of rawHeaders) {
      const norm = normalizeHeader(raw);
      if (HEADER_MAP[norm]) {
        headerMapping[raw] = HEADER_MAP[norm];
      }
    }

    if (!Object.values(headerMapping).includes('fullName')) {
      return NextResponse.json(
        {
          error:
            'File Excel thiếu cột "Họ và tên". Vui lòng kiểm tra lại tiêu đề cột trong file.',
        },
        { status: 400 }
      );
    }

    const errors: { row: number; message: string }[] = [];
    const processedEmployees: Array<{
      employeeCode: string;
      fullName: string;
      email: string;
      department: string;
      position: string;
      status: string;
      rowIndex: number;
    }> = [];

    // Track duplicates within the Excel file itself
    const seenCodesInFile = new Set<string>();
    const seenEmailsInFile = new Set<string>();

    // Get current total count for generating sequential fallback codes if needed
    const currentTotalCount = await prisma.employee.count();

    for (let i = 0; i < rawData.length; i++) {
      const rawRow = rawData[i];
      const rowNum = i + 2; // Excel row numbering (1-indexed + header)

      // Map values
      const mapped: Record<string, string> = {};
      for (const [rawKey, val] of Object.entries(rawRow)) {
        const targetField = headerMapping[rawKey];
        if (targetField) {
          mapped[targetField] = String(val ?? '').trim();
        }
      }

      const fullName = mapped.fullName;
      if (!fullName) {
        errors.push({ row: rowNum, message: 'Họ và tên không được để trống' });
        continue;
      }

      // Generate or use employeeCode
      let employeeCode = mapped.employeeCode;
      if (!employeeCode) {
        employeeCode = `NV${String(currentTotalCount + i + 1).padStart(4, '0')}`;
      }

      // Generate or use email
      let email = mapped.email;
      if (!email) {
        email = `${employeeCode.toLowerCase()}@company.local`;
      }

      // Check duplicates within file
      if (seenCodesInFile.has(employeeCode.toLowerCase())) {
        errors.push({
          row: rowNum,
          message: `Mã nhân viên "${employeeCode}" bị trùng lặp trong file Excel`,
        });
        continue;
      }
      seenCodesInFile.add(employeeCode.toLowerCase());

      if (seenEmailsInFile.has(email.toLowerCase())) {
        errors.push({
          row: rowNum,
          message: `Email "${email}" bị trùng lặp trong file Excel`,
        });
        continue;
      }
      seenEmailsInFile.add(email.toLowerCase());

      // Normalize status
      const rawStatus = (mapped.status || '').toLowerCase().trim();
      const status = STATUS_REVERSE_MAP[rawStatus] || 'ACTIVE';

      const department = mapped.department || 'Chưa phân loại';
      const position = mapped.position || 'Nhân viên';

      processedEmployees.push({
        employeeCode,
        fullName,
        email,
        department,
        position,
        status,
        rowIndex: rowNum,
      });
    }

    if (processedEmployees.length === 0) {
      return NextResponse.json(
        {
          success: 0,
          created: 0,
          updated: 0,
          errors,
          message: 'Không có dòng dữ liệu hợp lệ nào để import',
        },
        { status: 400 }
      );
    }

    let createdCount = 0;
    let updatedCount = 0;

    // Process each employee with upsert logic
    for (const emp of processedEmployees) {
      try {
        const existing = await prisma.employee.findFirst({
          where: {
            OR: [
              { employeeCode: emp.employeeCode },
              { email: emp.email },
            ],
          },
        });

        if (existing) {
          // Update existing employee
          await prisma.employee.update({
            where: { id: existing.id },
            data: {
              employeeCode: emp.employeeCode,
              fullName: emp.fullName,
              email: emp.email,
              department: emp.department,
              position: emp.position,
              status: emp.status,
            },
          });
          updatedCount++;
        } else {
          // Create new employee
          await prisma.employee.create({
            data: {
              employeeCode: emp.employeeCode,
              fullName: emp.fullName,
              email: emp.email,
              department: emp.department,
              position: emp.position,
              status: emp.status,
            },
          });
          createdCount++;
        }
      } catch (err: unknown) {
        errors.push({
          row: emp.rowIndex,
          message: `Lỗi lưu nhân viên "${emp.fullName}": ${err instanceof Error ? err.message : 'Lỗi không xác định'}`,
        });
      }
    }

    const totalSuccess = createdCount + updatedCount;

    return NextResponse.json({
      success: totalSuccess,
      created: createdCount,
      updated: updatedCount,
      errors,
      message: `Đã xử lý xong: Thêm mới ${createdCount} nhân viên, Cập nhật ${updatedCount} nhân viên${
        errors.length > 0 ? `, Có ${errors.length} dòng lỗi` : ''
      }`,
    });
  } catch (error) {
    console.error('Import employees error:', error);
    return NextResponse.json(
      { error: 'Lỗi trong quá trình đọc và lưu file Excel' },
      { status: 500 }
    );
  }
}

