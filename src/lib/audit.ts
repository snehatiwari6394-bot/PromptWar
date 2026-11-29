import { doc, setDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
import { db, apiFetch, handleFirestoreError, OperationType } from './firebase';
import { isDemoSessionActive, setDemoDoc } from './demoStore';
import { UserRole } from '../types/offertrust';

let lastKnownHash = 'GENESIS_VERIHIRE_2026';

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  const ts = Date.now().toString(36).toUpperCase();
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

async function computeSha256Hex(input: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const bytes = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `fallback_${Date.now().toString(16)}`;
}

export async function writeAuditLog(params: {
  actorUid: string;
  actorRole: UserRole;
  actorEmail?: string;
  action: string;
  targetCollection: string;
  targetId: string;
  previousStatus?: string;
  newStatus?: string;
  reason?: string;
}): Promise<void> {
  const demoMode = isDemoSessionActive() || params.actorUid.startsWith('DEMO_');
  const logId = makeId('AUD');
  const ts = new Date().toISOString();
  let prevHash = lastKnownHash;
  let entryHash = '';

  if (!demoMode) {
    try {
      const res = await apiFetch('/api/audit/hash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prevHash,
          payload: { ...params, ts },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        prevHash = data.prevHash;
        entryHash = data.entryHash;
      }
    } catch {
      // Fallback to browser WebCrypto SHA-256 if offline
    }
  }

  if (!entryHash) {
    entryHash = await computeSha256Hex(
      JSON.stringify({ prevHash, ...params, ts }),
    );
  }
  lastKnownHash = entryHash;

  const docData: Record<string, unknown> = {
    logId,
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    action: params.action.slice(0, 120),
    targetCollection: params.targetCollection.slice(0, 64),
    targetId: params.targetId.slice(0, 128),
    prevHash,
    entryHash,
    createdAt: demoMode ? ts : serverTimestamp(),
  };
  if (params.actorEmail) docData.actorEmail = params.actorEmail.slice(0, 200);
  if (params.previousStatus) docData.previousStatus = params.previousStatus.slice(0, 64);
  if (params.newStatus) docData.newStatus = params.newStatus.slice(0, 64);
  if (params.reason) docData.reason = params.reason.slice(0, 600);

  if (demoMode) {
    setDemoDoc('auditLogs', logId, docData);
    return;
  }

  try {
    await setDoc(doc(db, 'auditLogs', logId), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `auditLogs/${logId}`);
  }
}

export async function sendNotification(params: {
  recipientUid: string;
  recipientRole: UserRole;
  title: string;
  message: string;
  type: string;
  relatedEntityType?: string;
  relatedEntityId?: string;
}): Promise<void> {
  if (!params.recipientUid) return;
  const demoMode = isDemoSessionActive() || params.recipientUid.startsWith('DEMO_');
  const notifId = makeId('NTF');
  const payload: Record<string, unknown> = {
    notifId,
    recipientUid: params.recipientUid,
    recipientRole: params.recipientRole,
    title: params.title.slice(0, 140),
    message: params.message.slice(0, 500),
    type: params.type.slice(0, 64),
    read: false,
    createdAt: demoMode ? new Date().toISOString() : serverTimestamp(),
  };
  if (params.relatedEntityType) payload.relatedEntityType = params.relatedEntityType.slice(0, 64);
  if (params.relatedEntityId) payload.relatedEntityId = params.relatedEntityId.slice(0, 128);

  if (demoMode) {
    setDemoDoc('notifications', notifId, payload);
    return;
  }

  try {
    await setDoc(doc(db, 'notifications', notifId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `notifications/${notifId}`);
  }
}

export async function recordVerificationHistory(params: {
  offerId: string;
  candidateId?: string;
  companyOwnerUid?: string;
  assignedHrUid?: string;
  reviewerUids?: string[];
  actorUid: string;
  actorRole: UserRole;
  actorName: string;
  action: string;
  previousStatus?: string;
  newStatus: string;
  reason?: string;
}): Promise<void> {
  const demoMode = isDemoSessionActive() || params.actorUid.startsWith('DEMO_');
  const recordId = makeId('VER');
  const payload: Record<string, unknown> = {
    recordId,
    offerId: params.offerId,
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    actorName: params.actorName.slice(0, 120),
    action: params.action.slice(0, 80),
    newStatus: params.newStatus.slice(0, 64),
    createdAt: demoMode ? new Date().toISOString() : serverTimestamp(),
  };
  if (params.candidateId) payload.candidateId = params.candidateId;
  if (params.companyOwnerUid) payload.companyOwnerUid = params.companyOwnerUid;
  if (params.assignedHrUid) payload.assignedHrUid = params.assignedHrUid;
  if (params.reviewerUids && params.reviewerUids.length > 0) {
    payload.reviewerUids = params.reviewerUids.slice(0, 10);
  }
  if (params.previousStatus) payload.previousStatus = params.previousStatus.slice(0, 64);
  if (params.reason) payload.reason = params.reason.slice(0, 600);

  if (demoMode) {
    setDemoDoc('verificationRecords', recordId, payload);
    return;
  }

  try {
    await setDoc(doc(db, 'verificationRecords', recordId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `verificationRecords/${recordId}`);
  }
}

export function formatCurrency(amount: number, currency = 'INR'): string {
  if (!Number.isFinite(amount)) return '—';
  if (currency === 'INR') {
    if (amount >= 100000) {
      return `₹${(amount / 100000).toFixed(2)} LPA`;
    }
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
  }
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
}

export function formatTimestamp(ts: unknown): string {
  if (!ts) return 'Just now';
  if (ts instanceof Timestamp) {
    return ts.toDate().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    const secs = Number((ts as { seconds: number }).seconds);
    return new Date(secs * 1000).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  }
  if (typeof ts === 'string') {
    const d = new Date(ts);
    return Number.isNaN(d.getTime()) ? ts : d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  }
  return 'Just now';
}
