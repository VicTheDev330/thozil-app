import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { User as FirebaseUser, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, getFirestoreUpgradeUrl, googleProvider, isQuotaExceededError } from '../firebase';
import { chatService } from '../services/chatService';
import {
  ChatConversation,
  ChatUserRole,
  DirectoryProfile,
  FirebaseChatProfile,
  FirestoreApplicationItem,
  FirestoreJobItem,
} from '../types';

interface FirebaseContextValue {
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  chatProfile: FirebaseChatProfile | null;
  profileLoading: boolean;
  directoryProfiles: DirectoryProfile[];
  firestoreJobs: FirestoreJobItem[];
  firestoreApplications: FirestoreApplicationItem[];
  conversations: ChatConversation[];
  totalUnreadMessages: number;
  authError: string | null;
  firestoreError: string | null;
  quotaExceeded: boolean;
  firestoreUpgradeUrl: string;
  signInWithGoogle: () => Promise<void>;
  signOutFirebase: () => Promise<void>;
  saveChatProfile: (input: {
    name: string;
    role: ChatUserRole;
    profileImage: string;
    phone: string;
    location: string;
    skills?: string;
  }) => Promise<void>;
  clearAuthError: () => void;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [chatProfile, setChatProfile] = useState<FirebaseChatProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [directoryProfiles, setDirectoryProfiles] = useState<DirectoryProfile[]>([]);
  const [firestoreJobs, setFirestoreJobs] = useState<FirestoreJobItem[]>([]);
  const [firestoreApplications, setFirestoreApplications] = useState<FirestoreApplicationItem[]>([]);
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const handleSubError = (err: Error) => {
    if (isQuotaExceededError(err)) {
      setQuotaExceeded(true);
    }
    setFirestoreError(err.message);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setChatProfile(null);
        setProfileLoading(false);
        setDirectoryProfiles([]);
        setFirestoreJobs([]);
        setFirestoreApplications([]);
        setConversations([]);
        setFirestoreError(null);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser) return;

    setProfileLoading(true);
    setFirestoreError(null);

    const unsubProfile = chatService.subscribeUserProfile(
      firebaseUser.uid,
      (profile) => {
        setChatProfile(profile);
        setProfileLoading(false);
      },
      (err) => {
        setProfileLoading(false);
        handleSubError(err);
      }
    );

    const unsubDir = chatService.subscribeDirectoryProfiles(
      setDirectoryProfiles,
      handleSubError
    );

    const unsubJobs = chatService.subscribeFirestoreJobs(setFirestoreJobs, handleSubError);

    const unsubApps = chatService.subscribeFirestoreApplications(
      firebaseUser.uid,
      setFirestoreApplications,
      handleSubError
    );

    const unsubConvs = chatService.subscribeConversations(
      firebaseUser.uid,
      setConversations,
      handleSubError
    );

    return () => {
      unsubProfile();
      unsubDir();
      unsubJobs();
      unsubApps();
      unsubConvs();
    };
  }, [authReady, firebaseUser]);

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Google sign-in popup was closed before completing.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Popup blocked by browser. Please allow popups for this site and try again.');
      } else {
        setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed');
      }
    }
  };

  const signOutFirebase = async () => {
    setAuthError(null);
    await signOut(auth);
  };

  const saveChatProfile = async (input: {
    name: string;
    role: ChatUserRole;
    profileImage: string;
    phone: string;
    location: string;
    skills?: string;
  }) => {
    if (!firebaseUser) throw new Error('Firebase authentication is required');
    try {
      await chatService.saveUserAndDirectoryProfile(
        firebaseUser.uid,
        input,
        Boolean(chatProfile)
      );
    } catch (err) {
      if (isQuotaExceededError(err)) setQuotaExceeded(true);
      throw err;
    }
  };

  const totalUnreadMessages = useMemo(() => {
    if (!firebaseUser) return 0;
    return conversations.reduce((sum, conv) => {
      const unread =
        conv.hirerId === firebaseUser.uid ? conv.unreadByHirer : conv.unreadByWorker;
      return sum + (unread || 0);
    }, 0);
  }, [conversations, firebaseUser]);

  const value: FirebaseContextValue = {
    firebaseUser,
    authReady,
    chatProfile,
    profileLoading,
    directoryProfiles,
    firestoreJobs,
    firestoreApplications,
    conversations,
    totalUnreadMessages,
    authError,
    firestoreError,
    quotaExceeded,
    firestoreUpgradeUrl: getFirestoreUpgradeUrl(),
    signInWithGoogle,
    signOutFirebase,
    saveChatProfile,
    clearAuthError: () => setAuthError(null),
  };

  return <FirebaseContext.Provider value={value}>{children}</FirebaseContext.Provider>;
};

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) throw new Error('useFirebase must be used inside FirebaseProvider');
  return ctx;
}
