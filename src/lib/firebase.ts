import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { EcoWork } from '../types/index.ts';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);
export const signInWithAdminEmail = (email: string, password: string) =>
  signInWithEmailAndPassword(auth, email, password);
export const sendAdminEmailVerification = () =>
  auth.currentUser ? sendEmailVerification(auth.currentUser) : Promise.resolve();
export const logOutFirebase = () => signOut(auth);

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
  path: string | null,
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
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}

const VALID_IMAGE_URL_RE =
  /^(\/uploads\/[a-zA-Z0-9._-]+|\/assets\/[a-zA-Z0-9._-]+|\/src\/assets\/images\/[a-zA-Z0-9._-]+|https:\/\/[^\s]+)$/;
const WORK_DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

function sanitizeImageUrls(urls: string[]): string[] {
  return urls
    .map((u) => u.trim())
    .filter((u) => u.length >= 5 && u.length <= 500 && VALID_IMAGE_URL_RE.test(u))
    .slice(0, 6);
}

/**
 * Mirrors an approved/moderated work record to Firebase Firestore (`ecoWorks/{workId}`)
 * when a verified Firebase Google admin is signed in. Enforces all schema boundaries
 * defined in firebase-blueprint.json before writing.
 */
export async function syncEcoWorkToFirestore(work: EcoWork): Promise<boolean> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) {
    return false;
  }

  const imageUrls = sanitizeImageUrls(work.images.map((img) => img.imageUrl));
  if (imageUrls.length < 1 || !WORK_DATE_RE.test(work.workDate)) {
    return false;
  }

  const docId = `work-${work.id}`;
  const path = `ecoWorks/${docId}`;
  const docRef = doc(db, 'ecoWorks', docId);

  const basePayload = {
    schoolName: work.schoolName.trim().slice(0, 160),
    schoolNumber: work.schoolNumber.trim().slice(0, 30),
    typeId: Math.max(1, Math.trunc(work.typeId)),
    typeName: work.typeName.trim().slice(0, 120),
    typeIcon: work.typeIcon.trim().slice(0, 40) || 'leaf',
    typePoints: Math.min(500, Math.max(1, Math.trunc(work.typePoints))),
    title: work.title.trim().slice(0, 160),
    description: work.description.trim().slice(0, 2000),
    workDate: work.workDate,
    quantity: Math.min(100000, Math.max(0, Math.trunc(work.quantity || 0))),
    status: work.status,
    imageUrls,
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      await updateDoc(docRef, basePayload);
    } else {
      await setDoc(docRef, {
        workId: Math.max(1, Math.trunc(work.id)),
        schoolId: Math.max(1, Math.trunc(work.schoolId)),
        ...basePayload,
        publishedByUid: currentUser.uid,
        createdAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeEcoWorkFromFirestore(workId: number): Promise<boolean> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) {
    return false;
  }

  const docId = `work-${workId}`;
  const path = `ecoWorks/${docId}`;
  try {
    await deleteDoc(doc(db, 'ecoWorks', docId));
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Subscribes to approved eco-works in Firestore with a strict status filter and
 * bounded limit (matching Pillar 8 security rules & quota efficiency).
 */
export function subscribeApprovedEcoWorks(
  onWorks: (works: EcoWork[]) => void,
): Unsubscribe {
  const path = 'ecoWorks';
  const q = query(
    collection(db, path),
    where('status', '==', 'approved'),
    limit(24),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: EcoWork[] = snapshot.docs.map((d) => {
        const data = d.data();
        const urls: string[] = Array.isArray(data['imageUrls'])
          ? data['imageUrls'].filter((u: unknown): u is string => typeof u === 'string').slice(0, 6)
          : [];
        return {
          id: Number(data['workId']) || 0,
          schoolId: Number(data['schoolId']) || 0,
          schoolName: String(data['schoolName'] || ''),
          schoolNumber: String(data['schoolNumber'] || ''),
          schoolLogoUrl: null,
          typeId: Number(data['typeId']) || 0,
          typeName: String(data['typeName'] || ''),
          typeIcon: String(data['typeIcon'] || 'leaf'),
          typePoints: Number(data['typePoints']) || 0,
          typeMetricKind: 'general',
          title: String(data['title'] || ''),
          description: String(data['description'] || ''),
          workDate: String(data['workDate'] || ''),
          quantity: Number(data['quantity']) || 0,
          status: 'approved',
          rejectReason: null,
          createdAt: new Date().toISOString(),
          images: urls.map((imageUrl, idx) => ({ id: idx + 1, imageUrl })),
        };
      });
      onWorks(items.filter((item) => item.id > 0));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}
