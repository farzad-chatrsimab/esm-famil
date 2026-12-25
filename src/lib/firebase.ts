import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInAnonymously,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: { providerId?: string | null; email?: string | null }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const u = auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid,
      email: u?.email,
      emailVerified: u?.emailVerified,
      isAnonymous: u?.isAnonymous,
      tenantId: u?.tenantId,
      providerInfo:
        u?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function getStandaloneBrowserUrl(): string {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  if (url.hostname === '127.0.0.1') {
    url.hostname = 'localhost';
  }
  return url.toString();
}

export function isEmbeddedWebview(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export interface SignInResult {
  user: User | null;
  needsStandaloneTab: boolean;
  errorMessage: string | null;
}

export interface GuestSignInResult {
  user: User | null;
  providerDisabled: boolean;
}

const POPUP_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
  'auth/unauthorized-domain',
]);

export async function signInAsGuest(): Promise<GuestSignInResult> {
  if (auth.currentUser) {
    return { user: auth.currentUser, providerDisabled: false };
  }
  try {
    const credential = await signInAnonymously(auth);
    return { user: credential.user, providerDisabled: false };
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    const providerDisabled =
      code === 'auth/admin-restricted-operation' || code === 'auth/operation-not-allowed';
    return { user: null, providerDisabled };
  }
}

export async function signInWithGoogle(): Promise<SignInResult> {
  if (typeof window !== 'undefined') {
    const standaloneUrl = new URL(window.location.href);
    if (standaloneUrl.hostname === '127.0.0.1') {
      standaloneUrl.hostname = 'localhost';
      window.location.replace(standaloneUrl.toString());
      return { user: null, needsStandaloneTab: false, errorMessage: null };
    }
  }

  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const credential = await signInWithPopup(auth, provider);
    return {
      user: credential.user,
      needsStandaloneTab: false,
      errorMessage: null,
    };
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    const message =
      err instanceof Error ? err.message : 'Unable to complete Google Sign-In.';
    const needsStandaloneTab = POPUP_FALLBACK_CODES.has(code) || isEmbeddedWebview();
    return {
      user: null,
      needsStandaloneTab,
      errorMessage:
        code === 'auth/popup-closed-by-user'
          ? 'Sign-in popup was closed before completing.'
          : message,
    };
  }
}

export async function signOutUser(): Promise<void> {
  await firebaseSignOut(auth);
}
