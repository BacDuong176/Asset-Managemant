'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Monitor,
  Package,
  Users,
  Wrench,
  AlertTriangle,
  TrendingUp,
  Clock,
  ChevronRight,
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

interface DashboardStats {
  totalAssets: number;
  availableAssets: number;
  inUseAssets: number;
  underMaintenanceAssets: number;
  brokenAssets: number;
  liquidatedAssets: number;
  licensesExpiringSoon: {
    id: string;
    softwareName: string;
    vendor: string | null;
    expirationDate: string;
    seatsTotal: number;
    seatsUsed: number;
  }[];
  recentAssignments: {
    id: string;
    type: string;
    handoverDate: string;
    employee: { fullName: string; department: string; position: string };
    asset: { id?: string; name: string; assetTag: string; category: string };
  }[];
  assetsByCategory: { category: string; count: number }[];
}

const CATEGORY_COLORS = [
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#06b6d4',
  '#f97316',
  '#84cc16',
];

const CATEGORY_LABELS: Record<string, string> = {
  LAPTOP: 'Laptop',
  DESKTOP: 'Máy tính bàn',
  MONITOR: 'Màn hình',
  PRINTER: 'Máy in',
  PHONE: 'Điện thoại',
  TABLET: 'Máy tính bảng',
  NETWORK: 'Thiết bị mạng',
  OTHER: 'Khác',
};

const ASSIGNMENT_TYPE_LABELS: Record<string, string> = {
  ASSIGN: 'Bàn giao',
  RETURN: 'Thu hồi',
};

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchStats();
  }, []);

  async function fetchStats() {
    try {
      setLoading(true);
      const res = await fetch('/api/dashboard/stats');
      if (!res.ok) throw new Error('Lỗi tải dữ liệu');
      const data = await res.json();
      setStats(data);
    } catch (err) {
      setError('Không thể tải dữ liệu dashboard');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-gray-500">Đang tải dữ liệu...</p>
        </div>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <AlertTriangle className="w-12 h-12 text-red-400 mx-auto mb-3" />
          <p className="text-red-600">{error || 'Lỗi không xác định'}</p>
          <button
            onClick={fetchStats}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  const pieData = stats.assetsByCategory.map((item) => ({
    name: CATEGORY_LABELS[item.category] || item.category,
    value: item.count,
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Tổng quan</h1>
          <p className="text-gray-500 text-sm mt-1">
            Cập nhật lần cuối: {new Date().toLocaleString('vi-VN')}
          </p>
        </div>
        <button
          onClick={fetchStats}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
        >
          <TrendingUp className="w-4 h-4" />
          Làm mới
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <Link href="/dashboard/assets" className="block">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Tổng tài sản</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">
                  {stats.totalAssets}
                </p>
              </div>
              <div className="p-3 bg-blue-50 rounded-xl">
                <Package className="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </div>
        </Link>

        <Link href="/dashboard/assets?status=IN_USE" className="block">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Đang sử dụng</p>
                <p className="text-3xl font-bold text-blue-600 mt-1">
                  {stats.inUseAssets}
                </p>
              </div>
              <div className="p-3 bg-blue-50 rounded-xl">
                <Users className="w-6 h-6 text-blue-500" />
              </div>
            </div>
          </div>
        </Link>

        <Link href="/dashboard/assets?status=AVAILABLE" className="block">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Sẵn có</p>
                <p className="text-3xl font-bold text-green-600 mt-1">
                  {stats.availableAssets}
                </p>
              </div>
              <div className="p-3 bg-green-50 rounded-xl">
                <Monitor className="w-6 h-6 text-green-500" />
              </div>
            </div>
          </div>
        </Link>

        <Link href="/dashboard/assets?status=UNDER_MAINTENANCE" className="block">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Bảo trì</p>
                <p className="text-3xl font-bold text-yellow-600 mt-1">
                  {stats.underMaintenanceAssets}
                </p>
              </div>
              <div className="p-3 bg-yellow-50 rounded-xl">
                <Wrench className="w-6 h-6 text-yellow-500" />
              </div>
            </div>
          </div>
        </Link>

        <Link href="/dashboard/assets?status=BROKEN" className="block">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Hỏng</p>
                <p className="text-3xl font-bold text-red-600 mt-1">
                  {stats.brokenAssets}
                </p>
              </div>
              <div className="p-3 bg-red-50 rounded-xl">
                <AlertTriangle className="w-6 h-6 text-red-500" />
              </div>
            </div>
          </div>
        </Link>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pie Chart */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Phân bổ tài sản theo danh mục
          </h2>
          {pieData.length === 0 ? (
            <div className="flex items-center justify-center h-48 text-gray-400">
              Chưa có dữ liệu
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {pieData.map((_, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: number) => [`${value} thiết bị`, 'Số lượng']}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Licenses Expiring Soon */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">
              Bản quyền sắp hết hạn
            </h2>
            <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-1 rounded-full font-medium">
              Trong 30 ngày
            </span>
          </div>

          {stats.licensesExpiringSoon.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-gray-400">
              <Clock className="w-10 h-10 mb-2 opacity-30" />
              <p>Không có bản quyền sắp hết hạn</p>
            </div>
          ) : (
            <div className="space-y-3">
              {stats.licensesExpiringSoon.map((license) => {
                const daysLeft = Math.ceil(
                  (new Date(license.expirationDate).getTime() - Date.now()) /
                    (1000 * 60 * 60 * 24)
                );
                return (
                  <div
                    key={license.id}
                    className="flex items-center justify-between p-3 bg-yellow-50 rounded-lg border border-yellow-100"
                  >
                    <div>
                      <p className="font-medium text-gray-900 text-sm">
                        {license.softwareName}
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {license.vendor && `${license.vendor} • `}
                        {license.seatsUsed}/{license.seatsTotal} chỗ dùng
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-yellow-700">
                        {daysLeft} ngày
                      </p>
                      <p className="text-xs text-gray-500">
                        {new Date(license.expirationDate).toLocaleDateString(
                          'vi-VN'
                        )}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Assignments */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">
            Bàn giao gần đây
          </h2>
          <Link
            href="/dashboard/assignments"
            className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700"
          >
            Xem tất cả
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        {stats.recentAssignments.length === 0 ? (
          <div className="text-center py-8 text-gray-400">
            Chưa có lịch sử bàn giao
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-3 px-2 text-gray-500 font-medium">
                    Thiết bị
                  </th>
                  <th className="text-left py-3 px-2 text-gray-500 font-medium">
                    Nhân viên
                  </th>
                  <th className="text-left py-3 px-2 text-gray-500 font-medium">
                    Phòng ban
                  </th>
                  <th className="text-left py-3 px-2 text-gray-500 font-medium">
                    Loại
                  </th>
                  <th className="text-left py-3 px-2 text-gray-500 font-medium">
                    Ngày
                  </th>
                </tr>
              </thead>
              <tbody>
                {stats.recentAssignments.map((assignment) => (
                  <tr
                    key={assignment.id}
                    className="border-b border-gray-50 hover:bg-gray-50 transition-colors"
                  >
                    <td className="py-3 px-2">
                      <div>
                        <Link
                          href={`/dashboard/assets/${assignment.asset.id || assignment.asset.assetTag}`}
                          className="font-medium text-blue-600 hover:underline"
                        >
                          {assignment.asset.name}
                        </Link>
                        <p className="text-xs text-gray-400">
                          {assignment.asset.assetTag}
                        </p>
                      </div>
                    </td>
                    <td className="py-3 px-2 text-gray-700">
                      {assignment.employee.fullName}
                    </td>
                    <td className="py-3 px-2 text-gray-500">
                      {assignment.employee.department}
                    </td>
                    <td className="py-3 px-2">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                          assignment.type === 'ASSIGN'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {ASSIGNMENT_TYPE_LABELS[assignment.type] || assignment.type}
                      </span>
                    </td>
                    <td className="py-3 px-2 text-gray-500 whitespace-nowrap">
                      {new Date(assignment.handoverDate).toLocaleDateString(
                        'vi-VN'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
