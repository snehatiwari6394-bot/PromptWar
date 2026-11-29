import React, { useState } from 'react';
import { serverTimestamp } from 'firebase/firestore';
import { AlertTriangle, Upload } from 'lucide-react';
import { handleFirestoreError, OperationType } from '../lib/firebase';
import { resolveDemoFlag, uploadEvidenceDual, writeRecord } from '../lib/dataLayer';
import { makeId, writeAuditLog } from '../lib/audit';
import { FraudReport, UserAccount } from '../types/offertrust';

interface FraudReportFormProps {
  account: UserAccount;
  onSubmitted?: () => void;
}

export function FraudReportForm({ account, onSubmitted }: FraudReportFormProps) {
  const [category, setCategory] = useState<FraudReport['category']>('Fake Offer Letter');
  const [reportedEntityType, setReportedEntityType] = useState<FraudReport['reportedEntityType']>('Offer');
  const [reportedEntityName, setReportedEntityName] = useState('');
  const [reportedEntityId, setReportedEntityId] = useState('');
  const [relatedOfferId, setRelatedOfferId] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const isDemo = resolveDemoFlag(account.isDemoData || account.uid.startsWith('DEMO_'));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);

    try {
      let evidenceDocumentId = '';
      let evidenceFileName = '';

      if (file) {
        const uploaded = await uploadEvidenceDual(isDemo, file);
        evidenceDocumentId = uploaded.evidenceId;
        evidenceFileName = uploaded.fileName;
      }

      const reportId = makeId('FRD');
      const payload: Record<string, unknown> = {
        reportId,
        reporterUid: account.uid,
        reporterRole: account.role,
        reporterName: account.displayName,
        category,
        reportedEntityType,
        reportedEntityName: reportedEntityName.trim(),
        description: description.trim(),
        status: 'Submitted',
        ...(isDemo ? { isDemoData: true } : {}),
        createdAt: isDemo ? new Date().toISOString() : serverTimestamp(),
        updatedAt: isDemo ? new Date().toISOString() : serverTimestamp(),
      };
      if (reportedEntityId.trim()) payload.reportedEntityId = reportedEntityId.trim();
      if (relatedOfferId.trim()) payload.relatedOfferId = relatedOfferId.trim();
      if (evidenceDocumentId) payload.evidenceDocumentId = evidenceDocumentId;
      if (evidenceFileName) payload.evidenceFileName = evidenceFileName;

      try {
        await writeRecord(isDemo, 'fraudReports', reportId, payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `fraudReports/${reportId}`);
      }

      await writeAuditLog({
        actorUid: account.uid,
        actorRole: account.role,
        actorEmail: account.email,
        action: 'SUBMIT_FRAUD_REPORT',
        targetCollection: 'fraudReports',
        targetId: reportId,
        newStatus: 'Submitted',
        reason: category,
      });

      setSuccess(`Fraud report ${reportId} submitted for administrator investigation.`);
      setReportedEntityName('');
      setReportedEntityId('');
      setRelatedOfferId('');
      setDescription('');
      setFile(null);
      if (onSubmitted) onSubmitted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit fraud report.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
      <div className="flex items-center gap-2">
        <AlertTriangle className="w-5 h-5 text-amber-600" />
        <h3 className="text-base font-bold text-slate-900">Submit Recruitment Fraud Report</h3>
      </div>

      {error && (
        <div className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">{error}</div>
      )}
      {success && (
        <div className="p-3 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">{success}</div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Report Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as FraudReport['category'])}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="Fake Offer Letter">Fake Offer Letter</option>
            <option value="Misleading Compensation">Misleading Compensation</option>
            <option value="Fake Company Identity">Fake Company Identity</option>
            <option value="Fraudulent HR Account">Fraudulent HR Account</option>
            <option value="Duplicate or Manipulated Offer">Duplicate or Manipulated Offer</option>
            <option value="Other Misconduct">Other Misconduct</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Reported Entity Type</label>
          <select
            value={reportedEntityType}
            onChange={(e) => setReportedEntityType(e.target.value as FraudReport['reportedEntityType'])}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="Offer">Offer</option>
            <option value="Company">Company</option>
            <option value="HR">HR</option>
            <option value="Candidate">Candidate</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Reported Entity / Organization Name</label>
          <input
            type="text"
            required
            value={reportedEntityName}
            onChange={(e) => setReportedEntityName(e.target.value)}
            placeholder="e.g. Unverified Staffing Agency"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Related Offer ID (Optional)</label>
          <input
            type="text"
            value={relatedOfferId}
            onChange={(e) => setRelatedOfferId(e.target.value)}
            placeholder="e.g. OFR-2026-..."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">Reported User / Entity UID (Optional)</label>
        <input
          type="text"
          value={reportedEntityId}
          onChange={(e) => setReportedEntityId(e.target.value)}
          placeholder="Optional user or company UID for investigation"
          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">Detailed Description</label>
        <textarea
          required
          minLength={5}
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe discrepancies, suspicious payment demands, or forged reference numbers..."
          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          Supporting Evidence (PDF, PNG, JPEG, WEBP — max 10MB)
        </label>
        <label className="flex items-center gap-3 px-4 py-3 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50">
          <Upload className="w-4 h-4 text-slate-500" />
          <span className="text-xs text-slate-600">
            {file ? `${file.name} (${(file.size / 1024).toFixed(1)} KB)` : 'Choose evidence file to upload securely'}
          </span>
          <input
            type="file"
            accept=".pdf,image/png,image/jpeg,image/webp"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="hidden"
          />
        </label>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50 cursor-pointer"
      >
        {submitting ? 'Submitting Report...' : 'Submit Fraud Report'}
      </button>
    </form>
  );
}
