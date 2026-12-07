import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';

export type StaffRole = 'FPO Admin' | 'Field Officer' | 'Agronomist' | 'Accountant';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  photoURL: string;
  role: StaffRole;
}

interface AuthContextValue {
  user: AuthUser | null;
  authReady: boolean;
  signingIn: boolean;
  authError: string;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  clearAuthError: () => void;
}

const BOOTSTRAP_ADMIN_EMAIL = 'jassalsupreet01@gmail.com';
const ALLOWED_ROLES: StaffRole[] = ['FPO Admin', 'Field Officer', 'Agronomist', 'Accountant'];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function sanitizeDisplayName(raw: string | null | undefined, fallbackEmail: string): string {
  const trimmed = (raw || '').trim();
  if (trimmed.length >= 1) return trimmed.slice(0, 100);
  const localPart = fallbackEmail.split('@')[0] || 'FPO Staff';
  return localPart.slice(0, 100);
}

function sanitizePhotoUrl(raw: string | null | undefined): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed.slice(0, 500);
    }
  } catch {
    return '';
  }
  return '';
}

async function syncUserProfile(fbUser: FirebaseUser): Promise<AuthUser> {
  const uid = fbUser.uid;
  const email = (fbUser.email || '').trim().slice(0, 150);
  const displayName = sanitizeDisplayName(fbUser.displayName, email);
  const photoURL = sanitizePhotoUrl(fbUser.photoURL);
  const defaultRole: StaffRole =
    email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL ? 'FPO Admin' : 'Field Officer';

  // Sync verified profile to Firestore with blueprint-constrained payload
  if (fbUser.emailVerified && EMAIL_PATTERN.test(email)) {
    const userPath = `users/${uid}`;
    const userRef = doc(db, 'users', uid);
    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const existingData = snap.data();
        const storedRole = ALLOWED_ROLES.includes(existingData.role as StaffRole)
          ? (existingData.role as StaffRole)
          : defaultRole;

        // Only update if profile fields changed (avoids unnecessary writes)
        if (existingData.displayName !== displayName || existingData.photoURL !== photoURL) {
          try {
            await updateDoc(userRef, {
              displayName,
              photoURL,
              updatedAt: serverTimestamp(),
            });
          } catch (updateErr) {
            handleFirestoreError(updateErr, OperationType.UPDATE, userPath);
          }
        }

        return {
          id: uid,
          fullName: displayName,
          email,
          photoURL,
          role: storedRole,
        };
      } else {
        try {
          await setDoc(userRef, {
            uid,
            displayName,
            email,
            photoURL,
            role: defaultRole,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (createErr) {
          handleFirestoreError(createErr, OperationType.CREATE, userPath);
        }
      }
    } catch (readErr) {
      // Surface structured Firestore permission diagnostics without breaking initial login
      try {
        handleFirestoreError(readErr, OperationType.GET, userPath);
      } catch {
        // Fallback to verified Firebase Auth user info if Firestore rules are deploying
      }
    }
  }

  return {
    id: uid,
    fullName: displayName,
    email,
    photoURL,
    role: defaultRole,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;
      if (!fbUser) {
        setUser(null);
        setAuthReady(true);
        return;
      }

      const profile = await syncUserProfile(fbUser);
      if (active) {
        setUser(profile);
        setAuthReady(true);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Google sign-in window was closed before completing sign-in.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Popup was blocked by your browser. Please allow popups and try again.');
      } else if (code === 'auth/network-request-failed') {
        setAuthError('Network error during Google sign-in. Check your connection and retry.');
      } else {
        setAuthError('Could not complete Google sign-in. Please try again.');
      }
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthError('');
    await firebaseSignOut(auth);
    setUser(null);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(''), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        signingIn,
        authError,
        signInWithGoogle,
        signOut,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
