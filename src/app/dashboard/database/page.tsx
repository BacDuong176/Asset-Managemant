'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Database,
  Download,
  Upload,
  RefreshCw,
  HardDrive,
  AlertTriangle,
  CheckCircle2,
  FileCheck,
  ShieldAlert,
  Server,
  FolderOpen,
  Copy,
  Check,
  Package,
  Key,
  Users,
  ArrowLeftRight,
  Wrench,
  UserCheck,
} from 'lucide-react';

interface DatabaseInfo {
  databasePath: string;
  exists: boolean;
  sizeBytes: number;
  lastModified: string | null;
  stats: {
    users: number;
    hardwareAssets: number;
    employees: number;
    licenses: number;
    assignments: number;
    maintenanceLogs: number;
  };
}

interface CurrentUser {
  id: string;
  username: string;
  fullName: string;
  role: string;
}

export default function DatabasePage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [dbInfo, setDbInfo] = useState<DatabaseInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  // Backup modal state
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [backupMode, setBackupMode] = useState<'download' | 'server-path'>('download');
  const [backupPathInput, setBackupPathInput] = useState('');
  const [backupLoading, setBackupLoading] = useState(false);
  const [backupSuccessMsg, setBackupSuccessMsg] = useState('');
  const [backupErrorMsg, setBackupErrorMsg] = useState('');

  // Restore modal state
  const [showRestoreModal, setShowRestoreModal] = useState(false);
  const [restoreMode, setRestoreMode] = useState<'upload' | 'server-path'>('upload');
  const [restoreFile, setRestoreFile] = useState<File | null>(null);
  const [restorePathInput, setRestorePathInput] = useState('');
  const [restoreConfirmed, setRestoreConfirmed] = useState(false);
  const [restoreLoading, setRestoreLoading] = useState(false);
  const [restoreSuccessMsg, setRestoreSuccessMsg] = useState('');
  const [restoreErrorMsg, setRestoreErrorMsg] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchCurrentUser();
    fetchDbInfo();
  }, []);

  async function fetchCurrentUser() {
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        const userObj = data.user || data;
        setCurrentUser(userObj);
      }
    } catch {
      // ignore
    } finally {
      setAuthLoading(false);
    }
  }

  async function fetchDbInfo() {
    try {
      setLoading(true);
      const res = await fetch('/api/database/info');
      if (res.ok) {
        const data = await res.json();
        setDbInfo(data);
      }
    } catch (err) {
      console.error('Fetch db info error:', err);
    } finally {
      setLoading(false);
    }
  }

  function formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  function handleCopyPath() {
    if (!dbInfo?.databasePath) return;
    navigator.clipboard.writeText(dbInfo.databasePath);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  // ─── Sao lưu dữ liệu ───
  async function handleBackupDownload() {
    try {
      setBackupLoading(true);
      setBackupErrorMsg('');
      setBackupSuccessMsg('');

      const res = await fetch('/api/database/backup');
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Lỗi khi tải file sao lưu');
      }

      const blob = await res.blob();
      const contentDisposition = res.headers.get('content-disposition');
      let filename = `itam-database-backup-${new Date().toISOString().slice(0, 10)}.db`;
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="?([^"]+)"?/);
        if (match?.[1]) filename = match[1];
      }

      // Tạo thẻ download ảo để kích hoạt hộp thoại lưu file của trình duyệt
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      setBackupSuccessMsg(`Đã tạo và tải xuống bản sao lưu: ${filename}`);
      fetchDbInfo();
    } catch (err: any) {
      setBackupErrorMsg(err.message || 'Lỗi sao lưu cơ sở dữ liệu');
    } finally {
      setBackupLoading(false);
    }
  }

  async function handleBackupToServerPath() {
    if (!backupPathInput.trim()) {
      setBackupErrorMsg('Vui lòng nhập đường dẫn tệp sao lưu.');
      return;
    }

    try {
      setBackupLoading(true);
      setBackupErrorMsg('');
      setBackupSuccessMsg('');

      const res = await fetch('/api/database/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetPath: backupPathInput.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Lỗi khi sao lưu dữ liệu tới đường dẫn');
      }

      setBackupSuccessMsg(`Sao lưu thành công vào: ${data.path} (${formatBytes(data.sizeBytes)})`);
      fetchDbInfo();
    } catch (err: any) {
      setBackupErrorMsg(err.message || 'Lỗi sao lưu cơ sở dữ liệu');
    } finally {
      setBackupLoading(false);
    }
  }

  // ─── Khôi phục dữ liệu ───
  async function handleRestoreSubmit() {
    if (!restoreConfirmed) {
      setRestoreErrorMsg('Vui lòng tích xác nhận đồng ý ghi đè dữ liệu trước khi tiếp tục.');
      return;
    }

    try {
      setRestoreLoading(true);
      setRestoreErrorMsg('');
      setRestoreSuccessMsg('');

      let res: Response;

      if (restoreMode === 'upload') {
        if (!restoreFile) {
          setRestoreErrorMsg('Vui lòng chọn tệp sao lưu (.db hoặc .sqlite).');
          setRestoreLoading(false);
          return;
        }

        const formData = new FormData();
        formData.append('file', restoreFile);

        res = await fetch('/api/database/restore', {
          method: 'POST',
          body: formData,
        });
      } else {
        if (!restorePathInput.trim()) {
          setRestoreErrorMsg('Vui lòng nhập đường dẫn file sao lưu trên máy chủ.');
          setRestoreLoading(false);
          return;
        }

        res = await fetch('/api/database/restore', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sourcePath: restorePathInput.trim() }),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Khôi phục cơ sở dữ liệu thất bại.');
      }

      setRestoreSuccessMsg(`Khôi phục cơ sở dữ liệu thành công! Tìm thấy ${data.userCount} tài khoản người dùng trong cơ sở dữ liệu mới.`);
      fetchDbInfo();
    } catch (err: any) {
      setRestoreErrorMsg(err.message || 'Lỗi trong quá trình khôi phục cơ sở dữ liệu.');
    } finally {
      setRestoreLoading(false);
    }
  }

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-gray-500">Đang tải...</p>
        </div>
      </div>
    );
  }

  if (currentUser && currentUser.role !== 'ADMIN') {
    return (
      <div className="flex items-center justify-center min-h-[450px]">
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 text-center max-w-md w-full">
          <div className="w-14 h-14 bg-red-100 rounded-2xl flex items-center justify-center mx-auto mb-4 text-red-600">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-gray-900 mb-2">
            Sử dụng chức năng này cần quyền quản trị viên
          </h2>
          <p className="text-sm text-gray-500 mb-6 leading-relaxed">
            Tài khoản của bạn ({currentUser.fullName || currentUser.username}) không có quyền truy cập vào chức năng này. Vui lòng liên hệ Quản trị viên để được cấp quyền.
          </p>
          <button
            onClick={() => router.push('/dashboard')}
            className="w-full px-4 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 transition-colors shadow-sm"
          >
            Quay lại Tổng quan
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-gray-900">Sao lưu & Khôi phục Cơ sở dữ liệu</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-700">
              Chỉ Quản trị viên
            </span>
          </div>
          <p className="text-gray-500 text-sm mt-1">
            Sao lưu toàn bộ dữ liệu hệ thống dự phòng hoặc chuyển dữ liệu khi di dời server sang máy tính khác.
          </p>
        </div>
        <button
          onClick={fetchDbInfo}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 transition-colors shadow-sm self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Làm mới thông tin
        </button>
      </div>

      {/* Main Info Card */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-6 border-b border-gray-100 bg-gradient-to-r from-blue-50/50 via-white to-indigo-50/30">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-600 rounded-xl text-white shadow-sm">
              <Database className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Cơ sở dữ liệu SQLite hiện tại</h2>
              <p className="text-xs text-gray-500">Hệ cơ sở dữ liệu nguyên khối, lưu trữ cục bộ an toàn và độc lập</p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Path & File details */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2 p-4 bg-gray-50 rounded-lg border border-gray-200">
              <p className="text-xs font-medium text-gray-500 mb-1">Đường dẫn tệp cơ sở dữ liệu trên máy chủ</p>
              <div className="flex items-center justify-between gap-2">
                <code className="text-xs font-mono text-gray-800 break-all bg-white px-2.5 py-1.5 rounded border border-gray-200 flex-1">
                  {dbInfo?.databasePath || 'Đang tải...'}
                </code>
                <button
                  onClick={handleCopyPath}
                  className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors shrink-0"
                  title="Sao chép đường dẫn"
                >
                  {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="p-4 bg-gray-50 rounded-lg border border-gray-200 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">Dung lượng tệp</p>
                <p className="text-xl font-bold text-gray-900">
                  {dbInfo ? formatBytes(dbInfo.sizeBytes) : '...'}
                </p>
              </div>
              <p className="text-[11px] text-gray-400 mt-2">
                Cập nhật lần cuối: {dbInfo?.lastModified ? new Date(dbInfo.lastModified).toLocaleString('vi-VN') : 'N/A'}
              </p>
            </div>
          </div>

          {/* Quick Statistics */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">
              Dữ liệu đang được quản lý trong cơ sở dữ liệu
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="p-3 bg-blue-50/60 rounded-lg border border-blue-100 flex items-center gap-3">
                <Package className="w-5 h-5 text-blue-600 shrink-0" />
                <div>
                  <p className="text-xs text-gray-500">Tài sản</p>
                  <p className="text-base font-bold text-gray-900">{dbInfo?.stats.hardwareAssets ?? 0}</p>
                </div>
              </div>

              <div className="p-3 bg-purple-50/60 rounded-lg border border-purple-100 flex items-center gap-3">
                <Key className="w-5 h-5 text-purple-600 shrink-0" />
                <div>
                  <p className="text-xs text-gray-500">Bản quyền</p>
                  <p className="text-base font-bold text-gray-900">{dbInfo?.stats.licenses ?? 0}</p>
                </div>
              </div>

              <div className="p-3 bg-emerald-50/60 rounded-lg border border-emerald-100 flex items-center gap-3">
                <Users className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <p className="text-xs text-gray-500">Nhân viên</p>
                  <p className="text-base font-bold text-gray-900">{dbInfo?.stats.employees ?? 0}</p>
                </div>
              </div>

              <div className="p-3 bg-amber-50/60 rounded-lg border border-amber-100 flex items-center gap-3">
                <ArrowLeftRight className="w-5 h-5 text-amber-600 shrink-0" />
                <div>
                  <p className="text-xs text-gray-500">Bàn giao</p>
                  <p className="text-base font-bold text-gray-900">{dbInfo?.stats.assignments ?? 0}</p>
                </div>
              </div>

              <div className="p-3 bg-indigo-50/60 rounded-lg border border-indigo-100 flex items-center gap-3">
                <Wrench className="w-5 h-5 text-indigo-600 shrink-0" />
                <div>
                  <p className="text-xs text-gray-500">Bảo trì</p>
                  <p className="text-base font-bold text-gray-900">{dbInfo?.stats.maintenanceLogs ?? 0}</p>
                </div>
              </div>

              <div className="p-3 bg-rose-50/60 rounded-lg border border-rose-100 flex items-center gap-3">
                <UserCheck className="w-5 h-5 text-rose-600 shrink-0" />
                <div>
                  <p className="text-xs text-gray-500">Tài khoản</p>
                  <p className="text-base font-bold text-gray-900">{dbInfo?.stats.users ?? 0}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Action Cards: Backup & Restore */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Backup Card */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 bg-blue-100 text-blue-700 rounded-xl">
                <Download className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">Sao lưu dữ liệu (Backup)</h3>
                <p className="text-xs text-gray-500">Xuất file dữ liệu an toàn</p>
              </div>
            </div>

            <p className="text-sm text-gray-600 leading-relaxed mb-4">
              Tạo bản sao lưu toàn bộ cơ sở dữ liệu dưới dạng tệp tin <code className="font-mono text-xs bg-gray-100 px-1.5 py-0.5 rounded">.db</code>. 
              Bạn có thể tải về lưu trên máy tính, sao chép sang USB hoặc lưu vào ổ cứng để sẵn sàng chuyển sang máy chủ mới.
            </p>

            <ul className="text-xs text-gray-500 space-y-2 mb-6">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                <span>Sao lưu nguyên vẹn: tài sản, nhân viên, bản quyền, lịch sử bàn giao, tài khoản.</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                <span>Hỗ trợ chọn vị trí lưu tùy ý (tải về máy hoặc lưu đường dẫn trên server).</span>
              </li>
            </ul>
          </div>

          <button
            onClick={() => {
              setBackupErrorMsg('');
              setBackupSuccessMsg('');
              setBackupPathInput('');
              setShowBackupModal(true);
            }}
            className="w-full flex items-center justify-center gap-2 px-5 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 font-medium transition-colors shadow-sm"
          >
            <Download className="w-4 h-4" />
            <span>Sao lưu cơ sở dữ liệu</span>
          </button>
        </div>

        {/* Restore Card */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 bg-amber-100 text-amber-700 rounded-xl">
                <Upload className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">Khôi phục dữ liệu (Restore)</h3>
                <p className="text-xs text-gray-500">Nạp dữ liệu từ file sao lưu</p>
              </div>
            </div>

            <p className="text-sm text-gray-600 leading-relaxed mb-4">
              Khôi phục lại toàn bộ dữ liệu từ tệp sao lưu đã tạo trước đó. Tính năng này được dùng khi bạn cài đặt ứng dụng trên máy tính mới hoặc muốn hoàn tác dữ liệu.
            </p>

            <div className="p-3.5 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-800 space-y-1.5 mb-6">
              <div className="flex items-center gap-1.5 font-semibold text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Cảnh báo ghi đè:</span>
              </div>
              <p>Khôi phục sẽ thay thế dữ liệu hiện tại bằng dữ liệu trong file sao lưu. Hệ thống tự động tạo 1 bản dự phòng trước khi thay thế.</p>
            </div>
          </div>

          <button
            onClick={() => {
              setRestoreErrorMsg('');
              setRestoreSuccessMsg('');
              setRestoreFile(null);
              setRestorePathInput('');
              setRestoreConfirmed(false);
              setShowRestoreModal(true);
            }}
            className="w-full flex items-center justify-center gap-2 px-5 py-3 bg-amber-600 text-white rounded-xl hover:bg-amber-700 font-medium transition-colors shadow-sm"
          >
            <Upload className="w-4 h-4" />
            <span>Khôi phục cơ sở dữ liệu</span>
          </button>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          MODAL: SAO LƯU DỮ LIỆU
      ───────────────────────────────────────────────────────────── */}
      {showBackupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-gray-100">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-100 text-blue-700 rounded-lg">
                  <Download className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-gray-900">Tùy chọn Sao lưu Cơ sở dữ liệu</h3>
              </div>
              <button
                onClick={() => setShowBackupModal(false)}
                className="text-gray-400 hover:text-gray-600 text-lg leading-none"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5">
              {/* Tabs */}
              <div className="flex rounded-lg bg-gray-100 p-1 text-sm font-medium">
                <button
                  type="button"
                  onClick={() => setBackupMode('download')}
                  className={`flex-1 py-2 rounded-md transition-all flex items-center justify-center gap-2 ${
                    backupMode === 'download'
                      ? 'bg-white text-blue-600 shadow-sm font-semibold'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <Download className="w-4 h-4" />
                  <span>Tải về máy tính</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBackupMode('server-path')}
                  className={`flex-1 py-2 rounded-md transition-all flex items-center justify-center gap-2 ${
                    backupMode === 'server-path'
                      ? 'bg-white text-blue-600 shadow-sm font-semibold'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <Server className="w-4 h-4" />
                  <span>Lưu đường dẫn máy chủ</span>
                </button>
              </div>

              {backupMode === 'download' ? (
                <div className="space-y-3">
                  <p className="text-sm text-gray-600">
                    Hệ thống sẽ tạo bản snapshot cơ sở dữ liệu và mở hộp thoại lưu tệp của hệ thống. Bạn có thể chọn lưu vào thư mục bất kỳ trên máy tính (Desktop, Documents, USB,...).
                  </p>
                  <div className="p-3 bg-blue-50/70 border border-blue-100 rounded-lg text-xs text-blue-700">
                    💡 <strong>Mẹo khi chuyển sang máy khác:</strong> Lưu tệp này vào USB hoặc gửi qua mạng, sau đó cài bản ITAM Server trên máy mới và chọn chức năng Khôi phục.
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <label className="block text-xs font-semibold text-gray-700">
                    Đường dẫn tệp sao lưu trên máy chủ (Ví dụ: <code className="font-mono text-gray-500">D:\Backups\itam.db</code>):
                  </label>
                  <input
                    type="text"
                    value={backupPathInput}
                    onChange={(e) => setBackupPathInput(e.target.value)}
                    placeholder="C:\Users\Admin\Desktop\itam-backup.db"
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm font-mono focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                  <p className="text-xs text-gray-500">
                    Nếu bạn không ghi đuôi mở rộng, hệ thống sẽ tự động thêm phần mở rộng <code className="font-mono">.db</code>.
                  </p>
                </div>
              )}

              {/* Feedback messages */}
              {backupSuccessMsg && (
                <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-xs text-green-700 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0 mt-0.5" />
                  <span>{backupSuccessMsg}</span>
                </div>
              )}
              {backupErrorMsg && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{backupErrorMsg}</span>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowBackupModal(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors"
              >
                Đóng
              </button>
              {backupMode === 'download' ? (
                <button
                  type="button"
                  onClick={handleBackupDownload}
                  disabled={backupLoading}
                  className="inline-flex items-center gap-2 px-5 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
                >
                  <Download className={`w-4 h-4 ${backupLoading ? 'animate-bounce' : ''}`} />
                  <span>{backupLoading ? 'Đang tạo bản sao lưu...' : 'Tải về ngay'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleBackupToServerPath}
                  disabled={backupLoading}
                  className="inline-flex items-center gap-2 px-5 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
                >
                  <HardDrive className={`w-4 h-4 ${backupLoading ? 'animate-spin' : ''}`} />
                  <span>{backupLoading ? 'Đang lưu...' : 'Lưu vào đường dẫn'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL: KHÔI PHỤC DỮ LIỆU
      ───────────────────────────────────────────────────────────── */}
      {showRestoreModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-gray-100">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-amber-100 text-amber-700 rounded-lg">
                  <Upload className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-gray-900">Khôi phục Cơ sở dữ liệu</h3>
              </div>
              <button
                onClick={() => setShowRestoreModal(false)}
                className="text-gray-400 hover:text-gray-600 text-lg leading-none"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5">
              {/* Tabs */}
              <div className="flex rounded-lg bg-gray-100 p-1 text-sm font-medium">
                <button
                  type="button"
                  onClick={() => setRestoreMode('upload')}
                  className={`flex-1 py-2 rounded-md transition-all flex items-center justify-center gap-2 ${
                    restoreMode === 'upload'
                      ? 'bg-white text-amber-700 shadow-sm font-semibold'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <FolderOpen className="w-4 h-4" />
                  <span>Chọn file từ máy tính</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRestoreMode('server-path')}
                  className={`flex-1 py-2 rounded-md transition-all flex items-center justify-center gap-2 ${
                    restoreMode === 'server-path'
                      ? 'bg-white text-amber-700 shadow-sm font-semibold'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <Server className="w-4 h-4" />
                  <span>Đường dẫn trên máy chủ</span>
                </button>
              </div>

              {restoreMode === 'upload' ? (
                <div className="space-y-3">
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept=".db,.sqlite,.sqlite3"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        setRestoreFile(e.target.files[0]);
                        setRestoreErrorMsg('');
                      }
                    }}
                  />

                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-gray-300 hover:border-amber-500 rounded-xl p-6 text-center cursor-pointer transition-colors bg-gray-50/50 hover:bg-amber-50/20"
                  >
                    <FolderOpen className="w-10 h-10 text-gray-400 mx-auto mb-2" />
                    {restoreFile ? (
                      <div>
                        <p className="text-sm font-semibold text-gray-800 break-all">{restoreFile.name}</p>
                        <p className="text-xs text-gray-500 mt-1">{formatBytes(restoreFile.size)}</p>
                        <span className="inline-block mt-2 text-xs text-amber-600 underline font-medium">
                          Nhấp để chọn tệp khác
                        </span>
                      </div>
                    ) : (
                      <div>
                        <p className="text-sm font-medium text-gray-700">Bấm vào đây để chọn tệp sao lưu</p>
                        <p className="text-xs text-gray-400 mt-1">Định dạng hỗ trợ: .db, .sqlite (SQLite format 3)</p>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <label className="block text-xs font-semibold text-gray-700">
                    Đường dẫn tuyệt đối đến tệp sao lưu trên máy chủ:
                  </label>
                  <input
                    type="text"
                    value={restorePathInput}
                    onChange={(e) => setRestorePathInput(e.target.value)}
                    placeholder="D:\Backups\itam-backup.db"
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm font-mono focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                  />
                  <p className="text-xs text-gray-500">
                    Nhập đường dẫn đầy đủ của file SQLite 3 hợp lệ có sẵn trên ổ đĩa máy chủ.
                  </p>
                </div>
              )}

              {/* Confirmation Checkbox */}
              <div className="p-3.5 bg-amber-50/80 border border-amber-200 rounded-lg">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={restoreConfirmed}
                    onChange={(e) => setRestoreConfirmed(e.target.checked)}
                    className="mt-0.5 w-4 h-4 text-amber-600 rounded border-gray-300 focus:ring-amber-500"
                  />
                  <span className="text-xs text-amber-900 leading-relaxed font-medium">
                    Tôi xác nhận muốn khôi phục và hiểu rằng dữ liệu hiện tại sẽ bị thay thế bằng dữ liệu trong tệp sao lưu này.
                  </span>
                </label>
              </div>

              {/* Feedback messages */}
              {restoreSuccessMsg && (
                <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-xs text-green-700 space-y-2">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0 mt-0.5" />
                    <span>{restoreSuccessMsg}</span>
                  </div>
                  <button
                    onClick={() => window.location.reload()}
                    className="px-3 py-1 bg-green-600 text-white rounded text-xs font-semibold hover:bg-green-700"
                  >
                    Tải lại trang ngay
                  </button>
                </div>
              )}
              {restoreErrorMsg && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{restoreErrorMsg}</span>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowRestoreModal(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleRestoreSubmit}
                disabled={restoreLoading || !restoreConfirmed || (restoreMode === 'upload' && !restoreFile) || (restoreMode === 'server-path' && !restorePathInput.trim())}
                className="inline-flex items-center gap-2 px-5 py-2 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <Upload className={`w-4 h-4 ${restoreLoading ? 'animate-spin' : ''}`} />
                <span>{restoreLoading ? 'Đang khôi phục...' : 'Bắt đầu khôi phục'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

