'use client';

import { Bell } from 'lucide-react';
import { getRoleLabel } from '@/lib/utils';

interface TopBarProps {
  title: string;
  breadcrumb?: { label: string; href?: string }[];
  user: {
    id: string;
    username: string;
    fullName: string;
    role: string;
  };
}

const ROLE_BADGE_COLORS: Record<string, string> = {
  ADMIN: 'bg-red-100 text-red-700 border-red-200',
  MANAGER: 'bg-purple-100 text-purple-700 border-purple-200',
  STAFF: 'bg-blue-100 text-blue-700 border-blue-200',
  VIEWER: 'bg-gray-100 text-gray-600 border-gray-200',
};

export default function TopBar({ title, breadcrumb, user }: TopBarProps) {
  const badgeClass =
    ROLE_BADGE_COLORS[user.role] ?? 'bg-gray-100 text-gray-600 border-gray-200';

  return (
    <header className="flex items-center justify-between px-6 py-4 bg-white border-b border-gray-200 no-print">
      {/* Left: title & breadcrumb */}
      <div>
        {breadcrumb && breadcrumb.length > 0 && (
          <nav className="flex items-center gap-1.5 text-xs text-gray-400 mb-1">
            {breadcrumb.map((crumb, idx) => (
              <span key={idx} className="flex items-center gap-1.5">
                {idx > 0 && <span className="text-gray-300">/</span>}
                {crumb.href ? (
                  <a
                    href={crumb.href}
                    className="hover:text-gray-600 transition-colors"
                  >
                    {crumb.label}
                  </a>
                ) : (
                  <span className="text-gray-500">{crumb.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        <h2 className="text-lg font-semibold text-gray-900 leading-tight">{title}</h2>
      </div>

      {/* Right: notifications + user */}
      <div className="flex items-center gap-3">
        {/* Notification bell (placeholder) */}
        <button
          className="relative p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100
            rounded-lg transition-colors"
          aria-label="Thông báo"
        >
          <Bell className="w-5 h-5" />
          {/* Notification dot */}
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full" />
        </button>

        {/* Divider */}
        <div className="w-px h-6 bg-gray-200" />

        {/* User info */}
        <div className="flex items-center gap-2.5">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-medium text-gray-900 leading-tight">
              {user.fullName || user.username}
            </p>
            <p className="text-xs text-gray-500 leading-tight">@{user.username}</p>
          </div>
          <div className="flex items-center justify-center w-8 h-8 bg-blue-600 rounded-full shrink-0 text-xs font-bold text-white">
            {user.fullName?.charAt(0)?.toUpperCase() ??
              user.username?.charAt(0)?.toUpperCase() ??
              'U'}
          </div>
          <span
            className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${badgeClass}`}
          >
            {getRoleLabel(user.role)}
          </span>
        </div>
      </div>
    </header>
  );
}
