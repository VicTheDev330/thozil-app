import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  CheckCheck,
  Clock,
  HardHat,
  Loader2,
  LogOut,
  MessageSquare,
  Plus,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { t } from '../i18n';
import { KERALA_DISTRICTS } from '../services/dataService';
import { chatService, formatChatTime } from '../services/chatService';
import {
  ChatConversation,
  ChatLaunchIntent,
  ChatMessageItem,
  ChatUserRole,
  DirectoryProfile,
  DistrictName,
  LangCode,
  User,
} from '../types';

interface MessagesViewProps {
  lang: LangCode;
  currentAppUser: Omit<User, 'password_hash'> | null;
  pendingIntent: ChatLaunchIntent | null;
  onClearIntent: () => void;
}

const Avatar: React.FC<{ name: string; image?: string; size?: 'sm' | 'md' }> = ({
  name,
  image,
  size = 'md',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const initials = (name || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const dims = size === 'sm' ? 'w-7 h-7 text-[11px]' : 'w-10 h-10 text-xs';

  if (image && !imgFailed) {
    return (
      <img
        src={image}
        alt={name}
        onError={() => setImgFailed(true)}
        referrerPolicy="no-referrer"
        className={`${dims} rounded-full object-cover border border-slate-200 shrink-0 bg-slate-100`}
      />
    );
  }

  return (
    <div
      className={`${dims} rounded-full bg-emerald-100 text-emerald-900 font-bold flex items-center justify-center shrink-0 border border-emerald-200`}
    >
      {initials || 'U'}
    </div>
  );
};

export const MessagesView: React.FC<MessagesViewProps> = ({
  lang,
  currentAppUser,
  pendingIntent,
  onClearIntent,
}) => {
  const {
    firebaseUser,
    authReady,
    chatProfile,
    profileLoading,
    directoryProfiles,
    firestoreJobs,
    conversations,
    authError,
    firestoreError,
    quotaExceeded,
    firestoreUpgradeUrl,
    signInWithGoogle,
    signOutFirebase,
    saveChatProfile,
    clearAuthError,
  } = useFirebase();

  const isOnline = useOnlineStatus();

  // Profile setup state (only shown if authenticated without profile)
  const [setupName, setSetupName] = useState('');
  const [setupRole, setSetupRole] = useState<ChatUserRole>(
    currentAppUser?.role === 'hirer' ? 'hirer' : 'worker'
  );
  const [setupDistrict, setSetupDistrict] = useState<DistrictName>(
    currentAppUser?.district || 'Palakkad'
  );
  const [setupPhone, setSetupPhone] = useState('');
  const [setupSaving, setSetupSaving] = useState(false);
  const [setupError, setSetupError] = useState('');

  // Chat UI state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [intentToResolve, setIntentToResolve] = useState<ChatLaunchIntent | null>(null);
  const [creatingConv, setCreatingConv] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [optimisticConv, setOptimisticConv] = useState<ChatConversation | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (firebaseUser && !chatProfile) {
      setSetupName(firebaseUser.displayName || currentAppUser?.name || '');
      setSetupRole(currentAppUser?.role === 'hirer' ? 'hirer' : 'worker');
      setSetupDistrict(currentAppUser?.district || 'Palakkad');
    }
  }, [firebaseUser, chatProfile, currentAppUser]);

  const mergedConversations = useMemo(() => {
    if (
      optimisticConv &&
      !conversations.some((c) => c.conversationId === optimisticConv.conversationId)
    ) {
      return [optimisticConv, ...conversations];
    }
    return conversations;
  }, [conversations, optimisticConv]);

  const activeConversation: ChatConversation | null = useMemo(() => {
    if (!selectedConvId) return null;
    return mergedConversations.find((c) => c.conversationId === selectedConvId) || null;
  }, [mergedConversations, selectedConvId]);

  const filteredConversations = useMemo(() => {
    if (!firebaseUser) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return mergedConversations;
    return mergedConversations.filter((conv) => {
      const otherName =
        conv.hirerId === firebaseUser.uid ? conv.workerName : conv.hirerName;
      return (
        otherName.toLowerCase().includes(q) ||
        conv.jobTitle.toLowerCase().includes(q) ||
        conv.lastMessage.toLowerCase().includes(q)
      );
    });
  }, [mergedConversations, firebaseUser, searchQuery]);

  // Opposite-role verified users for starting conversations
  const partnerCandidates = useMemo(() => {
    if (!firebaseUser || !chatProfile) return [];
    const targetRole: ChatUserRole = chatProfile.role === 'hirer' ? 'worker' : 'hirer';
    return directoryProfiles.filter(
      (p) => p.uid !== firebaseUser.uid && p.role === targetRole
    );
  }, [directoryProfiles, firebaseUser, chatProfile]);

  const startConversationWithPartner = async (
    partner: DirectoryProfile,
    jobId: string,
    jobTitle: string
  ) => {
    if (!chatProfile) return;
    setCreatingConv(true);
    setSendError(null);
    setModalError(null);
    try {
      const isMeHirer = chatProfile.role === 'hirer';
      const hirer = isMeHirer
        ? { uid: chatProfile.uid, name: chatProfile.name, profileImage: chatProfile.profileImage }
        : { uid: partner.uid, name: partner.name, profileImage: partner.profileImage };
      const worker = isMeHirer
        ? { uid: partner.uid, name: partner.name, profileImage: partner.profileImage }
        : { uid: chatProfile.uid, name: chatProfile.name, profileImage: chatProfile.profileImage };

      const conv = await chatService.getOrCreateConversation({
        jobId,
        jobTitle,
        hirer,
        worker,
        existingConversations: conversations,
      });
      setOptimisticConv(conv);
      setSelectedConvId(conv.conversationId);
      setShowNewChatModal(false);
      setIntentToResolve(null);
    } catch (err) {
      let friendly = err instanceof Error ? err.message : 'Unable to start conversation';
      try {
        const parsed = JSON.parse(friendly) as { error?: string };
        if (parsed?.error) friendly = parsed.error;
      } catch {
        // plain text error
      }
      setSendError(friendly);
      setModalError(friendly);
    } finally {
      setCreatingConv(false);
    }
  };

  // Resolve pendingIntent passed from "Message Hirer" / "Message Worker" buttons
  useEffect(() => {
    if (!pendingIntent || !firebaseUser || !chatProfile) return;

    if (pendingIntent.partnerUid && pendingIntent.partnerUid !== firebaseUser.uid) {
      const partnerFromDir = directoryProfiles.find(
        (p) => p.uid === pendingIntent.partnerUid
      );
      const partner: DirectoryProfile = partnerFromDir || {
        uid: pendingIntent.partnerUid,
        name: pendingIntent.partnerName || 'Thozhil User',
        role:
          pendingIntent.partnerRole ||
          (chatProfile.role === 'hirer' ? 'worker' : 'hirer'),
        profileImage: pendingIntent.partnerImage || '',
        location: 'Kerala',
        skills: '',
      };

      void startConversationWithPartner(
        partner,
        pendingIntent.jobId,
        pendingIntent.jobTitle
      ).finally(() => {
        onClearIntent();
      });
    } else {
      // Local demo item without a verified Firebase partner UID -> ask user to pick a verified account
      setIntentToResolve(pendingIntent);
      setShowNewChatModal(true);
      onClearIntent();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingIntent, firebaseUser, chatProfile]);

  // Real-time message listener for the selected conversation
  useEffect(() => {
    if (!firebaseUser || !selectedConvId) {
      setMessages([]);
      setMessagesLoading(false);
      return;
    }

    setMessagesLoading(true);
    setMessagesError(null);
    const unsub = chatService.subscribeMessages(
      selectedConvId,
      firebaseUser.uid,
      (list) => {
        setMessages(list);
        setMessagesLoading(false);
      },
      (err) => {
        setMessagesLoading(false);
        setMessagesError(err.message);
      }
    );

    return () => unsub();
  }, [firebaseUser, selectedConvId]);

  // Auto-mark incoming unread messages as read when conversation is persisted & open
  useEffect(() => {
    if (!firebaseUser || !activeConversation) return;
    const isPersisted = conversations.some(
      (c) => c.conversationId === activeConversation.conversationId
    );
    if (!isPersisted) return;

    const isHirer = firebaseUser.uid === activeConversation.hirerId;
    const unreadCounter = isHirer
      ? activeConversation.unreadByHirer
      : activeConversation.unreadByWorker;
    const hasUnreadMsgs = messages.some(
      (m) => m.receiverId === firebaseUser.uid && !m.isRead && !m.hasPendingWrites
    );

    if (hasUnreadMsgs || unreadCounter > 0) {
      void chatService
        .markConversationMessagesRead({
          conversation: activeConversation,
          currentUid: firebaseUser.uid,
          messages,
        })
        .catch(() => {
          // silently handled via handleFirestoreError logs
        });
    }
  }, [firebaseUser, activeConversation, conversations, messages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, selectedConvId]);

  const handleSaveSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSetupError('');
    setSetupSaving(true);
    try {
      await saveChatProfile({
        name: setupName.trim() || firebaseUser.displayName || 'Thozhil User',
        role: setupRole,
        profileImage: firebaseUser.photoURL || '',
        phone: setupPhone.trim(),
        location: setupDistrict,
        skills: '',
      });
    } catch (err) {
      setSetupError(err instanceof Error ? err.message : 'Unable to save profile');
    } finally {
      setSetupSaving(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConversation || !chatProfile || !draft.trim() || sending) return;
    if (!isOnline) {
      setSendError(t(lang, 'chat.offlineHint'));
      return;
    }
    const textToSend = draft.trim();
    setSending(true);
    setSendError(null);
    setDraft('');
    try {
      await chatService.sendMessage({
        conversation: activeConversation,
        senderProfile: chatProfile,
        text: textToSend,
      });
    } catch (err) {
      setDraft(textToSend);
      setSendError(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  // Loading auth state
  if (!authReady || profileLoading) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-10 flex flex-col items-center justify-center gap-3 text-slate-600">
        <Loader2 className="w-6 h-6 animate-spin text-emerald-700" />
        <p className="text-sm font-semibold">{t(lang, 'chat.loadingChat')}</p>
      </div>
    );
  }

  // Gate 1: Real Firebase Google Sign-In required
  if (!firebaseUser) {
    return (
      <div className="max-w-xl mx-auto space-y-5">
        <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 space-y-5 shadow-sm">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <MessageSquare className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900">
                {t(lang, 'chat.authGateTitle')}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {t(lang, 'chat.authGateDesc')}
              </p>
            </div>
          </div>

          {currentAppUser && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-700 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                Active local preview: <strong>{currentAppUser.name}</strong> (
                {currentAppUser.role})
              </span>
            </div>
          )}

          {authError && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-800 flex items-center justify-between gap-2">
              <span>{authError}</span>
              <button
                type="button"
                onClick={clearAuthError}
                className="text-red-700 hover:text-red-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-emerald-700 text-white text-sm font-bold hover:bg-emerald-800 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <UserCheck className="w-4 h-4" aria-hidden="true" />
            <span>{t(lang, 'chat.signInGoogleBtn')}</span>
          </button>

          <div className="rounded-xl bg-sky-50 border border-sky-200 p-4 space-y-1.5">
            <div className="text-xs font-bold text-sky-950 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-sky-700 shrink-0" />
              <span>{t(lang, 'chat.twoSessionTipTitle')}</span>
            </div>
            <p className="text-xs text-sky-900 leading-relaxed">
              {t(lang, 'chat.twoSessionTipBody')}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Gate 2: First-time verified Firestore profile setup (role + name + district)
  if (!chatProfile) {
    return (
      <div className="max-w-lg mx-auto rounded-2xl bg-white border border-slate-200 p-6 sm:p-7 space-y-5 shadow-sm">
        <div className="flex items-center gap-3">
          <Avatar
            name={firebaseUser.displayName || 'User'}
            image={firebaseUser.photoURL || ''}
          />
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {t(lang, 'chat.setupTitle')}
            </h1>
            <p className="text-xs text-slate-600">{firebaseUser.email}</p>
          </div>
        </div>

        <p className="text-xs text-slate-600">{t(lang, 'chat.setupDesc')}</p>

        {setupError && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-800">
            {setupError}
          </div>
        )}

        <form onSubmit={handleSaveSetup} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {t(lang, 'fullNameLabel')}
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={setupName}
              onChange={(e) => setSetupName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Role
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setSetupRole('worker')}
                className={`min-h-[46px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer ${
                  setupRole === 'worker'
                    ? 'border-emerald-700 bg-emerald-700 text-white'
                    : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                <HardHat className="w-4 h-4" />
                <span>{t(lang, 'chat.roleWorker')}</span>
              </button>
              <button
                type="button"
                onClick={() => setSetupRole('hirer')}
                className={`min-h-[46px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer ${
                  setupRole === 'hirer'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                <Briefcase className="w-4 h-4" />
                <span>{t(lang, 'chat.roleHirer')}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {t(lang, 'locationLabel')}
              </label>
              <select
                value={setupDistrict}
                onChange={(e) => setSetupDistrict(e.target.value as DistrictName)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900"
              >
                {KERALA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {t(lang, `districts.${d}`)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {t(lang, 'phoneLabel')} (Optional)
              </label>
              <input
                type="tel"
                maxLength={20}
                value={setupPhone}
                onChange={(e) => setSetupPhone(e.target.value)}
                placeholder="9847XXXXXX"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 font-mono-nums text-sm text-slate-900"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={setupSaving}
              className="flex-1 min-h-[46px] rounded-xl bg-emerald-700 text-white text-sm font-bold hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
            >
              {setupSaving ? t(lang, 'chat.sending') : t(lang, 'chat.saveProfileBtn')}
            </button>
            <button
              type="button"
              onClick={() => void signOutFirebase()}
              className="min-h-[46px] px-4 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {t(lang, 'chat.signOutChatBtn')}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Quota Exceeded Banner */}
      {quotaExceeded && (
        <div className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 text-xs sm:text-sm text-amber-950 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>{t(lang, 'chat.quotaWarning')}</span>
          </div>
          <a
            href={firestoreUpgradeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-bold underline text-amber-950"
          >
            Firebase Console
          </a>
        </div>
      )}

      {firestoreError && !quotaExceeded && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-800">
          {firestoreError}
        </div>
      )}

      {sendError && !activeConversation && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-800 flex items-center justify-between gap-2">
          <span>{sendError}</span>
          <button
            type="button"
            onClick={() => setSendError(null)}
            aria-label={t(lang, 'close')}
            className="text-red-700 hover:text-red-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* WhatsApp-Style Split Chat Container */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[calc(100vh-12rem)] min-h-[500px] max-h-[760px]">
        {/* LEFT PANEL: Conversations List */}
        <aside
          className={`md:col-span-5 lg:col-span-4 border-r border-slate-200 flex flex-col min-h-0 bg-white ${
            activeConversation ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* Current Authenticated Chat Identity Header */}
          <div className="p-3.5 border-b border-slate-200 bg-slate-50/80 space-y-3 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar name={chatProfile.name} image={chatProfile.profileImage} />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {chatProfile.name}
                  </div>
                  <div className="text-[11px] font-semibold text-emerald-800 flex items-center gap-1">
                    <span>
                      {chatProfile.role === 'hirer'
                        ? t(lang, 'chat.roleHirer')
                        : t(lang, 'chat.roleWorker')}
                    </span>
                    <span>·</span>
                    <span className="truncate">{chatProfile.location}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setIntentToResolve(null);
                    setModalError(null);
                    setShowNewChatModal(true);
                  }}
                  title={t(lang, 'chat.newChatBtn')}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t(lang, 'chat.newChatBtn')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void signOutFirebase()}
                  title={t(lang, 'chat.signOutChatBtn')}
                  aria-label={t(lang, 'chat.signOutChatBtn')}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Search Conversations */}
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t(lang, 'chat.searchPlaceholder')}
                className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>
          </div>

          {/* Conversations List Body */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {filteredConversations.length === 0 ? (
              <div className="p-6 text-center space-y-3">
                <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-sm font-bold text-slate-900">
                    {t(lang, 'chat.noConversations')}
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {t(lang, 'chat.noConversationsHint')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIntentToResolve(null);
                    setModalError(null);
                    setShowNewChatModal(true);
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t(lang, 'chat.newChatBtn')}</span>
                </button>
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const isHirer = firebaseUser.uid === conv.hirerId;
                const otherName = isHirer ? conv.workerName : conv.hirerName;
                const otherImage = isHirer ? conv.workerImage : conv.hirerImage;
                const unread = isHirer ? conv.unreadByHirer : conv.unreadByWorker;
                const isSelected = conv.conversationId === selectedConvId;

                return (
                  <button
                    key={conv.conversationId}
                    type="button"
                    onClick={() => setSelectedConvId(conv.conversationId)}
                    className={`w-full text-left px-3.5 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-50/90 border-l-4 border-l-emerald-700'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <Avatar name={otherName} image={otherImage} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {otherName}
                        </span>
                        <span className="font-mono-nums text-[11px] text-slate-500 shrink-0">
                          {formatChatTime(conv.lastMessageAt || conv.createdAt)}
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold text-emerald-800 truncate">
                        {conv.jobTitle}
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p className="text-xs text-slate-600 truncate">
                          {conv.lastMessage || t(lang, 'chat.selectConversationHint')}
                        </p>
                        {unread > 0 && (
                          <span className="font-mono-nums text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-700 text-white leading-none shrink-0">
                            {unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* RIGHT PANEL: Selected Conversation Thread */}
        <section
          className={`md:col-span-7 lg:col-span-8 flex flex-col min-h-0 bg-[#F4F7F5] ${
            activeConversation ? 'flex' : 'hidden md:flex'
          }`}
        >
          {!activeConversation ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-white border border-slate-200 text-emerald-700 flex items-center justify-center shadow-sm">
                <MessageSquare className="w-7 h-7" />
              </div>
              <h2 className="text-base font-bold text-slate-900">
                {t(lang, 'chat.selectConversationTitle')}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 max-w-sm leading-relaxed">
                {t(lang, 'chat.selectConversationHint')}
              </p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="px-4 py-3 bg-white border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedConvId(null)}
                    aria-label={t(lang, 'chat.backToList')}
                    className="md:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <Avatar
                    name={
                      firebaseUser.uid === activeConversation.hirerId
                        ? activeConversation.workerName
                        : activeConversation.hirerName
                    }
                    image={
                      firebaseUser.uid === activeConversation.hirerId
                        ? activeConversation.workerImage
                        : activeConversation.hirerImage
                    }
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 truncate">
                      {firebaseUser.uid === activeConversation.hirerId
                        ? activeConversation.workerName
                        : activeConversation.hirerName}
                    </div>
                    <div className="text-xs text-slate-600 truncate">
                      {activeConversation.jobTitle} ·{' '}
                      <span className="font-semibold text-emerald-800">
                        {firebaseUser.uid === activeConversation.hirerId
                          ? t(lang, 'chat.roleWorker')
                          : t(lang, 'chat.roleHirer')}
                      </span>
                    </div>
                  </div>
                </div>

                {!isOnline && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-bold shrink-0">
                    <WifiOff className="w-3.5 h-3.5" />
                    <span>Offline</span>
                  </span>
                )}
              </div>

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messagesLoading ? (
                  <div className="h-full flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-700" />
                    <span>{t(lang, 'chat.loadingChat')}</span>
                  </div>
                ) : messagesError ? (
                  <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-800">
                    {messagesError}
                  </div>
                ) : messages.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-center text-xs text-slate-500 px-6">
                    {t(lang, 'chat.selectConversationHint')}
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.senderId === firebaseUser.uid;
                    const timeLabel = formatChatTime(msg.createdAt) || t(lang, 'chat.sending');
                    return (
                      <div
                        key={msg.messageId}
                        className={`flex items-end gap-2 ${
                          isMine ? 'justify-end' : 'justify-start'
                        }`}
                      >
                        {!isMine && (
                          <Avatar
                            name={msg.senderName}
                            image={msg.senderImage}
                            size="sm"
                          />
                        )}

                        <div
                          className={`max-w-[78%] sm:max-w-[68%] rounded-2xl px-3.5 py-2.5 shadow-xs space-y-1 ${
                            isMine
                              ? 'bg-emerald-700 text-white rounded-br-sm'
                              : 'bg-white text-slate-900 border border-slate-200 rounded-bl-sm'
                          }`}
                        >
                          {!isMine && (
                            <div className="text-[11px] font-bold text-emerald-800">
                              {msg.senderName}
                            </div>
                          )}
                          <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">
                            {msg.text}
                          </p>
                          <div
                            className={`flex items-center justify-end gap-1 text-[10px] font-mono-nums ${
                              isMine ? 'text-emerald-100' : 'text-slate-400'
                            }`}
                          >
                            <span>{timeLabel}</span>
                            {isMine && (
                              <span
                                title={
                                  msg.hasPendingWrites
                                    ? t(lang, 'chat.sentLabel')
                                    : msg.isRead
                                      ? t(lang, 'chat.readLabel')
                                      : t(lang, 'chat.deliveredLabel')
                                }
                                aria-label={
                                  msg.hasPendingWrites
                                    ? t(lang, 'chat.sentLabel')
                                    : msg.isRead
                                      ? t(lang, 'chat.readLabel')
                                      : t(lang, 'chat.deliveredLabel')
                                }
                                className="inline-flex items-center"
                              >
                                {msg.hasPendingWrites ? (
                                  <Clock className="w-3 h-3 text-emerald-200" />
                                ) : msg.isRead ? (
                                  <CheckCheck className="w-3.5 h-3.5 text-sky-300" />
                                ) : (
                                  <CheckCheck className="w-3.5 h-3.5 text-emerald-200/80" />
                                )}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Send Error / Offline Notice */}
              {sendError && (
                <div className="px-4 py-2 bg-red-50 border-t border-red-200 text-xs font-semibold text-red-800">
                  {sendError}
                </div>
              )}

              {/* Message Composer */}
              <form
                onSubmit={handleSendMessage}
                className="p-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
              >
                <input
                  type="text"
                  maxLength={2000}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  disabled={!isOnline}
                  placeholder={
                    isOnline
                      ? t(lang, 'chat.typeMessagePlaceholder')
                      : t(lang, 'chat.offlineHint')
                  }
                  className="flex-1 min-h-[44px] px-4 rounded-xl border border-slate-300 bg-slate-50 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
                <button
                  type="submit"
                  disabled={!isOnline || !draft.trim() || sending}
                  className="min-h-[44px] px-4 rounded-xl bg-emerald-700 text-white text-sm font-bold hover:bg-emerald-800 disabled:opacity-50 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  {sending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span className="hidden sm:inline">{t(lang, 'chat.sendBtn')}</span>
                </button>
              </form>
            </>
          )}
        </section>
      </div>

      {/* Start Verified Conversation / Link Partner Modal */}
      {showNewChatModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-lg max-h-[85vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {t(lang, 'chat.startChatModalTitle')}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {intentToResolve
                    ? `${t(lang, 'chat.profileChatHint')} (${intentToResolve.jobTitle})`
                    : t(lang, 'chat.verifiedPartnerHint')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowNewChatModal(false);
                  setIntentToResolve(null);
                  setModalError(null);
                }}
                aria-label={t(lang, 'close')}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-800 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                <span className="break-words">{modalError}</span>
              </div>
            )}

            {partnerCandidates.length === 0 ? (
              <div className="rounded-xl bg-sky-50 border border-sky-200 p-4 space-y-2 text-xs text-sky-950">
                <p className="font-semibold">{t(lang, 'chat.noPartnersYet')}</p>
                <p>{t(lang, 'chat.twoSessionTipBody')}</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {partnerCandidates.map((partner) => {
                  const partnerJob = firestoreJobs.find(
                    (j) =>
                      j.hirerUid ===
                      (chatProfile.role === 'worker' ? partner.uid : chatProfile.uid)
                  );
                  const jobId =
                    intentToResolve?.jobId ||
                    partnerJob?.jobId ||
                    'direct_profile';
                  const jobTitle =
                    intentToResolve?.jobTitle ||
                    (partnerJob
                      ? `${t(lang, `skills.${partnerJob.skillKey}`)} · ${partnerJob.district}`
                      : `${t(lang, 'navMessages')} · ${partner.location}`);

                  return (
                    <div
                      key={partner.uid}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={partner.name} image={partner.profileImage} />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 truncate">
                            {partner.name}
                          </div>
                          <div className="text-xs text-slate-600 truncate">
                            {partner.role === 'hirer'
                              ? t(lang, 'chat.roleHirer')
                              : t(lang, 'chat.roleWorker')}{' '}
                            · {partner.location}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={creatingConv}
                        onClick={() =>
                          void startConversationWithPartner(partner, jobId, jobTitle)
                        }
                        className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 disabled:opacity-50 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        {creatingConv && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>{t(lang, 'chat.linkAndStartChat')}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
