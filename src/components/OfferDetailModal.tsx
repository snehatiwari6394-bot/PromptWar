import React, { useEffect, useState } from 'react';
import {
  X,
  FileText,
  ShieldCheck,
  AlertTriangle,
  Bot,
  Lock,
  ExternalLink,
  CopyCheck,
} from 'lucide-react';
import { apiFetch } from '../lib/firebase';
import { readCol, readDoc, resolveDemoFlag } from '../lib/dataLayer';
import {
  AiAnalysis,
  DuplicateAlert,
  OfferCompensation,
  OfferRecord,
  UserRole,
  VerificationRecord,
} from '../types/offertrust';
import { formatCurrency, formatTimestamp } from '../lib/audit';
import { ConsentLockedBadge, StatusBadge } from './StatusBadge';

interface OfferDetailModalProps {
  offer: OfferRecord;
  viewerRole: UserRole;
  viewerUid: string;
  onClose: () => void;
  onRunAiReview?: (offer: OfferRecord) => void;
}

export function OfferDetailModal({
  offer,
  viewerRole,
  viewerUid,
  onClose,
  onRunAiReview,
}: OfferDetailModalProps) {
  const [comp, setComp] = useState<OfferCompensation | null>(null);
  const [compLocked, setCompLocked] = useState(false);
  const [ai, setAi] = useState<AiAnalysis | null>(null);
  const [history, setHistory] = useState<VerificationRecord[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateAlert[]>([]);
  const [pdfError, setPdfError] = useState('');
  const [loadingPdf, setLoadingPdf] = useState(false);
  const isDemo = resolveDemoFlag(offer.isDemoData || viewerUid.startsWith('DEMO_'));

  useEffect(() => {
    let active = true;
    async function loadDetails() {
      // 1. Load Compensation
      try {
        const data = await readDoc<OfferCompensation>(isDemo, 'offerCompensations', offer.offerId);
        if (active) {
          if (data) {
            if (viewerRole === 'hr' && !data.grantedHrUids?.includes(viewerUid)) {
              setComp(null);
              setCompLocked(true);
            } else {
              setComp(data);
              setCompLocked(false);
            }
          } else {
            setCompLocked(viewerRole === 'hr');
          }
        }
      } catch {
        if (active) {
          setComp(null);
          setCompLocked(true);
        }
      }

      // 2. Load AI Analysis
      try {
        const aiData = await readDoc<AiAnalysis>(isDemo, 'aiAnalyses', offer.offerId);
        if (active && aiData) {
          setAi(aiData);
        }
      } catch {
        // Optional or unauthorized
      }

      // 3. Load Verification History
      try {
        const list = await readCol<VerificationRecord>(isDemo, 'verificationRecords', [
          { field: 'offerId', op: '==', value: offer.offerId },
        ]);
        if (active) {
          setHistory(list);
        }
      } catch {
        // Ignore if none
      }

      // 4. Load Duplicate Alerts
      try {
        const dlist = await readCol<DuplicateAlert>(isDemo, 'duplicateAlerts', [
          { field: 'offerId', op: '==', value: offer.offerId },
        ]);
        if (active) {
          setDuplicates(dlist);
        }
      } catch {
        // Ignore if none
      }
    }
    loadDetails();
    return () => {
      active = false;
    };
  }, [offer.offerId, viewerRole, viewerUid, isDemo]);

  async function handleViewPdf() {
    if (!comp?.documentId) return;
    if (isDemo || comp.documentId.startsWith('DOC_DEMO')) {
      if (comp.demoPdfDataUrl) {
        const a = document.createElement('a');
        a.href = comp.demoPdfDataUrl;
        a.download = comp.documentFileName || `${offer.offerId}-Offer-Letter.pdf`;
        a.click();
        setPdfError('');
      } else {
        setPdfError('This older demo offer has metadata only. Newly issued demo offers include a downloadable PDF.');
      }
      return;
    }
    setPdfError('');
    setLoadingPdf(true);
    try {
      const res = await apiFetch(`/api/documents/${comp.documentId}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setPdfError(body.error || 'Access denied or PDF unavailable.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.download = comp.documentFileName || `${offer.offerId}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      setPdfError('Unable to retrieve document from secure vault.');
    } finally {
      setLoadingPdf(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-lg">
        <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4 z-10">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
              <span>{offer.offerId}</span>
              <span>·</span>
              <span>{offer.sourceType === 'company_issued' ? 'Company Issued' : 'Candidate Uploaded'}</span>
              {offer.isDemoData && (
                <>
                  <span>·</span>
                  <span>DEMO DATA</span>
                </>
              )}
            </div>
            <h3 className="text-lg font-bold text-slate-900 mt-0.5">
              {offer.jobRole} at {offer.companyName}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pb-6 border-b border-slate-200">
            <div>
              <p className="text-xs text-slate-500 mb-1.5">Document Verification Status</p>
              <StatusBadge status={offer.verificationStatus} />
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-1.5">Employment Status</p>
              <StatusBadge status={offer.employmentStatus} />
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-1.5">Digital Signature &amp; Issuer Check</p>
              <StatusBadge status={offer.signatureCheckStatus} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-slate-900">Offer Details</h4>
              <dl className="grid grid-cols-2 gap-y-2 text-sm">
                <dt className="text-slate-500">Candidate</dt>
                <dd className="text-slate-900 font-medium">{offer.candidateName}</dd>
                {viewerRole !== 'admin' && (
                  <>
                    <dt className="text-slate-500">Candidate Email</dt>
                    <dd className="text-slate-700 font-mono text-xs break-all">{offer.candidateEmail}</dd>
                  </>
                )}
                <dt className="text-slate-500">Offer Date</dt>
                <dd className="text-slate-900 font-mono tabular-nums">{offer.offerDate}</dd>
                <dt className="text-slate-500">Joining Date</dt>
                <dd className="text-slate-900 font-mono tabular-nums">{offer.joiningDate || 'Not specified'}</dd>
                <dt className="text-slate-500">Company Confirmed</dt>
                <dd className="text-slate-900">{offer.companyConfirmed ? 'Yes (Official Record)' : 'Pending Company Confirmation'}</dd>
                {offer.documentSha256 && (
                  <>
                    <dt className="text-slate-500">Document SHA-256</dt>
                    <dd className="text-slate-600 font-mono text-xs truncate" title={offer.documentSha256}>
                      {offer.documentSha256.slice(0, 20)}...
                    </dd>
                  </>
                )}
              </dl>
              {offer.rejectionReason && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
                  <span className="font-semibold">Rejection Reason:</span> {offer.rejectionReason}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-slate-900">Compensation &amp; Offer Document</h4>
                {compLocked && <ConsentLockedBadge />}
              </div>
              {compLocked || !comp ? (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-600 space-y-2">
                  <div className="flex items-center gap-2 font-medium text-slate-900">
                    <Lock className="w-4 h-4 text-slate-500" />
                    <span>Compensation &amp; Private PDF Protected</span>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Candidate consent is required before HR professionals can view verified CTC, fixed/variable breakdown, or download the offer PDF.
                  </p>
                </div>
              ) : (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                  <dl className="grid grid-cols-2 gap-y-2 text-sm">
                    <dt className="text-slate-500">Total CTC</dt>
                    <dd className="text-slate-900 font-mono tabular-nums font-bold">
                      {formatCurrency(comp.ctc, comp.currency)}
                    </dd>
                    <dt className="text-slate-500">Fixed Compensation</dt>
                    <dd className="text-slate-900 font-mono tabular-nums">
                      {formatCurrency(comp.fixedSalary, comp.currency)}
                    </dd>
                    <dt className="text-slate-500">Variable Compensation</dt>
                    <dd className="text-slate-900 font-mono tabular-nums">
                      {formatCurrency(comp.variableSalary, comp.currency)}
                    </dd>
                  </dl>
                  {comp.documentId ? (
                    <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-3">
                      <span className="text-xs text-slate-600 truncate">
                        {comp.documentFileName || 'offer-letter.pdf'}
                      </span>
                      <button
                        type="button"
                        onClick={handleViewPdf}
                        disabled={loadingPdf}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>{loadingPdf ? 'Opening...' : 'Download / View PDF'}</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 pt-2 border-t border-slate-200">
                      {comp.documentFileName ? `Document on file: ${comp.documentFileName}` : 'No PDF file attached to this offer record yet.'}
                    </p>
                  )}
                  {pdfError && <p className="text-xs text-amber-800">{pdfError}</p>}
                </div>
              )}
            </div>
          </div>

          {duplicates.length > 0 && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg space-y-2">
              <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm">
                <CopyCheck className="w-4 h-4" />
                <span>Duplicate Offer Detection Alerts ({duplicates.length})</span>
              </div>
              {duplicates.map((d) => (
                <div key={d.alertId} className="text-xs text-amber-800 flex flex-wrap items-center gap-2">
                  <StatusBadge status={d.severity} />
                  <span className="font-mono">{d.matchType}</span>
                  <span>—</span>
                  <span>{d.reason}</span>
                </div>
              ))}
            </div>
          )}

          <div className="border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-slate-700" />
                <h4 className="text-sm font-semibold text-slate-900">
                  AI-Assisted Document Analysis (Advisory Evidence Only)
                </h4>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={ai?.riskLevel || offer.aiRiskLevel} />
                {onRunAiReview && (viewerRole === 'hr' || viewerRole === 'company') && (
                  <button
                    type="button"
                    onClick={() => onRunAiReview(offer)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-emerald-700 cursor-pointer"
                  >
                    <Bot className="w-3.5 h-3.5" />
                    <span>Run AI Review</span>
                  </button>
                )}
              </div>
            </div>
            {!ai ? (
              <p className="text-xs text-slate-500">
                No AI document analysis recorded for this offer yet.
              </p>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="flex flex-wrap gap-4 text-slate-600">
                  <span>Status: <strong className="text-slate-900">{ai.status}</strong></span>
                  {ai.modelUsed && <span>Model: <strong className="text-slate-900">{ai.modelUsed}</strong></span>}
                  <span>OCR Used: <strong className="text-slate-900">{ai.ocrUsed ? 'Yes' : 'No'}</strong></span>
                  {ai.salaryMatchStatus && <span>Compensation Check: <strong className="text-slate-900">{ai.salaryMatchStatus}</strong></span>}
                </div>
                {ai.errorMessage ? (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900">
                    {ai.errorMessage}
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
                      <div>
                        <p className="text-slate-500">Extracted Company</p>
                        <p className="font-medium text-slate-900">{ai.extractedCompany || '—'}</p>
                      </div>
                      <div>
                        <p className="text-slate-500">Extracted Candidate</p>
                        <p className="font-medium text-slate-900">{ai.extractedCandidate || '—'}</p>
                      </div>
                      <div>
                        <p className="text-slate-500">Extracted Role</p>
                        <p className="font-medium text-slate-900">{ai.extractedRole || '—'}</p>
                      </div>
                      <div>
                        <p className="text-slate-500">Extracted Ref ID</p>
                        <p className="font-mono text-slate-900">{ai.extractedOfferRef || '—'}</p>
                      </div>
                    </div>
                    <p className="text-slate-700 leading-relaxed">{ai.explanation}</p>
                    {ai.suspiciousIndicators && ai.suspiciousIndicators.length > 0 && (
                      <div>
                        <p className="font-semibold text-red-800 mb-1 flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" /> Suspicious Indicators
                        </p>
                        <ul className="list-disc pl-5 text-red-700 space-y-0.5">
                          {ai.suspiciousIndicators.map((ind, i) => (
                            <li key={i}>{ind}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {ai.missingInformation && ai.missingInformation.length > 0 && (
                      <div>
                        <p className="font-semibold text-amber-800 mb-1">Missing Information</p>
                        <ul className="list-disc pl-5 text-amber-800 space-y-0.5">
                          {ai.missingInformation.map((m, i) => (
                            <li key={i}>{m}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {ai.recommendedNextStep && (
                      <p className="text-slate-600">
                        <strong className="text-slate-900">Recommended Next Step:</strong> {ai.recommendedNextStep}
                      </p>
                    )}
                  </>
                )}
                <p className="text-[11px] text-slate-500 italic">
                  Note: AI analysis never establishes legal company identity or cryptographic signatures. Final status requires company or authorized HR/admin confirmation.
                </p>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-slate-700" />
              <h4 className="text-sm font-semibold text-slate-900">Verification History</h4>
            </div>
            {history.length === 0 ? (
              <p className="text-xs text-slate-500">No verification actions recorded yet.</p>
            ) : (
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                {history.map((rec) => (
                  <div key={rec.recordId} className="p-3 text-xs flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-slate-900">{rec.action}</span>
                      <span className="text-slate-500 mx-1.5">·</span>
                      <span className="text-slate-700">{rec.actorName} ({rec.actorRole})</span>
                      {rec.reason && <p className="text-slate-600 mt-1">{rec.reason}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={rec.newStatus} />
                      <span className="text-slate-500 font-mono">{formatTimestamp(rec.createdAt)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
