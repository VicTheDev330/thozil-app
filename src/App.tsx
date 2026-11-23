import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  ClipboardList,
  MapPin,
  MessageSquare,
  PlusCircle,
  Search,
  ShieldAlert,
  User as UserIcon,
} from 'lucide-react';
import { t } from './i18n';
import { STORAGE_KEY, dataService, isComplaintHighSeverity } from './services/dataService';
import {
  AppNotification,
  ChatLaunchIntent,
  LangCode,
  User,
  UserRole,
  WorkerProfile,
} from './types';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthModal } from './components/AuthModal';
import { DemoQuickSwitch } from './components/DemoQuickSwitch';
import { FirebaseErrorBoundary } from './components/FirebaseErrorBoundary';
import { HirerView } from './components/HirerView';
import { MessagesView } from './components/MessagesView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PortalGate } from './components/PortalGate';
import { TopBar } from './components/TopBar';
import { WorkerView } from './components/WorkerView';
import { MapProvider } from './components/maps/MapProvider';
import { FirebaseProvider, useFirebase } from './contexts/FirebaseContext';

type WorkerTab = 'discover' | 'near-me' | 'my-jobs' | 'messages' | 'complaints' | 'profile';
type HirerTab = 'post' | 'manage' | 'messages' | 'complaints';

function AppContent() {
  // Start on the PortalGate so users see separate Worker, Job Provider (Hirer), and Safety Admin logins immediately,
  // while the top Demo Quick-Switch bar lets users jump into Rajan, Suresh, Rafiq, or Admin in 1 tap.
  const [currentUser, setCurrentUser] = useState<Omit<User, 'password_hash'> | null>(null);
  const [browsePublic, setBrowsePublic] = useState<boolean>(false);
  const [lang, setLang] = useState<LangCode>('en');
  const [workerTab, setWorkerTab] = useState<WorkerTab>('discover');
  const [hirerTab, setHirerTab] = useState<HirerTab>('manage');
  const [pendingChatIntent, setPendingChatIntent] = useState<ChatLaunchIntent | null>(null);
  const [gmpQuotaBanner, setGmpQuotaBanner] = useState<boolean>(false);
  const [selectedComplaintId, setSelectedComplaintId] = useState<number | null>(null);
  const [authModalState, setAuthModalState] = useState<{ open: boolean; role: UserRole }>({
    open: false,
    role: 'worker',
  });
  const [refreshTick, setRefreshTick] = useState(0);

  const { totalUnreadMessages } = useFirebase();

  const workerProfile: WorkerProfile | null =
    currentUser?.role === 'worker'
      ? dataService.getWorkerReviews(currentUser.id).profile
      : null;

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setRefreshTick((n) => n + 1);
      }
    };
    const handleQuota = () => setGmpQuotaBanner(true);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('gmp-quota-exceeded', handleQuota);
    };
  }, []);

  const bumpRefresh = () => setRefreshTick((n) => n + 1);

  const handleChangeLang = (newLang: LangCode) => {
    setLang(newLang);
    if (currentUser) {
      const updated = dataService.updateUserLanguage(currentUser.id, newLang);
      if (updated) setCurrentUser(updated);
    }
  };

  const handleSwitchPersona = (userId: number) => {
    const user = dataService.getUserById(userId);
    if (!user) return;
    setCurrentUser(user);
    setBrowsePublic(false);
    setSelectedComplaintId(null);
    setLang(user.preferred_lang);
    if (user.role === 'hirer') {
      setHirerTab('manage');
    } else if (user.role === 'worker') {
      setWorkerTab('discover');
    }
    bumpRefresh();
  };

  const handleResetDemo = () => {
    dataService.resetDemoData();
    setCurrentUser(null);
    setBrowsePublic(false);
    setSelectedComplaintId(null);
    setPendingChatIntent(null);
    setLang('en');
    bumpRefresh();
  };

  const handleAuthenticated = (
    user: Omit<User, 'password_hash'>,
    _profile: WorkerProfile | null
  ) => {
    setCurrentUser(user);
    setBrowsePublic(false);
    setSelectedComplaintId(null);
    setLang(user.preferred_lang);
    if (user.role === 'hirer') {
      setHirerTab('manage');
    } else if (user.role === 'worker') {
      setWorkerTab('discover');
    }
    bumpRefresh();
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setBrowsePublic(false);
    setSelectedComplaintId(null);
    setPendingChatIntent(null);
    setWorkerTab('discover');
    bumpRefresh();
  };

  const openPortalAuth = (role: UserRole) => {
    setAuthModalState({ open: true, role });
  };

  const activeTab =
    currentUser?.role === 'admin'
      ? 'admin'
      : currentUser?.role === 'hirer'
        ? hirerTab
        : workerTab;

  const handleSelectTab = (tab: string) => {
    if (!currentUser && !browsePublic) {
      setBrowsePublic(true);
    }
    if (currentUser?.role === 'admin') {
      return;
    }
    if (currentUser?.role === 'hirer') {
      setHirerTab(tab as HirerTab);
    } else {
      setWorkerTab(tab as WorkerTab);
    }
  };

  const handleOpenChat = (intent: ChatLaunchIntent) => {
    if (!currentUser && !browsePublic) {
      setBrowsePublic(true);
    }
    setPendingChatIntent(intent);
    if (currentUser?.role === 'hirer') {
      setHirerTab('messages');
    } else if (currentUser?.role !== 'admin') {
      setWorkerTab('messages');
    }
  };

  const handleSelectNotification = (notif: AppNotification) => {
    if (!currentUser) return;
    if (notif.complaint_id) {
      setSelectedComplaintId(notif.complaint_id);
    }
    if (currentUser.role === 'hirer') {
      setHirerTab('complaints');
    } else if (currentUser.role === 'worker') {
      setWorkerTab('complaints');
    }
  };

  // Compute unread / actionable complaint badge count for TopBar & mobile nav
  const unreadComplaintBadge = (() => {
    if (!currentUser) return 0;
    const unreadNotifCount = dataService
      .getUserNotifications(currentUser.id)
      .filter((n) => !n.is_read && n.complaint_id !== null).length;

    if (currentUser.role === 'hirer') {
      const pendingHirer = dataService
        .getHirerComplaints(currentUser.id)
        .filter((c) => c.status === 'submitted' || c.status === 'delivered').length;
      return Math.max(unreadNotifCount, pendingHirer);
    }
    if (currentUser.role === 'admin') {
      const actionableAdmin = dataService
        .getAdminComplaints()
        .filter(
          (c) =>
            c.status !== 'resolved' &&
            (c.status === 'escalated' || isComplaintHighSeverity(c.category))
        ).length;
      return Math.max(unreadNotifCount, actionableAdmin);
    }
    return unreadNotifCount;
  })();

  const showPortalGate = !currentUser && !browsePublic;
  const unreadMsgCount = currentUser?.role === 'admin' ? 0 : totalUnreadMessages;

  return (
    <MapProvider lang={lang}>
      <div className="min-h-screen flex flex-col bg-[#F8FAF9] text-slate-900">
        {gmpQuotaBanner && (
          <div
            role="status"
            className="sticky top-0 z-50 bg-amber-100 border-b border-amber-300 text-amber-950 px-4 py-2 text-xs sm:text-sm font-medium flex items-center justify-between gap-3"
          >
            <span>
              The map demo key has exceeded its daily free quota. You can replace it with your own API key to restore full access. Learn more at the{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-bold"
              >
                maps developer site
              </a>
              .
            </span>
            <button
              type="button"
              onClick={() => setGmpQuotaBanner(false)}
              className="px-2 py-0.5 rounded bg-amber-200 text-amber-950 text-xs font-bold shrink-0 cursor-pointer"
            >
              {t(lang, 'close')}
            </button>
          </div>
        )}

        <TopBar
          lang={lang}
          onChangeLang={handleChangeLang}
          currentUser={currentUser}
          activeTab={activeTab}
          refreshTick={refreshTick}
          unreadComplaintBadge={unreadComplaintBadge}
          unreadMessagesBadge={unreadMsgCount}
          onSelectTab={handleSelectTab}
          onOpenPortalAuth={openPortalAuth}
          onLogout={handleLogout}
          onDataChanged={bumpRefresh}
          onSelectNotification={handleSelectNotification}
        />

        <DemoQuickSwitch
          lang={lang}
          currentUser={currentUser}
          onSwitchPersona={handleSwitchPersona}
          onResetDemo={handleResetDemo}
        />

        {/* Main Content Workspace */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 pb-24 md:pb-10">
          {showPortalGate ? (
            <PortalGate
              lang={lang}
              onSelectPortal={openPortalAuth}
              onBrowsePublic={() => {
                setBrowsePublic(true);
                setWorkerTab('discover');
              }}
            />
          ) : currentUser?.role === 'admin' ? (
            <AdminDashboard
              lang={lang}
              currentUser={currentUser}
              refreshTick={refreshTick}
              selectedComplaintId={selectedComplaintId}
              onClearSelectedComplaint={() => setSelectedComplaintId(null)}
              onDataChanged={bumpRefresh}
            />
          ) : currentUser?.role === 'hirer' ? (
            hirerTab === 'messages' ? (
              <MessagesView
                lang={lang}
                currentAppUser={currentUser}
                pendingIntent={pendingChatIntent}
                onClearIntent={() => setPendingChatIntent(null)}
              />
            ) : (
              <HirerView
                lang={lang}
                activeTab={hirerTab}
                currentUser={currentUser}
                refreshTick={refreshTick}
                selectedComplaintId={selectedComplaintId}
                onClearSelectedComplaint={() => setSelectedComplaintId(null)}
                onDataChanged={bumpRefresh}
                onSelectTab={setHirerTab}
                onOpenChat={handleOpenChat}
              />
            )
          ) : workerTab === 'messages' ? (
            <MessagesView
              lang={lang}
              currentAppUser={currentUser}
              pendingIntent={pendingChatIntent}
              onClearIntent={() => setPendingChatIntent(null)}
            />
          ) : (
            <WorkerView
              lang={lang}
              activeTab={workerTab}
              currentUser={currentUser}
              workerProfile={workerProfile}
              refreshTick={refreshTick}
              selectedComplaintId={selectedComplaintId}
              onClearSelectedComplaint={() => setSelectedComplaintId(null)}
              onRequireAuth={() => openPortalAuth('worker')}
              onDataChanged={(updatedUser) => {
                if (updatedUser) setCurrentUser(updatedUser);
                bumpRefresh();
              }}
              onSelectTab={setWorkerTab}
              onOpenChat={handleOpenChat}
            />
          )}
        </main>

        {/* Mobile Bottom Thumb-Zone Navigation Bar (<= 64px height) */}
        {!showPortalGate && currentUser?.role !== 'admin' && (
          <nav
            aria-label="Mobile bottom navigation"
            className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-white/95 backdrop-blur-md border-t border-slate-200"
          >
            {currentUser?.role === 'hirer' ? (
              <div className="grid grid-cols-4 h-full">
                <button
                  type="button"
                  onClick={() => setHirerTab('post')}
                  className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                    hirerTab === 'post' ? 'text-emerald-700' : 'text-slate-600'
                  }`}
                >
                  <PlusCircle className="w-5 h-5" aria-hidden="true" />
                  <span className="truncate max-w-full px-1">{t(lang, 'navPostJob')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setHirerTab('manage')}
                  className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                    hirerTab === 'manage' ? 'text-emerald-700' : 'text-slate-600'
                  }`}
                >
                  <ClipboardList className="w-5 h-5" aria-hidden="true" />
                  <span className="truncate max-w-full px-1">{t(lang, 'navManageJobs')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setHirerTab('messages')}
                  className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                    hirerTab === 'messages' ? 'text-emerald-700' : 'text-slate-600'
                  }`}
                >
                  <MessageSquare className="w-5 h-5" aria-hidden="true" />
                  <span className="truncate max-w-full px-1">{t(lang, 'navMessages')}</span>
                  {unreadMsgCount > 0 && (
                    <span className="absolute top-1.5 right-3 font-mono-nums text-[10px] font-bold px-1 rounded bg-emerald-700 text-white leading-tight">
                      {unreadMsgCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setHirerTab('complaints')}
                  className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                    hirerTab === 'complaints' ? 'text-emerald-700' : 'text-slate-600'
                  }`}
                >
                  <ShieldAlert className="w-5 h-5" aria-hidden="true" />
                  <span className="truncate max-w-full px-1">{t(lang, 'navWorkerComplaints')}</span>
                  {unreadComplaintBadge > 0 && (
                    <span className="absolute top-1.5 right-3 font-mono-nums text-[10px] font-bold px-1 rounded bg-red-600 text-white leading-tight">
                      {unreadComplaintBadge}
                    </span>
                  )}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-6 h-full">
                <button
                  type="button"
                  onClick={() => setWorkerTab('discover')}
                  className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                    workerTab === 'discover' ? 'text-emerald-700' : 'text-slate-600'
                  }`}
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                  <span className="truncate max-w-full px-0.5">{t(lang, 'navDiscover')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWorkerTab('near-me')}
                  className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                    workerTab === 'near-me' ? 'text-emerald-700' : 'text-slate-600'
                  }`}
                >
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                  <span className="truncate max-w-full px-0.5">{t(lang, 'navJobsNearMe')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWorkerTab('my-jobs')}
                  className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                    workerTab === 'my-jobs' ? 'text-emerald-700' : 'text-slate-600'
                  }`}
                >
                  <Briefcase className="w-4 h-4" aria-hidden="true" />
                  <span className="truncate max-w-full px-0.5">{t(lang, 'navMyJobs')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWorkerTab('messages')}
                  className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                    workerTab === 'messages' ? 'text-emerald-700' : 'text-slate-600'
                  }`}
                >
                  <MessageSquare className="w-4 h-4" aria-hidden="true" />
                  <span className="truncate max-w-full px-0.5">{t(lang, 'navMessages')}</span>
                  {unreadMsgCount > 0 && (
                    <span className="absolute top-1.5 right-1 font-mono-nums text-[9px] font-bold px-1 rounded bg-emerald-700 text-white leading-tight">
                      {unreadMsgCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setWorkerTab('complaints')}
                  className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                    workerTab === 'complaints' ? 'text-emerald-700' : 'text-slate-600'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                  <span className="truncate max-w-full px-0.5">{t(lang, 'navMyComplaints')}</span>
                  {unreadComplaintBadge > 0 && (
                    <span className="absolute top-1.5 right-1 font-mono-nums text-[9px] font-bold px-1 rounded bg-red-600 text-white leading-tight">
                      {unreadComplaintBadge}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setWorkerTab('profile')}
                  className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                    workerTab === 'profile' ? 'text-emerald-700' : 'text-slate-600'
                  }`}
                >
                  <UserIcon className="w-4 h-4" aria-hidden="true" />
                  <span className="truncate max-w-full px-0.5">{t(lang, 'navMyProfile')}</span>
                </button>
              </div>
            )}
          </nav>
        )}

        <AuthModal
          isOpen={authModalState.open}
          portalRole={authModalState.role}
          lang={lang}
          onClose={() => setAuthModalState((s) => ({ ...s, open: false }))}
          onSwitchPortalRole={(role) => setAuthModalState({ open: true, role })}
          onAuthenticated={handleAuthenticated}
        />

        <OfflineIndicator lang={lang} />
      </div>
    </MapProvider>
  );
}

export default function App() {
  return (
    <FirebaseErrorBoundary>
      <FirebaseProvider>
        <AppContent />
      </FirebaseProvider>
    </FirebaseErrorBoundary>
  );
}
