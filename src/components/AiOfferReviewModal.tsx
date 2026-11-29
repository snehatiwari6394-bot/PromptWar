import React, { useState } from 'react';
import { serverTimestamp } from 'firebase/firestore';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  FileText,
  Loader2,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../lib/firebase';
import { patchRecord, readDoc, resolveDemoFlag, writeRecord } from '../lib/dataLayer';
import { OfferRecord } from '../types/offertrust';
import { StatusBadge } from './StatusBadge';

export interface AiReviewResult {
  status: 'Completed' | 'Unavailable' | 'Failed';
  modelUsed?: string;
  mode?: 'demo' | 'live';
  simulated?: boolean;
  ocrUsed?: boolean;
  pdfAnalyzed?: boolean;
  riskLevel: 'Low' | 'Medium' | 'High' | 'Unavailable';
  recommendation?: 'Approve & Verify' | 'Request Additional Proof' | 'Flag / Reject Review';
  confidenceNote?: string;
  extractedCompany?: string;
  extractedCandidate?: string;
  extractedRole?: string;
  extractedOfferRef?: string;
  salaryMatchStatus?: string;
  suspiciousIndicators?: string[];
  missingInformation?: string[];
  checklist?: Array<{ item: string; status: string; note: string }>;
  explanation?: string;
  recommendedNextStep?: string;
  suggestedReviewerNote?: string;
  errorMessage?: string;
}

interface AiOfferReviewModalProps {
  offer: OfferRecord;
  reviewerRole: 'candidate' | 'hr' | 'company' | 'admin';
  reviewerUid: string;
  canPersistDecision?: boolean;
  onClose: () => void;
  onUseDecisionNote?: (action: 'verify' | 'reject' | 'info', note: string) => void;
}

export function AiOfferReviewModal({
  offer,
  reviewerRole,
  reviewerUid,
  canPersistDecision = true,
  onClose,
  onUseDecisionNote,
}: AiOfferReviewModalProps) {
  const [pastedText, setPastedText] = useState('');
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [result, setResult] = useState<AiReviewResult | null>(null);
  const isDemo = resolveDemoFlag(offer.isDemoData || reviewerUid.startsWith('DEMO_'));

  async function handleRunReview(e: React.FormEvent) {
    e.preventDefault();
    setRunning(true);
    setError('');
    setSavedMsg('');

    try {
      let documentId = '';
      try {
        const compData = await readDoc<{ documentId?: string }>(isDemo, 'offerCompensations', offer.offerId);
        if (compData) {
          documentId = compData.documentId || '';
        }
      } catch {
        // Consent-locked compensation/documentId is expected for unauthorized HR
      }

      const fd = new FormData();
      fd.append('reviewerRole', reviewerRole);
      if (isDemo) fd.append('demoMode', 'true');
      if (pastedText.trim()) fd.append('pastedText', pastedText.trim());
      if (pdfFile) fd.append('offerPdf', pdfFile);
      fd.append(
        'offerMetadata',
        JSON.stringify({
          offerId: offer.offerId,
          companyName: offer.companyName,
          candidateName: offer.candidateName,
          candidateEmail: offer.candidateEmail,
          jobRole: offer.jobRole,
          department: offer.department,
          location: offer.location,
          offerDate: offer.offerDate,
          joiningDate: offer.joiningDate,
          sourceType: offer.sourceType,
          verificationStatus: offer.verificationStatus,
          duplicateFlag: offer.duplicateFlag,
          extractedOfferRef: offer.extractedOfferRef,
          documentId,
        }),
      );

      const res = await (isDemo
        ? fetch('/api/ai/review-offer', { method: 'POST', body: fd })
        : apiFetch('/api/ai/review-offer', { method: 'POST', body: fd }));
      const data = (await res.json()) as AiReviewResult;

      if (!res.ok || data.status !== 'Completed') {
        setError(data.errorMessage || 'AI offer letter review could not be completed.');
        setResult(data);
        return;
      }

      setResult(data);

      // Persist AI review report to demoStore or Firestore
      try {
        await writeRecord(isDemo, 'aiAnalyses', offer.offerId, {
          offerId: offer.offerId,
          ...(offer.candidateId ? { candidateId: offer.candidateId } : {}),
          ...(offer.candidateEmail ? { candidateEmail: offer.candidateEmail } : {}),
          ...(offer.companyOwnerUid ? { companyOwnerUid: offer.companyOwnerUid } : {}),
          ...(offer.assignedHrUid ? { assignedHrUid: offer.assignedHrUid } : reviewerRole === 'hr' ? { assignedHrUid: reviewerUid } : {}),
          reviewerUids: Array.from(new Set([...(offer.reviewerUids || []), reviewerUid])),
          status: 'Completed',
          modelUsed: data.modelUsed || (data.simulated ? 'DEMO_SIMULATOR' : 'gemini-4-hydrogen'),
          mode: data.mode || (data.simulated ? 'demo' : 'live'),
          simulated: Boolean(data.simulated),
          ocrUsed: Boolean(data.ocrUsed),
          riskLevel: data.riskLevel,
          confidenceNote: data.confidenceNote || '',
          extractedCompany: data.extractedCompany || offer.companyName,
          extractedCandidate: data.extractedCandidate || offer.candidateName,
          extractedRole: data.extractedRole || offer.jobRole,
          extractedOfferRef: data.extractedOfferRef || offer.extractedOfferRef || '',
          salaryMatchStatus: data.salaryMatchStatus || '',
          suspiciousIndicators: data.suspiciousIndicators || [],
          missingInformation: data.missingInformation || [],
          explanation: data.explanation || 'AI offer letter review completed.',
          recommendedNextStep: data.recommendedNextStep || '',
          analyzedAt: isDemo ? new Date().toISOString() : serverTimestamp(),
        });

        await patchRecord(isDemo, 'offers', offer.offerId, {
          aiRiskLevel: data.riskLevel,
          updatedAt: isDemo ? new Date().toISOString() : serverTimestamp(),
        });
        setSavedMsg('AI review saved to offer verification ledger.');
      } catch {
        setSavedMsg('AI screening complete (read-only preview mode).');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI review service.');
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-lg">
        <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4 z-10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 truncate">
                AI Offer Letter Review · {offer.offerId}
              </h3>
              <p className="text-xs text-slate-500 truncate">
                {offer.candidateName} ({offer.candidateEmail}) — {offer.jobRole} at {offer.companyName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
            aria-label="Close AI review"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {isDemo && (
            <div className="p-3 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs">
              <strong>DEMO MODE — SIMULATED RESULTS</strong>
              <p className="mt-1">No Gemini API call is made for demo accounts. Results are illustrative only and must not be treated as proof that an offer is genuine or fraudulent.</p>
            </div>
          )}

          <form onSubmit={handleRunReview} className="space-y-4 bg-slate-50 border border-slate-200 rounded-xl p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-500">Current Verification:</span>{' '}
                <strong className="text-slate-900">{offer.verificationStatus}</strong>
              </div>
              <div>
                <span className="text-slate-500">Offer / Joining Date:</span>{' '}
                <strong className="font-mono text-slate-900">
                  {offer.offerDate} / {offer.joiningDate || 'N/A'}
                </strong>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Optional: Attach Offer Letter PDF to Cross-Check (Max 10 MB)
              </label>
              <label className="flex items-center gap-2.5 px-3 py-2 border border-dashed border-slate-300 bg-white rounded-lg cursor-pointer hover:bg-slate-50">
                <FileText className="w-4 h-4 text-slate-500 shrink-0" />
                <span className="text-xs text-slate-600 truncate">
                  {pdfFile
                    ? `${pdfFile.name} (${(pdfFile.size / 1024).toFixed(1)} KB)`
                    : 'Attach candidate PDF (or leave blank to inspect offer metadata)'}
                </span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Optional: Paste Offer Letter Excerpt or Reviewer Context
              </label>
              <textarea
                rows={3}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="Paste candidate offer letter clauses, signatory name, or domain details to verify with Gemini AI..."
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-slate-500">
                {isDemo ? 'Demo mode uses simulated sample results and does not verify authenticity.' : 'Live Gemini screening is advisory only; final verification requires human HR or Company confirmation.'}
              </p>
              <button
                type="submit"
                disabled={running}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {running ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{isDemo ? 'Running simulated demo scan...' : 'Reviewing with Gemini AI...'}</span>
                  </>
                ) : (
                  <>
                    <Bot className="w-4 h-4" />
                    <span>{result ? 'Re-Run Scanner' : 'Run Offer Scanner'}</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {error && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <span>{error}</span>
            </div>
          )}

          {savedMsg && !error && (
            <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{savedMsg}</span>
            </div>
          )}

          {result && result.status === 'Completed' && (
            <div className="space-y-4 border border-slate-200 rounded-xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  <h4 className="text-sm font-bold text-slate-900">Offer Screening Assessment</h4>
                  {result.simulated && <span className="text-[10px] font-bold tracking-wide px-2 py-1 rounded bg-amber-100 text-amber-800 border border-amber-200">SIMULATED DEMO RESULT</span>}
                  {!result.simulated && <span className="text-[10px] font-bold tracking-wide px-2 py-1 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">LIVE AI RESULT</span>}
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={result.riskLevel} />
                  {result.recommendation && (
                    <span className="text-xs font-semibold text-slate-800 px-2.5 py-1 bg-slate-100 rounded-md">
                      {result.recommendation}
                    </span>
                  )}
                </div>
              </div>

              {result.simulated && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  This is a pre-defined demo simulation. It does not call Gemini, authenticate the employer, validate signatures, or determine document authenticity.
                </div>
              )}
              <p className="text-[11px] text-slate-500">Scanner mode: <strong>{result.simulated ? 'Demo simulator (no API key required)' : `Live AI · ${result.modelUsed || 'Gemini'}`}</strong></p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs">
                <div>
                  <p className="text-slate-500">Extracted Company</p>
                  <p className="font-semibold text-slate-900">{result.extractedCompany || '—'}</p>
                </div>
                <div>
                  <p className="text-slate-500">Extracted Candidate</p>
                  <p className="font-semibold text-slate-900">{result.extractedCandidate || '—'}</p>
                </div>
                <div>
                  <p className="text-slate-500">Extracted Role</p>
                  <p className="font-semibold text-slate-900">{result.extractedRole || '—'}</p>
                </div>
                <div>
                  <p className="text-slate-500">Compensation Check</p>
                  <p className="font-semibold text-slate-900">{result.salaryMatchStatus || '—'}</p>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <p className="text-slate-700 leading-relaxed">{result.explanation}</p>
                {result.recommendedNextStep && (
                  <p className="text-slate-700">
                    <strong className="text-slate-900">Next Step:</strong> {result.recommendedNextStep}
                  </p>
                )}
              </div>

              {result.checklist && result.checklist.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-slate-900">Verification Checklist</p>
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                    {result.checklist.map((c, idx) => (
                      <div key={idx} className="px-3 py-2 flex items-start justify-between gap-3 text-xs">
                        <div>
                          <p className="font-medium text-slate-900">{c.item}</p>
                          <p className="text-slate-600">{c.note}</p>
                        </div>
                        <StatusBadge status={c.status === 'Pass' ? 'Verified' : c.status === 'Missing' ? 'High' : 'Warning'} />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {result.suspiciousIndicators && result.suspiciousIndicators.length > 0 && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs">
                  <p className="font-semibold text-red-900 mb-1">Red Flags / Anomalies</p>
                  <ul className="list-disc pl-4 text-red-800 space-y-0.5">
                    {result.suspiciousIndicators.map((ind, i) => (
                      <li key={i}>{ind}</li>
                    ))}
                  </ul>
                </div>
              )}

              {onUseDecisionNote && canPersistDecision && offer.verificationStatus === 'Pending Verification' && (
                <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    Apply AI-drafted note directly to your verification decision:
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUseDecisionNote(
                          'verify',
                          result.suggestedReviewerNote || result.explanation || 'AI screening passed; verified.',
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Use Note &amp; Verify</span>
                    </button>
                    {reviewerRole === 'hr' && (
                      <button
                        type="button"
                        onClick={() =>
                          onUseDecisionNote(
                            'info',
                            result.recommendedNextStep || result.suggestedReviewerNote || 'Additional documentation requested.',
                          )
                        }
                        className="px-3 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 cursor-pointer"
                      >
                        Request Proof
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onUseDecisionNote(
                          'reject',
                          result.suspiciousIndicators?.join('; ') ||
                            result.suggestedReviewerNote ||
                            'Offer flagged during AI and manual verification review.',
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Use Note &amp; Reject</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
