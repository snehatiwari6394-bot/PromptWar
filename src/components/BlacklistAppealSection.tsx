import React, { useEffect, useState } from 'react';
import { serverTimestamp } from 'firebase/firestore';
import { Scale } from 'lucide-react';
import { handleFirestoreError, OperationType } from '../lib/firebase';
import { patchRecord, resolveDemoFlag, subscribeCol, writeRecord } from '../lib/dataLayer';
import { AppealRecord, BlacklistRecord, UserAccount } from '../types/offertrust';
import { formatTimestamp, makeId, sendNotification, writeAuditLog } from '../lib/audit';
import { StatusBadge } from './StatusBadge';

export function BlacklistAppealSection({ account }: { account: UserAccount }) {
  const [blacklists, setBlacklists] = useState<BlacklistRecord[]>([]);
  const [appeals, setAppeals] = useState<AppealRecord[]>([]);
  const [selectedBlacklistId, setSelectedBlacklistId] = useState('');
  const [explanation, setExplanation] = useState('');
  const [supportingDetails, setSupportingDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');
  const isDemo = resolveDemoFlag(account.isDemoData || account.uid.startsWith('DEMO_'));

  useEffect(() => {
    const u1 = subscribeCol<BlacklistRecord>(
      isDemo,
      'blacklistRecords',
      [{ field: 'entityId', op: '==', value: account.uid }],
      setBlacklists,
      (err) => handleFirestoreError(err, OperationType.LIST, 'blacklistRecords'),
    );
    const u2 = subscribeCol<AppealRecord>(
      isDemo,
      'appeals',
      [{ field: 'appellantUid', op: '==', value: account.uid }],
      setAppeals,
      (err) => handleFirestoreError(err, OperationType.LIST, 'appeals'),
    );
    return () => {
      u1();
      u2();
    };
  }, [account.uid, isDemo]);

  if (blacklists.length === 0 && appeals.length === 0) {
    return null;
  }

  async function handleSubmitAppeal(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBlacklistId) return;
    setSubmitting(true);
    setMsg('');
    try {
      const target = blacklists.find((b) => b.blacklistId === selectedBlacklistId);
      if (!target) return;
      const appealId = makeId('APL');
      await writeRecord(isDemo, 'appeals', appealId, {
        appealId,
        blacklistId: target.blacklistId,
        appellantUid: account.uid,
        appellantName: account.displayName,
        entityType: target.entityType,
        explanation: explanation.trim(),
        ...(supportingDetails.trim() ? { supportingDetails: supportingDetails.trim() } : {}),
        status: 'Submitted',
        createdAt: isDemo ? new Date().toISOString() : serverTimestamp(),
        updatedAt: isDemo ? new Date().toISOString() : serverTimestamp(),
      });
      await patchRecord(isDemo, 'blacklistRecords', target.blacklistId, {
        appealStatus: 'Pending',
        updatedAt: isDemo ? new Date().toISOString() : serverTimestamp(),
      });
      await sendNotification({
        recipientUid: target.adminUid,
        recipientRole: 'admin',
        title: 'Blacklist Appeal Submitted',
        message: `${account.displayName} submitted an appeal (${appealId}) for blacklist record ${target.blacklistId}.`,
        type: 'appeal_submitted',
        relatedEntityType: 'appeal',
        relatedEntityId: appealId,
      });
      await writeAuditLog({
        actorUid: account.uid,
        actorRole: account.role,
        actorEmail: account.email,
        action: 'SUBMIT_BLACKLIST_APPEAL',
        targetCollection: 'appeals',
        targetId: appealId,
        newStatus: 'Submitted',
      });
      setMsg(`Appeal ${appealId} submitted for administrator review.`);
      setExplanation('');
      setSupportingDetails('');
      setSelectedBlacklistId('');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to submit appeal.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-white border border-red-200 rounded-xl p-6 space-y-4">
      <div className="flex items-center gap-2 text-red-800">
        <Scale className="w-5 h-5" />
        <h3 className="text-base font-bold">Blacklist Notice &amp; Appeals</h3>
      </div>

      {msg && <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-3">{msg}</p>}

      {blacklists.map((b) => (
        <div key={b.blacklistId} className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono font-semibold text-red-900">{b.blacklistId} · Ref: {b.investigationRef}</span>
            <div className="flex items-center gap-2">
              <StatusBadge status={b.status} />
              <StatusBadge status={b.appealStatus === 'None' ? 'Open' : b.appealStatus} />
            </div>
          </div>
          <p className="text-red-900"><strong>Reason:</strong> {b.reason}</p>
          <p className="text-red-800"><strong>Evidence Summary:</strong> {b.evidenceSummary}</p>
          {b.status === 'Active' && b.appealStatus !== 'Pending' && (
            <button
              type="button"
              onClick={() => setSelectedBlacklistId(b.blacklistId)}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              Submit Formal Appeal
            </button>
          )}
        </div>
      ))}

      {selectedBlacklistId && (
        <form onSubmit={handleSubmitAppeal} className="space-y-3 pt-2 border-t border-slate-200">
          <p className="text-xs font-semibold text-slate-900">Appeal for {selectedBlacklistId}</p>
          <textarea
            required
            minLength={5}
            rows={3}
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            placeholder="Explain why this blacklist record should be reviewed or overturned..."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
          <textarea
            rows={2}
            value={supportingDetails}
            onChange={(e) => setSupportingDetails(e.target.value)}
            placeholder="Supporting context or reference numbers (optional)"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-emerald-700 cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit Appeal'}
            </button>
            <button
              type="button"
              onClick={() => setSelectedBlacklistId('')}
              className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {appeals.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-slate-200">
          <h4 className="text-xs font-bold text-slate-900">Your Submitted Appeals</h4>
          {appeals.map((a) => (
            <div key={a.appealId} className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono font-semibold text-slate-900">{a.appealId}</span>
                <p className="text-slate-600 mt-0.5">{a.explanation}</p>
                {a.adminDecisionReason && (
                  <p className="text-slate-800 mt-1"><strong>Admin Decision:</strong> {a.adminDecisionReason}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={a.status} />
                <span className="text-slate-400 font-mono">{formatTimestamp(a.createdAt)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
