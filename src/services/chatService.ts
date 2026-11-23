import {
  Timestamp,
  collection,
  doc,
  getDoc,
  increment,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import {
  ChatConversation,
  ChatMessageItem,
  ChatUserRole,
  DirectoryProfile,
  DistrictName,
  FirebaseChatProfile,
  FirestoreApplicationItem,
  FirestoreJobItem,
  SkillKey,
} from '../types';

export function sanitizeIdSegment(raw: string, maxLen = 48): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_');
  const sliced = cleaned.slice(0, maxLen).replace(/^_+|_+$/g, '');
  return sliced || 'general';
}

export function buildConversationId(jobId: string, hirerId: string, workerId: string): string {
  const safeJob = sanitizeIdSegment(jobId, 40);
  const safeHirer = sanitizeIdSegment(hirerId, 40);
  const safeWorker = sanitizeIdSegment(workerId, 40);
  return `conv_${safeJob}_${safeHirer}_${safeWorker}`;
}

export function timestampToMillis(ts: unknown): number {
  if (!ts) return 0;
  if (ts instanceof Timestamp) return ts.toMillis();
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    const fn = (ts as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn.call(ts);
  }
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export function formatChatTime(ts: unknown): string {
  const ms = timestampToMillis(ts);
  if (!ms) return '';
  const date = new Date(ms);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (sameDay) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { day: 'numeric', month: 'short' });
}

export const chatService = {
  async saveUserAndDirectoryProfile(
    uid: string,
    input: {
      name: string;
      role: ChatUserRole;
      profileImage: string;
      phone: string;
      location: string;
      skills?: string;
    },
    isExistingProfile: boolean
  ): Promise<void> {
    const userPath = `users/${uid}`;
    const dirPath = `directory_profiles/${uid}`;
    const cleanName = input.name.trim().slice(0, 80) || 'Thozhil User';
    const cleanImage = (input.profileImage || '').trim().slice(0, 500);
    const cleanPhone = (input.phone || '').trim().slice(0, 20);
    const cleanLocation = (input.location || 'Palakkad').trim().slice(0, 80) || 'Palakkad';
    const cleanSkills = (input.skills || '').trim().slice(0, 120);

    try {
      const batch = writeBatch(db);
      const userRef = doc(db, 'users', uid);
      const dirRef = doc(db, 'directory_profiles', uid);

      if (isExistingProfile) {
        batch.update(userRef, {
          name: cleanName,
          role: input.role,
          profileImage: cleanImage,
          phone: cleanPhone,
          location: cleanLocation,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(userRef, {
          uid,
          name: cleanName,
          role: input.role,
          profileImage: cleanImage,
          phone: cleanPhone,
          location: cleanLocation,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(
        dirRef,
        {
          uid,
          name: cleanName,
          role: input.role,
          profileImage: cleanImage,
          location: cleanLocation,
          skills: cleanSkills,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${userPath} & ${dirPath}`);
    }
  },

  subscribeUserProfile(
    uid: string,
    onUpdate: (profile: FirebaseChatProfile | null) => void,
    onError: (error: Error) => void
  ): () => void {
    const path = `users/${uid}`;
    return onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (!snap.exists()) {
          onUpdate(null);
          return;
        }
        onUpdate(snap.data() as FirebaseChatProfile);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  subscribeDirectoryProfiles(
    onUpdate: (profiles: DirectoryProfile[]) => void,
    onError: (error: Error) => void
  ): () => void {
    const path = 'directory_profiles';
    const q = query(
      collection(db, 'directory_profiles'),
      where('role', 'in', ['hirer', 'worker'])
    );
    return onSnapshot(
      q,
      (snap) => {
        const items = snap.docs
          .map((d) => d.data() as DirectoryProfile)
          .sort((a, b) => a.name.localeCompare(b.name));
        onUpdate(items);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  subscribeFirestoreJobs(
    onUpdate: (jobs: FirestoreJobItem[]) => void,
    onError: (error: Error) => void
  ): () => void {
    const path = 'jobs';
    const q = query(
      collection(db, 'jobs'),
      where('status', 'in', ['open', 'accepted', 'completed'])
    );
    return onSnapshot(
      q,
      (snap) => {
        const items = snap.docs
          .map((d) => d.data() as FirestoreJobItem)
          .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
        onUpdate(items);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  async publishFirestoreJob(
    hirerProfile: FirebaseChatProfile,
    payload: {
      jobId: string;
      skillKey: SkillKey;
      district: DistrictName;
      siteArea?: string;
      dailyWage: number;
      workDate?: string;
    }
  ): Promise<FirestoreJobItem> {
    const safeJobId = sanitizeIdSegment(payload.jobId, 48);
    const path = `jobs/${safeJobId}`;
    const wage = Math.min(50000, Math.max(200, Math.round(payload.dailyWage)));
    const docData = {
      jobId: safeJobId,
      hirerUid: hirerProfile.uid,
      hirerName: hirerProfile.name.trim().slice(0, 80),
      hirerImage: (hirerProfile.profileImage || '').slice(0, 500),
      skillKey: payload.skillKey,
      district: payload.district,
      siteArea: (payload.siteArea || '').trim().slice(0, 120),
      dailyWage: wage,
      workDate: (payload.workDate || '').slice(0, 20),
      status: 'open' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'jobs', safeJobId), docData);
      return docData;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  subscribeFirestoreApplications(
    uid: string,
    onUpdate: (apps: FirestoreApplicationItem[]) => void,
    onError: (error: Error) => void
  ): () => void {
    const path = 'applications';
    const q = query(
      collection(db, 'applications'),
      where('participants', 'array-contains', uid)
    );
    return onSnapshot(
      q,
      (snap) => {
        const items = snap.docs
          .map((d) => d.data() as FirestoreApplicationItem)
          .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
        onUpdate(items);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  async applyToFirestoreJob(
    workerProfile: FirebaseChatProfile,
    job: FirestoreJobItem
  ): Promise<FirestoreApplicationItem> {
    if (workerProfile.uid === job.hirerUid) {
      throw new Error('You cannot apply to your own job');
    }
    const safeJobId = sanitizeIdSegment(job.jobId, 44);
    const appId = `app_${safeJobId}_${workerProfile.uid}`;
    const path = `applications/${appId}`;
    const ref = doc(db, 'applications', appId);

    try {
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        return existingSnap.data() as FirestoreApplicationItem;
      }

      const payload: FirestoreApplicationItem = {
        applicationId: appId,
        jobId: safeJobId,
        hirerUid: job.hirerUid,
        workerUid: workerProfile.uid,
        participants: [job.hirerUid, workerProfile.uid],
        workerName: workerProfile.name.trim().slice(0, 80),
        workerImage: (workerProfile.profileImage || '').slice(0, 500),
        workerLocation: (workerProfile.location || '').slice(0, 80),
        skillKey: job.skillKey,
        jobDistrict: job.district.slice(0, 60),
        dailyWage: Math.min(50000, Math.max(200, Math.round(job.dailyWage))),
        status: 'applied',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(ref, payload);
      return payload;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async updateFirestoreApplicationStatus(
    applicationId: string,
    status: 'accepted' | 'rejected' | 'completed'
  ): Promise<void> {
    const path = `applications/${applicationId}`;
    try {
      await updateDoc(doc(db, 'applications', applicationId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async getOrCreateConversation(params: {
    jobId: string;
    jobTitle: string;
    hirer: { uid: string; name: string; profileImage: string };
    worker: { uid: string; name: string; profileImage: string };
    existingConversations?: ChatConversation[];
  }): Promise<ChatConversation> {
    if (params.hirer.uid === params.worker.uid) {
      throw new Error('Cannot start a conversation with the same account');
    }

    const safeJobId = sanitizeIdSegment(params.jobId, 40);
    const convId = buildConversationId(safeJobId, params.hirer.uid, params.worker.uid);
    const existingFromList = params.existingConversations?.find(
      (c) => c.conversationId === convId
    );
    if (existingFromList) {
      return existingFromList;
    }

    const path = `conversations/${convId}`;
    const convRef = doc(db, 'conversations', convId);

    try {
      const existingSnap = await getDoc(convRef);
      if (existingSnap.exists()) {
        return existingSnap.data() as ChatConversation;
      }

      const newConv: ChatConversation = {
        conversationId: convId,
        participants: [params.hirer.uid, params.worker.uid],
        hirerId: params.hirer.uid,
        workerId: params.worker.uid,
        hirerName: params.hirer.name.trim().slice(0, 80) || 'Job Provider',
        hirerImage: (params.hirer.profileImage || '').slice(0, 500),
        workerName: params.worker.name.trim().slice(0, 80) || 'Worker',
        workerImage: (params.worker.profileImage || '').slice(0, 500),
        jobId: safeJobId,
        jobTitle: params.jobTitle.trim().slice(0, 120) || 'Job Discussion',
        lastMessage: '',
        lastSenderId: '',
        lastMessageAt: serverTimestamp(),
        unreadByHirer: 0,
        unreadByWorker: 0,
        createdAt: serverTimestamp(),
      };

      await setDoc(convRef, newConv);
      return newConv;
    } catch (error) {
      // Handle race condition if the other participant created it simultaneously
      try {
        const retrySnap = await getDoc(convRef);
        if (retrySnap.exists()) {
          return retrySnap.data() as ChatConversation;
        }
      } catch {
        // Fall through to structured error handler
      }
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  subscribeConversations(
    uid: string,
    onUpdate: (conversations: ChatConversation[]) => void,
    onError: (error: Error) => void
  ): () => void {
    const path = 'conversations';
    const q = query(
      collection(db, 'conversations'),
      where('participants', 'array-contains', uid)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as ChatConversation)
          .sort(
            (a, b) =>
              timestampToMillis(b.lastMessageAt || b.createdAt) -
              timestampToMillis(a.lastMessageAt || a.createdAt)
          );
        onUpdate(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  subscribeMessages(
    conversationId: string,
    currentUid: string,
    onUpdate: (messages: ChatMessageItem[]) => void,
    onError: (error: Error) => void
  ): () => void {
    const path = `conversations/${conversationId}/messages`;
    const q = query(
      collection(db, 'conversations', conversationId, 'messages'),
      where('participants', 'array-contains', currentUid)
    );
    return onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snap) => {
        const list = snap.docs
          .map((d) => {
            const data = d.data() as ChatMessageItem;
            return {
              ...data,
              hasPendingWrites: d.metadata.hasPendingWrites,
            };
          })
          .sort((a, b) => {
            const ma = timestampToMillis(a.createdAt) || Date.now();
            const mb = timestampToMillis(b.createdAt) || Date.now();
            if (ma !== mb) return ma - mb;
            return a.messageId.localeCompare(b.messageId);
          });
        onUpdate(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  async sendMessage(params: {
    conversation: ChatConversation;
    senderProfile: FirebaseChatProfile;
    text: string;
  }): Promise<void> {
    const cleanText = params.text.trim().slice(0, 2000);
    if (!cleanText) return;

    const { conversation, senderProfile } = params;
    const isSenderHirer = senderProfile.uid === conversation.hirerId;
    const receiverId = isSenderHirer ? conversation.workerId : conversation.hirerId;
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const convPath = `conversations/${conversation.conversationId}`;
    const msgPath = `${convPath}/messages/${messageId}`;

    try {
      const batch = writeBatch(db);
      const convRef = doc(db, 'conversations', conversation.conversationId);
      const msgRef = doc(db, 'conversations', conversation.conversationId, 'messages', messageId);

      batch.set(msgRef, {
        messageId,
        conversationId: conversation.conversationId,
        senderId: senderProfile.uid,
        receiverId,
        participants: conversation.participants,
        senderName: senderProfile.name.trim().slice(0, 80) || 'User',
        senderImage: (senderProfile.profileImage || '').slice(0, 500),
        text: cleanText,
        createdAt: serverTimestamp(),
        readAt: null,
        isRead: false,
      });

      batch.update(convRef, {
        lastMessage: cleanText.slice(0, 1000),
        lastMessageAt: serverTimestamp(),
        lastSenderId: senderProfile.uid,
        ...(isSenderHirer
          ? { unreadByWorker: increment(1) }
          : { unreadByHirer: increment(1) }),
      });

      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, msgPath);
    }
  },

  async markConversationMessagesRead(params: {
    conversation: ChatConversation;
    currentUid: string;
    messages: ChatMessageItem[];
  }): Promise<void> {
    const { conversation, currentUid, messages } = params;
    const isHirer = currentUid === conversation.hirerId;
    const currentUnread = isHirer ? conversation.unreadByHirer : conversation.unreadByWorker;
    const unreadMsgs = messages
      .filter((m) => m.receiverId === currentUid && !m.isRead && !m.hasPendingWrites)
      .slice(0, 400);

    if (unreadMsgs.length === 0 && currentUnread === 0) return;

    const convPath = `conversations/${conversation.conversationId}`;
    try {
      const batch = writeBatch(db);
      const convRef = doc(db, 'conversations', conversation.conversationId);

      for (const m of unreadMsgs) {
        const msgRef = doc(db, 'conversations', conversation.conversationId, 'messages', m.messageId);
        batch.update(msgRef, {
          isRead: true,
          readAt: serverTimestamp(),
        });
      }

      if (currentUnread > 0) {
        batch.update(convRef, isHirer ? { unreadByHirer: 0 } : { unreadByWorker: 0 });
      }

      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, convPath);
    }
  },
};
