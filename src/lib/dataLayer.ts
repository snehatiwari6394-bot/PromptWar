import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  QueryConstraint,
} from 'firebase/firestore';
import { apiFetch, db, handleFirestoreError, OperationType } from './firebase';
import {
  DemoFilter,
  getDemoDoc,
  getDemoDocs,
  isDemoSessionActive,
  setDemoDoc,
  subscribeDemoCollection,
  updateDemoDoc,
} from './demoStore';
import { makeId } from './audit';

function toFirestoreConstraints(filters: DemoFilter[]): QueryConstraint[] {
  return filters.map((f) => where(f.field, f.op, f.value));
}

export function resolveDemoFlag(explicitDemo?: boolean): boolean {
  return explicitDemo !== undefined ? explicitDemo : isDemoSessionActive();
}

export function subscribeCol<T = Record<string, unknown>>(
  isDemo: boolean,
  collectionName: string,
  filters: DemoFilter[],
  onData: (items: T[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  if (isDemo) {
    return subscribeDemoCollection<T>(collectionName, filters, onData);
  }
  const q =
    filters.length > 0
      ? query(collection(db, collectionName), ...toFirestoreConstraints(filters))
      : collection(db, collectionName);

  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as T));
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.LIST, collectionName);
    },
  );
}

export async function readDoc<T = Record<string, unknown>>(
  isDemo: boolean,
  collectionName: string,
  docId: string,
): Promise<T | null> {
  if (isDemo) {
    return getDemoDoc<T>(collectionName, docId);
  }
  const snap = await getDoc(doc(db, collectionName, docId));
  return snap.exists() ? (snap.data() as T) : null;
}

export async function readCol<T = Record<string, unknown>>(
  isDemo: boolean,
  collectionName: string,
  filters: DemoFilter[] = [],
): Promise<T[]> {
  if (isDemo) {
    return getDemoDocs<T>(collectionName, filters);
  }
  const q =
    filters.length > 0
      ? query(collection(db, collectionName), ...toFirestoreConstraints(filters))
      : collection(db, collectionName);
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as T);
}

export async function writeRecord(
  isDemo: boolean,
  collectionName: string,
  docId: string,
  data: Record<string, unknown>,
): Promise<void> {
  if (isDemo) {
    setDemoDoc(collectionName, docId, data);
    return;
  }
  await setDoc(doc(db, collectionName, docId), data);
}

export async function patchRecord(
  isDemo: boolean,
  collectionName: string,
  docId: string,
  patch: Record<string, unknown>,
): Promise<void> {
  if (isDemo) {
    updateDemoDoc(collectionName, docId, patch);
    return;
  }
  await updateDoc(doc(db, collectionName, docId), patch);
}

async function computeFileSha256(file: File): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const buffer = await file.arrayBuffer();
    const digest = await window.crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `sha256_${Date.now().toString(16)}`;
}

export async function uploadOfferDocumentDual(
  isDemo: boolean,
  params: {
    file: File;
    offerId: string;
    candidateId: string;
    candidateEmail: string;
    companyOwnerUid: string;
  },
): Promise<{
  docId: string;
  sha256: string;
  fileName: string;
  sizeBytes: number;
}> {
  if (isDemo) {
    const sha256 = await computeFileSha256(params.file);
    return {
      docId: makeId('DOC_DEMO'),
      sha256,
      fileName: params.file.name,
      sizeBytes: params.file.size,
    };
  }

  const formData = new FormData();
  formData.append('file', params.file);
  formData.append('offerId', params.offerId);
  formData.append('candidateId', params.candidateId);
  formData.append('candidateEmail', params.candidateEmail.toLowerCase());
  formData.append('companyOwnerUid', params.companyOwnerUid);

  const uploadRes = await apiFetch('/api/documents/upload', {
    method: 'POST',
    body: formData,
  });
  const uploadJson = await uploadRes.json();
  if (!uploadRes.ok) {
    throw new Error(uploadJson.error || 'Document upload failed.');
  }
  return {
    docId: uploadJson.docId,
    sha256: uploadJson.sha256,
    fileName: uploadJson.fileName,
    sizeBytes: uploadJson.sizeBytes,
  };
}

export async function uploadEvidenceDual(
  isDemo: boolean,
  file: File,
): Promise<{ evidenceId: string; fileName: string }> {
  if (isDemo) {
    return {
      evidenceId: makeId('EV_DEMO'),
      fileName: file.name,
    };
  }
  const formData = new FormData();
  formData.append('file', file);
  const res = await apiFetch('/api/evidence/upload', {
    method: 'POST',
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to upload evidence file.');
  }
  return {
    evidenceId: data.evidenceId,
    fileName: data.fileName,
  };
}
