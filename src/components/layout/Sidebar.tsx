'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Monitor,
  Key,
  ArrowLeftRight,
  Users,
  Wrench,
  UserCog,
  Database,
  LogOut,
  ChevronRight,
} from 'lucide-react';
import { cn, getRoleLabel } from '@/lib/utils';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Tổng quan', icon: LayoutDashboard },
  { href: '/dashboard/assets', label: 'Tài sản phần cứng', icon: Monitor },
  { href: '/dashboard/licenses', label: 'Bản quyền phần mềm', icon: Key },
  { href: '/dashboard/assignments', label: 'Cấp phát & Thu hồi', icon: ArrowLeftRight },
  { href: '/dashboard/employees', label: 'Nhân viên', icon: Users },
  { href: '/dashboard/maintenance', label: 'Bảo trì', icon: Wrench },
  { href: '/dashboard/users', label: 'Tài khoản', icon: UserCog, adminOnly: true },
  { href: '/dashboard/database', label: 'Sao lưu & Khôi phục', icon: Database, adminOnly: true },
];

interface SidebarProps {
  user: {
    id: string;
    username: string;
    fullName: string;
    role: string;
  };
}

export default function Sidebar({ user }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.push('/login');
      router.refresh();
    }
  }

  function isActive(href: string) {
    if (href === '/dashboard') {
      return pathname === '/dashboard';
    }
    return pathname.startsWith(href);
  }

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.adminOnly || user.role === 'ADMIN'
  );

  return (
    <aside className="flex flex-col w-64 min-h-screen bg-gray-900 text-white shrink-0 no-print">
      {/* Logo */}
      <div className="flex items-center gap-3 px-6 py-5 border-b border-gray-700/50">
        <div className="flex items-center justify-center w-9 h-9 bg-blue-600 rounded-lg shrink-0">
          <Monitor className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-base font-bold text-white leading-tight">ITAM System</h1>
          <p className="text-[10px] text-gray-400 leading-tight">Asset Management</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto scrollbar-thin">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'group flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150',
                active
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-gray-400 hover:bg-gray-800 hover:text-white'
              )}
            >
              <Icon
                className={cn(
                  'w-4.5 h-4.5 shrink-0 transition-colors',
                  active ? 'text-white' : 'text-gray-500 group-hover:text-gray-300'
                )}
              />
              <span className="flex-1 truncate">{item.label}</span>
              {active && <ChevronRight className="w-3.5 h-3.5 text-blue-300" />}
            </Link>
          );
        })}
      </nav>

      {/* User info & Logout */}
      <div className="px-3 py-4 border-t border-gray-700/50">
        <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-gray-800/60 mb-2">
          {/* Avatar */}
          <div className="flex items-center justify-center w-8 h-8 bg-blue-600 rounded-full shrink-0 text-xs font-bold text-white">
            {user.fullName?.charAt(0)?.toUpperCase() ?? user.username?.charAt(0)?.toUpperCase() ?? 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-white truncate leading-tight">
              {user.fullName || user.username}
            </p>
            <p className="text-xs text-gray-400 truncate leading-tight">
              {getRoleLabel(user.role)}
            </p>
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="flex items-center gap-3 w-full px-3 py-2 rounded-lg text-sm text-gray-400
            hover:bg-gray-800 hover:text-red-400 transition-colors duration-150 group"
        >
          <LogOut className="w-4 h-4 shrink-0 group-hover:text-red-400 transition-colors" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </aside>
  );
}
