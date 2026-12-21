import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  documentId,
  getDoc,
  getDocFromServer,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  startAfter,
  where,
  writeBatch,
  type DocumentSnapshot,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const EXPERIMENTS_PAGE_SIZE = 10;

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
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function parseFirestoreErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    try {
      const parsed = JSON.parse(error.message) as Partial<FirestoreErrorInfo>;
      if (parsed && typeof parsed.error === 'string') {
        return parsed.error;
      }
    } catch {
      return error.message;
    }
    return error.message;
  }
  return 'Unexpected Firestore error.';
}

let connectionCheckPromise: Promise<boolean> | null = null;

export async function testConnection(): Promise<boolean> {
  if (connectionCheckPromise) return connectionCheckPromise;
  connectionCheckPromise = getDocFromServer(doc(db, 'test', 'connection'))
    .then(() => true)
    .catch((error) => {
      if (error instanceof Error && error.message.includes('the client is offline')) {
        console.warn('Firestore client is offline. Please verify Firebase configuration.');
      }
      connectionCheckPromise = null;
      return false;
    });
  return connectionCheckPromise;
}

export interface ExperimentRecord {
  id: string;
  userId: string;
  title: string;
  type: string;
  summary?: string;
  data: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExperimentsPageResult {
  items: ExperimentRecord[];
  lastCursor: QueryDocumentSnapshot | null;
  hasMore: boolean;
  usedFallbackOrder: boolean;
}

/**
 * Fetches a bounded, owner-scoped page of experiments using deterministic
 * composite-index ordering (userId ASC, createdAt DESC, __name__ DESC).
 * Falls back to a bounded owner-scoped query if the composite index is still building.
 */
export async function fetchExperimentsPage(
  uid: string,
  cursor: DocumentSnapshot | null = null,
  pageSize: number = EXPERIMENTS_PAGE_SIZE
): Promise<ExperimentsPageResult> {
  const path = 'experiments';
  try {
    const constraints = [
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      orderBy(documentId(), 'desc'),
      ...(cursor ? [startAfter(cursor)] : []),
      limit(pageSize + 1),
    ];
    const snapshot = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snapshot.docs.length > pageSize;
    const pageDocs = hasMore ? snapshot.docs.slice(0, pageSize) : snapshot.docs;
    const items = pageDocs.map(
      (docSnap) => ({ id: docSnap.id, ...docSnap.data() }) as ExperimentRecord
    );
    return {
      items,
      lastCursor: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
      hasMore,
      usedFallbackOrder: false,
    };
  } catch (error) {
    const code = (error as { code?: unknown })?.code;
    const message = error instanceof Error ? error.message : String(error);
    if (code === 'failed-precondition' || message.includes('requires an index') || message.includes('failed-precondition')) {
      console.warn('Composite index missing or building for experiments; using bounded fallback query.');
      try {
        const fallbackSnapshot = await getDocs(
          query(collection(db, path), where('userId', '==', uid), limit(pageSize))
        );
        const items = fallbackSnapshot.docs.map(
          (docSnap) => ({ id: docSnap.id, ...docSnap.data() }) as ExperimentRecord
        );
        return {
          items,
          lastCursor: null,
          hasMore: false,
          usedFallbackOrder: true,
        };
      } catch (fallbackError) {
        handleFirestoreError(fallbackError, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchUserStatsCount(uid: string): Promise<number | null> {
  const path = `userStats/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'userStats', uid));
    if (!snap.exists()) return null;
    const count = snap.data()?.entryCount;
    return typeof count === 'number' && Number.isFinite(count) ? count : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function checkExperimentExists(docId: string): Promise<boolean> {
  const path = `experiments/${docId}`;
  try {
    const snap = await getDoc(doc(db, 'experiments', docId));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Atomically writes a new experiment document AND increments the owner's
 * compact userStats/{uid} counter in a single Firestore writeBatch.
 */
export async function createExperimentBatch(params: {
  uid: string;
  docId?: string;
  title: string;
  type: string;
  summary: string;
  data: string;
}): Promise<ExperimentRecord> {
  const expRef = params.docId
    ? doc(db, 'experiments', params.docId)
    : doc(collection(db, 'experiments'));
  const statsRef = doc(db, 'userStats', params.uid);
  const path = `experiments/${expRef.id}`;

  try {
    const batch = writeBatch(db);
    batch.set(expRef, {
      userId: params.uid,
      title: params.title,
      type: params.type,
      summary: params.summary,
      data: params.data,
      createdAt: serverTimestamp(),
    });
    batch.set(
      statsRef,
      {
        userId: params.uid,
        entryCount: increment(1),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    await batch.commit();

    return {
      id: expRef.id,
      userId: params.uid,
      title: params.title,
      type: params.type,
      summary: params.summary,
      data: params.data,
      createdAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Atomically deletes an experiment document and decrements userStats/{uid}
 * only if the counter document exists with a positive value.
 */
export async function deleteExperimentBatch(
  uid: string,
  experimentId: string,
  currentStatsCount: number | null
): Promise<void> {
  const expRef = doc(db, 'experiments', experimentId);
  const statsRef = doc(db, 'userStats', uid);
  const path = `experiments/${experimentId}`;

  try {
    const batch = writeBatch(db);
    batch.delete(expRef);
    if (typeof currentStatsCount === 'number' && currentStatsCount > 0) {
      batch.set(
        statsRef,
        {
          userId: uid,
          entryCount: increment(-1),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export { signInWithPopup, signOut };
