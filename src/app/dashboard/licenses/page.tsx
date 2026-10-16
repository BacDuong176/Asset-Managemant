'use client';

import { useState, useEffect, useCallback } from 'react';
import LicenseForm from '@/components/licenses/LicenseForm';

interface License {
  id: string;
  softwareName: string;
  licenseKey: string;
  vendor: string | null;
  seatsTotal: number;
  seatsUsed: number;
  purchaseDate: string | null;
  expirationDate: string | null;
  status: string;
  notes: string | null;
}

function maskKey(key: string): string {
  if (key.length <= 8) return '••••-••••';
  return key.slice(0, 4) + '-••••-••••-' + key.slice(-4);
}

function getExpiryStatus(expirationDate: string | null, status: string) {
  if (status === 'EXPIRED') return 'expired';
  if (!expirationDate) return 'ok';
  const exp = new Date(expirationDate);
  exp.setHours(23, 59, 59, 999);
  const diff = exp.getTime() - Date.now();
  if (diff < 0) return 'expired';
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days <= 30) return 'warning';
  return 'ok';
}

export default function LicensesPage() {
  const [licenses, setLicenses] = useState<License[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editLicense, setEditLicense] = useState<License | null>(null);
  const [revealedKeys, setRevealedKeys] = useState<Set<string>>(new Set());

  const limit = 20;

  const fetchLicenses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/licenses?search=${encodeURIComponent(search)}&page=${page}&limit=${limit}`
      );
      if (res.ok) {
        const data = await res.json();
        setLicenses(data.licenses);
        setTotal(data.total);
      }
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    fetchLicenses();
  }, [fetchLicenses]);

  const handleDelete = async (id: string) => {
    if (!confirm('Bạn có chắc muốn xóa license này?')) return;
    const res = await fetch(`/api/licenses/${id}`, { method: 'DELETE' });
    if (res.ok) fetchLicenses();
    else {
      const data = await res.json();
      alert(data.error || 'Lỗi xóa license');
    }
  };

  const toggleReveal = (id: string) => {
    setRevealedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="p-6 space-y-5">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Quản lý License phần mềm</h1>
          <p className="text-sm text-gray-500 mt-0.5">Quản lý bản quyền và licenses phần mềm</p>
        </div>
        <button
          onClick={() => { setEditLicense(null); setShowForm(true); }}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
        >
          + Thêm License
        </button>
      </div>

      {/* Search */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">🔍</span>
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Tìm theo tên phần mềm, nhà cung cấp..."
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <span className="text-sm text-gray-500">Tổng: {total} license</span>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-600">Phần mềm</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600">Nhà cung cấp</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600">License Key</th>
                <th className="text-center px-4 py-3 font-semibold text-gray-600">Số lượng</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 w-36">Sử dụng</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600">Ngày hết hạn</th>
                <th className="text-center px-4 py-3 font-semibold text-gray-600">Trạng thái</th>
                <th className="text-center px-4 py-3 font-semibold text-gray-600">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-gray-400">Đang tải...</td>
                </tr>
              ) : licenses.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-gray-400">Không có dữ liệu</td>
                </tr>
              ) : (
                licenses.map((license) => {
                  const expiryStatus = getExpiryStatus(license.expirationDate, license.status);
                  const usedPct = license.seatsTotal > 0
                    ? Math.min((license.seatsUsed / license.seatsTotal) * 100, 100)
                    : 0;
                  const isRevealed = revealedKeys.has(license.id);
                  return (
                    <tr key={license.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 font-medium text-gray-800">{license.softwareName}</td>
                      <td className="px-4 py-3 text-gray-600">{license.vendor || '—'}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <code className="text-xs bg-gray-100 px-2 py-0.5 rounded font-mono">
                            {isRevealed ? license.licenseKey : maskKey(license.licenseKey)}
                          </code>
                          <button
                            onClick={() => toggleReveal(license.id)}
                            className="text-gray-400 hover:text-gray-600 text-xs"
                            title={isRevealed ? 'Ẩn key' : 'Hiện key'}
                          >
                            {isRevealed ? '🙈' : '👁'}
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="font-medium">{license.seatsUsed}</span>
                        <span className="text-gray-400">/{license.seatsTotal}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                usedPct >= 90
                                  ? 'bg-red-500'
                                  : usedPct >= 70
                                  ? 'bg-yellow-500'
                                  : 'bg-green-500'
                              }`}
                              style={{ width: `${usedPct}%` }}
                            />
                          </div>
                          <span className="text-xs text-gray-500 w-8">{Math.round(usedPct)}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {license.expirationDate ? (
                          <span
                            className={`text-sm ${
                              expiryStatus === 'expired'
                                ? 'text-red-600 font-medium'
                                : expiryStatus === 'warning'
                                ? 'text-yellow-600 font-medium'
                                : 'text-gray-700'
                            }`}
                          >
                            {expiryStatus === 'warning' && '⚠ '}
                            {new Date(license.expirationDate).toLocaleDateString('vi-VN')}
                          </span>
                        ) : (
                          <span className="text-gray-400">Vĩnh viễn</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            expiryStatus !== 'expired' && license.status === 'ACTIVE'
                              ? 'bg-green-100 text-green-700'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {expiryStatus !== 'expired' && license.status === 'ACTIVE'
                            ? 'Hoạt động'
                            : 'Hết hạn'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => { setEditLicense(license); setShowForm(true); }}
                            className="px-2.5 py-1 text-xs text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors"
                          >
                            Sửa
                          </button>
                          <button
                            onClick={() => handleDelete(license.id)}
                            className="px-2.5 py-1 text-xs text-red-700 bg-red-50 hover:bg-red-100 rounded-md transition-colors"
                          >
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
            <span className="text-sm text-gray-500">
              Trang {page} / {totalPages} · {total} bản ghi
            </span>
            <div className="flex gap-1">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1 text-sm text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                ← Trước
              </button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-3 py-1 text-sm text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Sau →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal */}
      {showForm && (
        <LicenseForm
          license={editLicense}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); fetchLicenses(); }}
        />
      )}
    </div>
  );
}
