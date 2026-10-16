import { redirect } from 'next/navigation';
import { getSessionFromCookies } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import Sidebar from '@/components/layout/Sidebar';

async function getCurrentUser() {
  try {
    const session = await getSessionFromCookies();
    if (!session) return null;

    const user = await prisma.user.findUnique({
      where: { id: session.id },
      select: {
        id: true,
        username: true,
        fullName: true,
        role: true,
      },
    });

    return user;
  } catch {
    return null;
  }
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect('/login');
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* Sidebar */}
      <Sidebar user={user} />

      {/* Main content */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <main className="flex-1 overflow-y-auto scrollbar-thin">
          {children}
        </main>
      </div>
    </div>
  );
}
