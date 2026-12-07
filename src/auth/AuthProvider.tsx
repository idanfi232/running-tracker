import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { auth, firebaseConfigured } from '../firebase';

interface AuthCtx {
  configured: boolean;
  /** False until Firebase has told us whether someone is already signed in. */
  ready: boolean;
  user: User | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  google: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(!firebaseConfigured);

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setReady(true);
    });
  }, []);

  const need = () => {
    if (!auth) throw new Error('not-configured');
    return auth;
  };

  const signIn = useCallback(async (email: string, pw: string) => void (await signInWithEmailAndPassword(need(), email, pw)), []);
  const signUp = useCallback(async (email: string, pw: string) => void (await createUserWithEmailAndPassword(need(), email, pw)), []);
  const google = useCallback(async () => {
    const p = new GoogleAuthProvider();
    p.setCustomParameters({ prompt: 'select_account' });
    await signInWithPopup(need(), p);
  }, []);
  const resetPassword = useCallback((email: string) => sendPasswordResetEmail(need(), email), []);
  const signOut = useCallback(() => fbSignOut(need()), []);
  const deleteAccount = useCallback(async () => {
    const u = need().currentUser;
    if (u) await deleteUser(u);
  }, []);

  const value = useMemo(
    () => ({ configured: firebaseConfigured, ready, user, signIn, signUp, google, resetPassword, signOut, deleteAccount }),
    [ready, user, signIn, signUp, google, resetPassword, signOut, deleteAccount],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth must be used inside AuthProvider');
  return c;
}

/** Maps Firebase error codes to translation keys. */
export function authErrorKey(err: unknown):
  | 'auth.err.invalid'
  | 'auth.err.exists'
  | 'auth.err.weak'
  | 'auth.err.email'
  | 'auth.err.network'
  | 'auth.err.popup'
  | 'auth.err.many'
  | 'auth.err.recent'
  | 'auth.err.generic' {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-login-credentials':
      return 'auth.err.invalid';
    case 'auth/email-already-in-use':
      return 'auth.err.exists';
    case 'auth/weak-password':
      return 'auth.err.weak';
    case 'auth/invalid-email':
    case 'auth/missing-email':
      return 'auth.err.email';
    case 'auth/network-request-failed':
      return 'auth.err.network';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'auth.err.popup';
    case 'auth/too-many-requests':
      return 'auth.err.many';
    case 'auth/requires-recent-login':
      return 'auth.err.recent';
    default:
      return 'auth.err.generic';
  }
}
