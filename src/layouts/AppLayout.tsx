import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  UserCheck,
  ClipboardCheck,
  BookOpen,
  Users,
  CalendarClock,
  Target,
  TrendingUp,
  Bell,
  LogOut,
  Menu,
  X,
  Shield,
  FileText,
  Settings,
  History,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { notificationService } from '../services/notificationService';
import { Avatar, Button } from '../components/ui/primitives';
import { cn, formatShortDate } from '../lib/utils';
import type { NotificationItem } from '../types';

interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
}

export function AppLayout({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    notificationService
      .list()
      .then((res) => {
        if (active) setNotifications(res.notifications);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [location.pathname]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const navItems: NavItem[] =
    user?.role === 'admin'
      ? [
          { label: 'Overview', to: '/admin/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
          { label: 'Users', to: '/admin/users', icon: <Users className="h-4 w-4" /> },
          { label: 'Coaches', to: '/admin/coaches', icon: <UserCheck className="h-4 w-4" /> },
          { label: 'Assessments', to: '/admin/assessments', icon: <ClipboardCheck className="h-4 w-4" /> },
          { label: 'Content', to: '/admin/content', icon: <BookOpen className="h-4 w-4" /> },
          { label: 'Sessions', to: '/admin/sessions', icon: <CalendarClock className="h-4 w-4" /> },
          { label: 'Audit Logs', to: '/admin/audit-logs', icon: <History className="h-4 w-4" /> },
          { label: 'Settings', to: '/admin/settings', icon: <Settings className="h-4 w-4" /> },
        ]
      : user?.role === 'coach'
      ? [
          { label: 'Coach Home', to: '/coach/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
          { label: 'Coach Profile', to: '/coach/onboarding', icon: <FileText className="h-4 w-4" /> },
          { label: 'Availability', to: '/coach/availability', icon: <CalendarClock className="h-4 w-4" /> },
          { label: 'Sessions & Clients', to: '/coach/sessions', icon: <Users className="h-4 w-4" /> },
        ]
      : [
          { label: 'Dashboard', to: '/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
          { label: 'Profile & Onboarding', to: '/onboarding', icon: <UserCheck className="h-4 w-4" /> },
          { label: 'Assessment', to: '/assessment', icon: <ClipboardCheck className="h-4 w-4" /> },
          { label: 'Coaching Modules', to: '/modules', icon: <BookOpen className="h-4 w-4" /> },
          { label: 'Find Coaches', to: '/coaches', icon: <Users className="h-4 w-4" /> },
          { label: 'Sessions', to: '/sessions', icon: <CalendarClock className="h-4 w-4" /> },
          { label: 'Goals', to: '/goals', icon: <Target className="h-4 w-4" /> },
          { label: 'Progress', to: '/progress', icon: <TrendingUp className="h-4 w-4" /> },
        ];

  async function handleMarkAllRead() {
    await notificationService.markAllRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
  }

  async function handleNotificationClick(n: NotificationItem) {
    if (!n.is_read) {
      await notificationService.markRead(n.id);
      setNotifications((prev) => prev.map((item) => (item.id === n.id ? { ...item, is_read: 1 } : item)));
    }
    setNotifOpen(false);
    if (n.link) navigate(n.link);
  }

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <Link to="/" className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Meridian Executive
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav aria-label="Primary navigation" className="mt-4 space-y-1 px-3">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap',
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                )
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-slate-200 p-4">
        <div className="flex items-center gap-3">
          <Avatar src={user?.avatarUrl} name={user?.fullName || user?.email || 'User'} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">{user?.fullName || 'Executive'}</p>
            <p className="truncate text-xs text-slate-500 capitalize">
              {user?.role === 'admin' ? (
                <span className="inline-flex items-center gap-1">
                  <Shield className="h-3 w-3" /> Administrator
                </span>
              ) : (
                user?.role
              )}
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleLogout}
          className="mt-3 w-full justify-center"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign out</span>
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/40" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 backdrop-blur px-4 sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base sm:text-lg font-semibold text-slate-900">{title}</h1>
              {subtitle && <p className="hidden sm:block truncate text-xs text-slate-500">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {actions}

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                <span className="hidden sm:inline">Alerts</span>
                {unreadCount > 0 && (
                  <span className="font-mono tabular-nums font-semibold text-amber-700">({unreadCount})</span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 bg-white shadow-lg z-40">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <span className="text-sm font-semibold text-slate-900">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-xs font-medium text-slate-600 hover:text-slate-900"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs text-slate-500">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => handleNotificationClick(n)}
                          className={cn(
                            'w-full px-4 py-3 text-left transition-colors hover:bg-slate-50',
                            !n.is_read && 'bg-slate-50/70',
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900">{n.title}</span>
                            {!n.is_read && <span className="text-[11px] font-medium text-amber-700">Unread</span>}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">{n.message}</p>
                          <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                            {formatShortDate(n.created_at)}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
