import React from 'react';
import { Briefcase, Globe, HardHat, LogOut } from 'lucide-react';
import { LANGUAGES, t } from '../i18n';
import { AppNotification, LangCode, User, UserRole } from '../types';
import { NotificationBell } from './NotificationBell';
import { PWAInstallButton } from './PWAInstallButton';

interface TopBarProps {
  lang: LangCode;
  onChangeLang: (lang: LangCode) => void;
  currentUser: Omit<User, 'password_hash'> | null;
  activeTab: string;
  refreshTick: number;
  unreadComplaintBadge?: number;
  unreadMessagesBadge?: number;
  onSelectTab: (tab: string) => void;
  onOpenPortalAuth: (role: UserRole) => void;
  onLogout: () => void;
  onDataChanged: () => void;
  onSelectNotification: (notif: AppNotification) => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  lang,
  onChangeLang,
  currentUser,
  activeTab,
  refreshTick,
  unreadComplaintBadge = 0,
  unreadMessagesBadge = 0,
  onSelectTab,
  onOpenPortalAuth,
  onLogout,
  onDataChanged,
  onSelectNotification,
}) => {
  const tabs: Array<{ id: string; label: string; badge?: number; badgeColor?: 'red' | 'emerald' }> =
    currentUser?.role === 'admin'
      ? [{ id: 'admin', label: t(lang, 'navAdminComplaints'), badge: unreadComplaintBadge }]
      : currentUser?.role === 'hirer'
        ? [
            { id: 'post', label: t(lang, 'navPostJob') },
            { id: 'manage', label: t(lang, 'navManageJobs') },
            {
              id: 'messages',
              label: t(lang, 'navMessages'),
              badge: unreadMessagesBadge,
              badgeColor: 'emerald',
            },
            {
              id: 'complaints',
              label: t(lang, 'navWorkerComplaints'),
              badge: unreadComplaintBadge,
            },
          ]
        : [
            { id: 'discover', label: t(lang, 'navDiscover') },
            { id: 'near-me', label: t(lang, 'navJobsNearMe') },
            { id: 'my-jobs', label: t(lang, 'navMyJobs') },
            {
              id: 'messages',
              label: t(lang, 'navMessages'),
              badge: unreadMessagesBadge,
              badgeColor: 'emerald',
            },
            {
              id: 'complaints',
              label: t(lang, 'navMyComplaints'),
              badge: unreadComplaintBadge,
            },
            { id: 'profile', label: t(lang, 'navMyProfile') },
          ];

  return (
    <header className="sticky top-0 z-40 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-6xl mx-auto h-full px-4 flex items-center justify-between gap-3 sm:gap-6">
        {/* Zone 1: Brand Title */}
        <button
          type="button"
          onClick={() => onSelectTab(tabs[0].id)}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-700 rounded"
        >
          {t(lang, 'brand')}
        </button>

        {/* Zone 2: Desktop Single-Line Navigation Links */}
        <nav className="hidden md:flex items-center gap-4 lg:gap-5" aria-label="Primary navigation">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`inline-flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'border-emerald-700 text-emerald-800'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                {tab.badge && tab.badge > 0 ? (
                  <span
                    className={`font-mono-nums text-[11px] font-bold px-1.5 py-0.5 rounded text-white leading-none ${
                      tab.badgeColor === 'emerald' ? 'bg-emerald-700' : 'bg-red-600'
                    }`}
                  >
                    {tab.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Language Switcher + Notifications + Install + Separate Portal Auth Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="relative flex items-center">
            <Globe
              className="w-4 h-4 text-slate-500 absolute left-2.5 pointer-events-none"
              aria-hidden="true"
            />
            <select
              aria-label={t(lang, 'preferredLangLabel')}
              value={lang}
              onChange={(e) => onChangeLang(e.target.value as LangCode)}
              className="min-h-[40px] pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 cursor-pointer"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.short} · {l.label}
                </option>
              ))}
            </select>
          </div>

          {currentUser && (
            <NotificationBell
              lang={lang}
              userId={currentUser.id}
              refreshTick={refreshTick}
              onDataChanged={onDataChanged}
              onSelectNotification={onSelectNotification}
            />
          )}

          <PWAInstallButton lang={lang} />

          {currentUser ? (
            <div className="flex items-center gap-2">
              <span className="hidden lg:inline text-xs font-semibold text-slate-600 whitespace-nowrap">
                {currentUser.name} ·{' '}
                {currentUser.role === 'admin'
                  ? t(lang, 'roleBadgeAdmin')
                  : currentUser.role === 'hirer'
                    ? t(lang, 'roleBadgeHirer')
                    : t(lang, 'roleBadgeWorker')}
              </span>
              <button
                type="button"
                onClick={onLogout}
                title={t(lang, 'signOut')}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs sm:text-sm font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">{t(lang, 'signOut')}</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onOpenPortalAuth('worker')}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <HardHat className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t(lang, 'workerLoginBtn')}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenPortalAuth('hirer')}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Briefcase className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">{t(lang, 'hirerLoginBtn')}</span>
                <span className="sm:hidden">{t(lang, 'roleBadgeHirer')}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
