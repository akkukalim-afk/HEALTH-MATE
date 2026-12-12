import { useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  CalendarCheck2,
  ChevronDown,
  FileText,
  Headset,
  Home,
  LogOut,
  Menu,
  Route as RouteIcon,
  Settings,
  User,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { HealthMateLogo } from '@/components/brand/HealthMateLogo';
import { LavenderBackdrop } from '@/components/layout/LavenderBackdrop';
import { LanguageDropdownPill } from '@/components/layout/LanguageSelector';
import { useAuthStore } from '@/stores/authStore';

interface DashboardLayoutProps {
  children: ReactNode;
  userName?: string;
}

export function DashboardLayout({ children, userName }: DashboardLayoutProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { profile, firebaseUser, role, logout } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const displayName =
    userName ||
    profile?.fullName?.split(' ')[0] ||
    firebaseUser?.displayName?.split(' ')[0] ||
    'Guest';

  const navItems = [
    { to: '/home', label: t('nav.home'), icon: Home },
    { to: '/doctors', label: t('home.quickActions.findDoctor'), icon: User },
    { to: '/journey', label: t('nav.journey'), icon: RouteIcon },
    { to: '/appointments', label: t('nav.appointments'), icon: CalendarCheck2 },
    { to: '/reports', label: t('nav.reports'), icon: FileText },
    { to: '/settings', label: t('nav.settings'), icon: Settings },
    ...(role === 'staff' || role === 'admin'
      ? [{ to: '/staff', label: t('nav.staff'), icon: Headset }]
      : []),
    ...(role === 'admin' ? [{ to: '/admin', label: t('nav.admin'), icon: BarChart3 }] : []),
  ];

  const handleLogout = async () => {
    setUserMenuOpen(false);
    await logout();
    navigate('/');
  };

  return (
    <LavenderBackdrop>
      <div className="min-h-screen flex flex-col lg:flex-row">
        <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:justify-between bg-sidebar text-white p-5 shrink-0 shadow-2xl">
          <div className="space-y-8">
            <div className="pt-1">
              <HealthMateLogo variant="light" />
            </div>

            <nav className="space-y-1.5" aria-label="Primary Navigation">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-full px-4 py-3 text-sm font-medium transition-all ${
                        isActive
                          ? 'bg-gradient-to-r from-primary to-primary-light text-white shadow-lg'
                          : 'text-lavender-200/85 hover:bg-sidebar-hover hover:text-white'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex items-center gap-3 rounded-full px-4 py-3 text-sm font-medium text-lavender-200/85 hover:bg-sidebar-hover hover:text-white transition"
          >
            <LogOut className="h-4 w-4" />
            <span>{t('nav.logout')}</span>
          </button>
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="relative z-10 w-68 max-w-[80vw] bg-sidebar text-white p-5 flex flex-col justify-between shadow-2xl">
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <HealthMateLogo variant="light" />
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    aria-label="Close navigation menu"
                    className="rounded-full p-2 text-lavender-200 hover:bg-sidebar-hover"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <nav className="space-y-1.5">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={() => setMobileOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-3 rounded-full px-4 py-3 text-sm font-medium transition ${
                            isActive
                              ? 'bg-gradient-to-r from-primary to-primary-light text-white shadow-lg'
                              : 'text-lavender-200/85 hover:bg-sidebar-hover hover:text-white'
                          }`
                        }
                      >
                        <Icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </NavLink>
                    );
                  })}
                </nav>
              </div>

              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex items-center gap-3 rounded-full px-4 py-3 text-sm font-medium text-lavender-200/85 hover:bg-sidebar-hover hover:text-white transition"
              >
                <LogOut className="h-4 w-4" />
                <span>{t('nav.logout')}</span>
              </button>
            </aside>
          </div>
        )}

        <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-6">
          <header className="flex items-center justify-between px-4 sm:px-8 pt-4 pb-2">
            <div className="flex items-center gap-3 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-xl bg-white/80 p-2 text-primary-dark shadow-sm border border-lavender-200"
              >
                <Menu className="h-5 w-5" />
              </button>
              <HealthMateLogo showTagline={false} />
            </div>

            <div className="hidden lg:block text-xs font-medium text-slate-500">
              {t('brand.subline')}
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden sm:block">
                <LanguageDropdownPill />
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((o) => !o)}
                  aria-expanded={userMenuOpen}
                  className="inline-flex items-center gap-2 rounded-full border border-lavender-300 bg-white/90 pl-1.5 pr-3.5 py-1.5 text-sm font-semibold text-primary-dark shadow-sm hover:border-primary transition"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-primary-light to-primary text-white text-xs font-bold">
                    {displayName.slice(0, 1).toUpperCase()}
                  </span>
                  <span>Hi, {displayName}</span>
                  <ChevronDown className="h-4 w-4 text-slate-500" />
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-44 rounded-2xl border border-lavender-200 bg-white p-1.5 shadow-xl z-40">
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        navigate('/settings');
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-lavender-50"
                    >
                      <User className="h-4 w-4 text-primary" />
                      <span>Profile</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        navigate('/settings');
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-lavender-50"
                    >
                      <Settings className="h-4 w-4 text-primary" />
                      <span>Language</span>
                    </button>
                    <hr className="my-1 border-lavender-100" />
                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-rose-600 hover:bg-rose-50"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>{t('nav.logout')}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          <main className="flex-1 px-4 sm:px-8 py-4 max-w-5xl w-full mx-auto">{children}</main>

          <footer className="px-4 sm:px-8 pt-2 pb-4 text-center text-xs text-slate-500">
            {t('disclaimer')}
          </footer>
        </div>

        <nav
          className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-sidebar/95 backdrop-blur-md text-white border-t border-white/10 flex items-center justify-around py-2 px-1"
          aria-label="Mobile Navigation"
        >
          {navItems.slice(0, 5).map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-[10px] font-medium transition ${
                    isActive ? 'text-white bg-primary/90' : 'text-lavender-200/80'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                <span className="whitespace-nowrap">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>
    </LavenderBackdrop>
  );
}
