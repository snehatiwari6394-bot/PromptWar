import React, { useEffect, useMemo, useState } from 'react';
import { serverTimestamp } from 'firebase/firestore';
import {
  LayoutDashboard,
  Search,
  ShieldCheck,
  Lock,
  CheckCircle2,
  AlertTriangle,
  Bell,
  Building2,
  XCircle,
  MessageSquarePlus,
  Bot,
} from 'lucide-react';
import { handleFirestoreError, OperationType } from '../lib/firebase';
import {
  patchRecord,
  readDoc,
  resolveDemoFlag,
  subscribeCol,
  writeRecord,
} from '../lib/dataLayer';
import {
  CandidateDirectoryEntry,
  ConsentRequest,
  FraudReport,
  HrApplication,
  NotificationItem,
  OfferCompensation,
  OfferRecord,
  UserAccount,
} from '../types/offertrust';
import {
  formatCurrency,
  formatTimestamp,
  makeId,
  recordVerificationHistory,
  sendNotification,
  writeAuditLog,
} from '../lib/audit';
import { DashboardShell, NavItem } from '../components/DashboardShell';
import { ConsentLockedBadge, StatusBadge } from '../components/StatusBadge';
import { OfferDetailModal } from '../components/OfferDetailModal';
import { NotificationsPanel } from '../components/NotificationsPanel';
import { FraudReportForm } from '../components/FraudReportModal';
import { BlacklistAppealSection } from '../components/BlacklistAppealSection';
import { AiOfferReviewModal } from '../components/AiOfferReviewModal';

interface HrDashboardProps {
  account: UserAccount;
  onLogout: () => void;
}

export function HrDashboard({ account, onLogout }: HrDashboardProps) {
  const isDemo = resolveDemoFlag(account.isDemoData || account.uid.startsWith('DEMO_'));
  const [activeTab, setActiveTab] = useState('overview');
  const [hrApp, setHrApp] = useState<HrApplication | null>(null);
  const [candidates, setCandidates] = useState<CandidateDirectoryEntry[]>([]);
  const [offers, setOffers] = useState<OfferRecord[]>([]);
  const [consents, setConsents] = useState<ConsentRequest[]>([]);
  const [compMap, setCompMap] = useState<Record<string, OfferCompensation>>({});
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [fraudReports, setFraudReports] = useState<FraudReport[]>([]);
  const [selectedOffer, setSelectedOffer] = useState<OfferRecord | null>(null);
  const [aiReviewOffer, setAiReviewOffer] = useState<OfferRecord | null>(null);

  // Search & Action States
  const [candSearch, setCandSearch] = useState('');
  const [gradYearFilter, setGradYearFilter] = useState('All');
  const [decisionOfferId, setDecisionOfferId] = useState('');
  const [decisionMode, setDecisionMode] = useState<'verify' | 'reject' | 'info' | null>(null);
  const [decisionReason, setDecisionReason] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  // Consent Request Modal State
  const [consentOffer, setConsentOffer] = useState<OfferRecord | null>(null);
  const [consentReason, setConsentReason] = useState('');

  const isApproved =
    hrApp?.verificationStatus === 'Verified' ||
    (!hrApp && account.accountStatus === 'active');

  useEffect(() => {
    const u0 = subscribeCol<HrApplication>(
      isDemo,
      'hrApplications',
      [{ field: 'uid', op: '==', value: account.uid }],
      (list) => setHrApp(list[0] || null),
      () => {},
    );

    const u1 = subscribeCol<CandidateDirectoryEntry>(
      isDemo,
      'candidateDirectory',
      [{ field: 'allowHrSearch', op: '==', value: true }],
      setCandidates,
      () => {},
    );

    const u2 = subscribeCol<OfferRecord>(
      isDemo,
      'offers',
      [{ field: 'assignedHrUid', op: '==', value: account.uid }],
      (list) => {
        setOffers((prev) => {
          const map = new Map<string, OfferRecord>();
          prev.forEach((p) => map.set(p.offerId, p));
          list.forEach((l) => map.set(l.offerId, l));
          return Array.from(map.values());
        });
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'offers'),
    );

    const u2b = subscribeCol<OfferRecord>(
      isDemo,
      'offers',
      [{ field: 'reviewerUids', op: 'array-contains', value: account.uid }],
      (list) => {
        setOffers((prev) => {
          const map = new Map<string, OfferRecord>();
          prev.forEach((p) => map.set(p.offerId, p));
          list.forEach((l) => map.set(l.offerId, l));
          return Array.from(map.values());
        });
      },
      () => {},
    );

    const u3 = subscribeCol<ConsentRequest>(
      isDemo,
      'consentRequests',
      [{ field: 'hrUid', op: '==', value: account.uid }],
      setConsents,
      (err) => handleFirestoreError(err, OperationType.LIST, 'consentRequests'),
    );

    const u4 = subscribeCol<OfferCompensation>(
      isDemo,
      'offerCompensations',
      [{ field: 'grantedHrUids', op: 'array-contains', value: account.uid }],
      (list) => {
        const next: Record<string, OfferCompensation> = {};
        list.forEach((data) => {
          next[data.offerId] = data;
        });
        setCompMap(next);
      },
      () => {},
    );

    const u5 = subscribeCol<NotificationItem>(
      isDemo,
      'notifications',
      [{ field: 'recipientUid', op: '==', value: account.uid }],
      setNotifications,
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications'),
    );

    const u6 = subscribeCol<FraudReport>(
      isDemo,
      'fraudReports',
      [{ field: 'reporterUid', op: '==', value: account.uid }],
      setFraudReports,
      () => {},
    );

    return () => {
      u0();
      u1();
      u2();
      u2b();
      u3();
      u4();
      u5();
      u6();
    };
  }, [account.uid, isDemo]);

  const stats = useMemo(() => {
    const total = offers.length;
    const pending = offers.filter((o) => o.verificationStatus === 'Pending Verification').length;
    const verified = offers.filter((o) => o.verificationStatus === 'Verified').length;
    const rejected = offers.filter((o) => o.verificationStatus === 'Rejected').length;
    return { total, pending, verified, rejected };
  }, [offers]);

  const filteredCandidates = useMemo(() => {
    const q = candSearch.trim().toLowerCase();
    return candidates.filter((c) => {
      const isAssignedToThisHr = offers.some(
        (offer) => offer.candidateId === c.uid && offer.assignedHrUid === account.uid,
      );
      if (!isAssignedToThisHr) return false;
      if (gradYearFilter !== 'All' && String(c.graduationYear) !== gradYearFilter) return false;
      if (!q) return true;
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.college.toLowerCase().includes(q) ||
        (c.maskedEmail || '').toLowerCase().includes(q) ||
        c.department.toLowerCase().includes(q)
      );
    });
  }, [candidates, offers, account.uid, candSearch, gradYearFilter]);

  const pendingCandidatesCount = candidates.filter((c) => offers.some((o) => o.candidateId === c.uid && o.assignedHrUid === account.uid) && (c.verificationStatus || 'Pending') === 'Pending').length;
  const unreadCount = notifications.filter((n) => !n.read).length;

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'search', label: 'Candidates & Approvals', icon: Search, badge: pendingCandidatesCount },
    { id: 'verification', label: 'Offer Verification', icon: ShieldCheck, badge: stats.pending },
    { id: 'consent', label: 'Consent Requests', icon: Lock, badge: consents.length },
    { id: 'verified', label: 'Verified Offers', icon: CheckCircle2 },
    { id: 'fraud', label: 'Fraud Reports', icon: AlertTriangle },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { id: 'org', label: 'Organization Profile', icon: Building2 },
  ];

  async function handleCandidateDecision(cand: CandidateDirectoryEntry, nextStatus: 'Verified' | 'Rejected') {
    if (!isApproved) {
      setActionMsg('Your HR account must be verified before accepting or rejecting candidates.');
      return;
    }
    const ts = isDemo ? new Date().toISOString() : serverTimestamp();
    const note =
      nextStatus === 'Verified'
        ? `Candidate profile accepted by HR ${account.displayName} (${hrApp?.companyName || account.organizationName || 'Verified HR'}).`
        : `Candidate profile rejected by HR ${account.displayName}.`;
    try {
      await patchRecord(isDemo, 'candidateDirectory', cand.uid, {
        verificationStatus: nextStatus,
        reviewedByUid: account.uid,
        reviewedByName: account.displayName,
        reviewedByRole: 'hr',
        reviewNote: note,
        updatedAt: ts,
      });
      await sendNotification({
        recipientUid: cand.uid,
        recipientRole: 'candidate',
        title: `Candidate Verification: ${nextStatus}`,
        message: note,
        type: 'candidate_verification_updated',
        relatedEntityType: 'candidate',
        relatedEntityId: cand.uid,
      });
      if (hrApp?.companyOwnerUid) {
        await sendNotification({
          recipientUid: hrApp.companyOwnerUid,
          recipientRole: 'company',
          title: `HR ${nextStatus} Candidate`,
          message: `HR ${account.displayName} ${nextStatus.toLowerCase()} candidate ${cand.fullName}.`,
          type: 'hr_candidate_decision',
          relatedEntityType: 'candidate',
          relatedEntityId: cand.uid,
        });
      }
      await writeAuditLog({
        actorUid: account.uid,
        actorRole: 'hr',
        actorEmail: account.email,
        action: `HR_CANDIDATE_${nextStatus.toUpperCase()}`,
        targetCollection: 'candidateDirectory',
        targetId: cand.uid,
        previousStatus: cand.verificationStatus || 'Pending',
        newStatus: nextStatus,
        reason: note,
      });
      setActionMsg(`Candidate ${cand.fullName} marked as ${nextStatus}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `candidateDirectory/${cand.uid}`);
    }
  }

  async function handleOfferDecision(e: React.FormEvent) {
    e.preventDefault();
    if (!isApproved) {
      setActionMsg('Your HR account must be verified before making offer decisions.');
      return;
    }
    const target = offers.find((o) => o.offerId === decisionOfferId);
    if (!target || !decisionMode) return;

    if (decisionMode === 'reject' && decisionReason.trim().length < 5) {
      setActionMsg('Mandatory explanation (at least 5 characters) is required when rejecting an offer.');
      return;
    }

    const ts = isDemo ? new Date().toISOString() : serverTimestamp();
    try {
      if (decisionMode === 'verify') {
        await patchRecord(isDemo, 'offers', target.offerId, {
          verificationStatus: 'Verified',
          updatedAt: ts,
        });
        await recordVerificationHistory({
          offerId: target.offerId,
          candidateId: target.candidateId,
          companyOwnerUid: target.companyOwnerUid,
          assignedHrUid: account.uid,
          actorUid: account.uid,
          actorRole: 'hr',
          actorName: account.displayName,
          action: 'HR Verified Offer',
          previousStatus: target.verificationStatus,
          newStatus: 'Verified',
          reason: decisionReason.trim() || 'Verified by authorized HR reviewer.',
        });
        if (target.candidateId) {
          await sendNotification({
            recipientUid: target.candidateId,
            recipientRole: 'candidate',
            title: 'Offer Verified by HR',
            message: `${account.displayName} verified offer ${target.offerId} (${target.companyName}).`,
            type: 'offer_verified',
            relatedEntityType: 'offer',
            relatedEntityId: target.offerId,
          });
        }
        if (target.companyOwnerUid) {
          await sendNotification({
            recipientUid: target.companyOwnerUid,
            recipientRole: 'company',
            title: 'HR Verified Candidate Offer',
            message: `${account.displayName} verified candidate ${target.candidateName} for ${target.jobRole} (${target.offerId}).`,
            type: 'hr_candidate_decision',
            relatedEntityType: 'offer',
            relatedEntityId: target.offerId,
          });
        }
        await writeAuditLog({
          actorUid: account.uid,
          actorRole: 'hr',
          actorEmail: account.email,
          action: 'HR_VERIFY_OFFER',
          targetCollection: 'offers',
          targetId: target.offerId,
          previousStatus: target.verificationStatus,
          newStatus: 'Verified',
          reason: decisionReason.trim() || 'Verified',
        });
        setActionMsg(`Offer ${target.offerId} marked Verified.`);
      } else if (decisionMode === 'reject') {
        await patchRecord(isDemo, 'offers', target.offerId, {
          verificationStatus: 'Rejected',
          rejectionReason: decisionReason.trim(),
          updatedAt: ts,
        });
        await recordVerificationHistory({
          offerId: target.offerId,
          candidateId: target.candidateId,
          companyOwnerUid: target.companyOwnerUid,
          assignedHrUid: account.uid,
          actorUid: account.uid,
          actorRole: 'hr',
          actorName: account.displayName,
          action: 'HR Rejected Offer',
          previousStatus: target.verificationStatus,
          newStatus: 'Rejected',
          reason: decisionReason.trim(),
        });
        if (target.candidateId) {
          await sendNotification({
            recipientUid: target.candidateId,
            recipientRole: 'candidate',
            title: 'Offer Rejected by HR',
            message: `Offer ${target.offerId} was rejected: ${decisionReason.trim()}`,
            type: 'offer_rejected',
            relatedEntityType: 'offer',
            relatedEntityId: target.offerId,
          });
        }
        if (target.companyOwnerUid) {
          await sendNotification({
            recipientUid: target.companyOwnerUid,
            recipientRole: 'company',
            title: 'HR Rejected Candidate Offer',
            message: `${account.displayName} rejected candidate ${target.candidateName} for ${target.jobRole} (${target.offerId}). Reason: ${decisionReason.trim()}`,
            type: 'hr_candidate_decision',
            relatedEntityType: 'offer',
            relatedEntityId: target.offerId,
          });
        }
        await writeAuditLog({
          actorUid: account.uid,
          actorRole: 'hr',
          actorEmail: account.email,
          action: 'HR_REJECT_OFFER',
          targetCollection: 'offers',
          targetId: target.offerId,
          previousStatus: target.verificationStatus,
          newStatus: 'Rejected',
          reason: decisionReason.trim(),
        });
        setActionMsg(`Offer ${target.offerId} marked Rejected.`);
      } else if (decisionMode === 'info') {
        await recordVerificationHistory({
          offerId: target.offerId,
          candidateId: target.candidateId,
          companyOwnerUid: target.companyOwnerUid,
          assignedHrUid: account.uid,
          actorUid: account.uid,
          actorRole: 'hr',
          actorName: account.displayName,
          action: 'Additional Information Requested',
          previousStatus: target.verificationStatus,
          newStatus: target.verificationStatus,
          reason: decisionReason.trim() || 'Please provide additional supporting proof.',
        });
        if (target.candidateId) {
          await sendNotification({
            recipientUid: target.candidateId,
            recipientRole: 'candidate',
            title: 'Additional Information Requested',
            message: `${account.displayName} requested more evidence for ${target.offerId}: ${decisionReason.trim()}`,
            type: 'evidence_requested',
            relatedEntityType: 'offer',
            relatedEntityId: target.offerId,
          });
        }
        await writeAuditLog({
          actorUid: account.uid,
          actorRole: 'hr',
          actorEmail: account.email,
          action: 'HR_REQUEST_INFO',
          targetCollection: 'offers',
          targetId: target.offerId,
          newStatus: target.verificationStatus,
          reason: decisionReason.trim(),
        });
        setActionMsg(`Additional evidence request sent to candidate for ${target.offerId}.`);
      }
      setDecisionMode(null);
      setDecisionOfferId('');
      setDecisionReason('');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `offers/${target.offerId}`);
    }
  }

  async function handleSendConsentRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!consentOffer || !consentOffer.candidateId) return;
    if (!isApproved) {
      setActionMsg('Only verified HR accounts can send compensation consent requests.');
      return;
    }
    const ts = isDemo ? new Date().toISOString() : serverTimestamp();
    try {
      const consentId = makeId('CON');
      await writeRecord(isDemo, 'consentRequests', consentId, {
        consentId,
        candidateId: consentOffer.candidateId,
        candidateName: consentOffer.candidateName,
        offerId: consentOffer.offerId,
        offerRole: consentOffer.jobRole,
        companyName: consentOffer.companyName,
        hrUid: account.uid,
        hrName: account.displayName,
        hrOrgName: account.organizationName || hrApp?.companyName || 'HR Organization',
        requestedFields: ['Total CTC', 'Fixed Compensation', 'Variable Compensation', 'Offer PDF'],
        reason: consentReason.trim(),
        status: 'Pending',
        ...(isDemo ? { isDemoData: true } : {}),
        requestedAt: ts,
        updatedAt: ts,
      });
      await sendNotification({
        recipientUid: consentOffer.candidateId,
        recipientRole: 'candidate',
        title: 'Compensation Consent Request',
        message: `${account.displayName} (${account.organizationName || 'HR'}) requested permission to view compensation for ${consentOffer.offerId}.`,
        type: 'consent_requested',
        relatedEntityType: 'consent',
        relatedEntityId: consentId,
      });
      await writeAuditLog({
        actorUid: account.uid,
        actorRole: 'hr',
        actorEmail: account.email,
        action: 'REQUEST_COMPENSATION_CONSENT',
        targetCollection: 'consentRequests',
        targetId: consentId,
        newStatus: 'Pending',
        reason: consentReason.trim(),
      });
      setActionMsg(`Consent request ${consentId} sent to ${consentOffer.candidateName}.`);
      setConsentOffer(null);
      setConsentReason('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'consentRequests');
    }
  }

  return (
    <DashboardShell
      portalTitle="HR Portal"
      account={account}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      unreadNotifications={unreadCount}
      onOpenNotifications={() => setActiveTab('notifications')}
      onLogout={onLogout}
    >
      {!isApproved && (
        <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
          <strong>Account Pending Verification:</strong> Your HR profile is currently <span className="font-mono">{account.accountStatus}</span>. Verification decisions and consent requests remain locked until approved by an Administrator or verified Company.
        </div>
      )}

      {actionMsg && (
        <div className="mb-6 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
          {actionMsg}
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <button type="button" onClick={() => setActiveTab('verification')} className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-emerald-400 hover:shadow-sm">
              <p className="text-xs text-slate-500">Assigned Requests</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{stats.total}</p>
            </button>
            <button type="button" onClick={() => setActiveTab('verification')} className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-emerald-400 hover:shadow-sm">
              <p className="text-xs text-slate-500">Pending Reviews</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">{stats.pending}</p>
            </button>
            <button type="button" onClick={() => setActiveTab('verification')} className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-emerald-400 hover:shadow-sm">
              <p className="text-xs text-slate-500">Verified Offers</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">{stats.verified}</p>
            </button>
            <button type="button" onClick={() => setActiveTab('consent')} className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-emerald-400 hover:shadow-sm">
              <p className="text-xs text-slate-500">Consent Requests</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{consents.length}</p>
            </button>
          </div>
          <BlacklistAppealSection account={account} />
        </div>
      )}

      {activeTab === 'search' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={candSearch}
                onChange={(e) => setCandSearch(e.target.value)}
                placeholder="Search candidate name, college, or dept..."
                className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg w-80"
              />
            </div>
            <select
              value={gradYearFilter}
              onChange={(e) => setGradYearFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
            >
              <option value="All">All Graduation Years</option>
              <option value="2025">2025</option>
              <option value="2026">2026</option>
              <option value="2027">2027</option>
            </select>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {filteredCandidates.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">No searchable candidate records matched.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">Candidate</th>
                      <th className="py-3 px-4">College &amp; Department</th>
                      <th className="py-3 px-4 text-right">Graduation</th>
                      <th className="py-3 px-4 text-right">Offers</th>
                      <th className="py-3 px-4">Profile Approval</th>
                      <th className="py-3 px-4">Compensation</th>
                      <th className="py-3 px-4 text-right">HR Candidate Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {filteredCandidates.map((c) => {
                      const candStatus = c.verificationStatus || 'Pending';
                      return (
                        <tr key={c.uid} className="hover:bg-slate-50">
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-900">{c.fullName}</p>
                            <p className="text-xs font-mono text-slate-500">{c.maskedEmail || 'Email hidden'}</p>
                          </td>
                          <td className="py-3 px-4">
                            <p className="text-slate-900">{c.college}</p>
                            <p className="text-xs text-slate-500">{c.department}</p>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">{c.graduationYear}</td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">{c.offerCount}</td>
                          <td className="py-3 px-4 space-y-1">
                            <StatusBadge status={candStatus} />
                            {c.reviewedByName && (
                              <p className="text-[11px] text-slate-500">
                                By {c.reviewedByName} ({c.reviewedByRole || 'reviewer'})
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <ConsentLockedBadge />
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {candStatus !== 'Verified' && (
                                <button
                                  type="button"
                                  disabled={!isApproved}
                                  onClick={() => handleCandidateDecision(c, 'Verified')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Accept</span>
                                </button>
                              )}
                              {candStatus !== 'Rejected' && (
                                <button
                                  type="button"
                                  disabled={!isApproved}
                                  onClick={() => handleCandidateDecision(c, 'Rejected')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>Reject</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {(activeTab === 'verification' || activeTab === 'verified') && (
        <div className="space-y-4">
          {decisionMode && (
            <form onSubmit={handleOfferDecision} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                {decisionMode === 'verify'
                  ? `Verify Offer ${decisionOfferId}`
                  : decisionMode === 'reject'
                    ? `Reject Offer ${decisionOfferId}`
                    : `Request Additional Information for ${decisionOfferId}`}
              </h3>
              <textarea
                required={decisionMode === 'reject' || decisionMode === 'info'}
                rows={2}
                value={decisionReason}
                onChange={(e) => setDecisionReason(e.target.value)}
                placeholder={
                  decisionMode === 'reject'
                    ? 'Mandatory explanation for rejecting this offer...'
                    : 'Enter verification notes or requested documentation...'
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-emerald-700 cursor-pointer"
                >
                  Confirm Decision
                </button>
                <button
                  type="button"
                  onClick={() => { setDecisionMode(null); setDecisionOfferId(''); setDecisionReason(''); }}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {consentOffer && (
            <form onSubmit={handleSendConsentRequest} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                Request Compensation Consent from {consentOffer.candidateName} ({consentOffer.offerId})
              </h3>
              <input
                type="text"
                required
                value={consentReason}
                onChange={(e) => setConsentReason(e.target.value)}
                placeholder="Purpose for viewing verified compensation (e.g., Competing offer parity verification)"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
                >
                  Send Consent Request
                </button>
                <button
                  type="button"
                  onClick={() => setConsentOffer(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {offers.filter((o) => activeTab === 'verification' || o.verificationStatus === 'Verified').length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No offers in this queue yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">Offer &amp; Candidate</th>
                      <th className="py-3 px-4">Company &amp; Role</th>
                      <th className="py-3 px-4">AI &amp; Duplicate</th>
                      <th className="py-3 px-4">Verification</th>
                      <th className="py-3 px-4">Compensation</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {offers
                      .filter((o) => activeTab === 'verification' || o.verificationStatus === 'Verified')
                      .map((o) => {
                        const authorizedComp = compMap[o.offerId];
                        return (
                          <tr key={o.offerId} className="hover:bg-slate-50">
                            <td className="py-3 px-4">
                              <p className="font-mono text-xs font-semibold text-slate-900">{o.offerId}</p>
                              <p className="text-xs text-slate-700">{o.candidateName}</p>
                              {o.candidateEmail && (
                                <p className="text-[11px] font-mono text-slate-500">{o.candidateEmail}</p>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-slate-900">{o.companyName}</p>
                              <p className="text-xs text-slate-500">{o.jobRole}</p>
                            </td>
                            <td className="py-3 px-4 space-y-1">
                              <StatusBadge status={o.aiRiskLevel} />
                              {o.duplicateFlag && <p className="text-[11px] font-semibold text-amber-700">Duplicate Flag</p>}
                            </td>
                            <td className="py-3 px-4">
                              <StatusBadge status={o.verificationStatus} />
                            </td>
                            <td className="py-3 px-4">
                              {authorizedComp ? (
                                <div className="font-mono tabular-nums text-xs">
                                  <p className="font-semibold text-emerald-700">{formatCurrency(authorizedComp.ctc, authorizedComp.currency)}</p>
                                  <p className="text-slate-500">Fixed: {formatCurrency(authorizedComp.fixedSalary, authorizedComp.currency)}</p>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!isApproved || !o.candidateId}
                                  onClick={() => setConsentOffer(o)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 disabled:opacity-50 cursor-pointer"
                                >
                                  <Lock className="w-3 h-3" />
                                  <span>Request Consent</span>
                                </button>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setAiReviewOffer(o)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 cursor-pointer"
                                  title="Review offer letter with Gemini AI"
                                >
                                  <Bot className="w-3.5 h-3.5" />
                                  <span>AI Review</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSelectedOffer(o)}
                                  className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 cursor-pointer"
                                >
                                  Inspect
                                </button>
                                {isApproved && o.verificationStatus === 'Pending Verification' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => { setDecisionOfferId(o.offerId); setDecisionMode('verify'); }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 cursor-pointer"
                                      title="Accept & Verify Offer"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>Accept</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => { setDecisionOfferId(o.offerId); setDecisionMode('reject'); }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 cursor-pointer"
                                      title="Reject Offer"
                                    >
                                      <XCircle className="w-3.5 h-3.5" />
                                      <span>Reject</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => { setDecisionOfferId(o.offerId); setDecisionMode('info'); }}
                                      className="p-1.5 text-amber-700 bg-amber-50 border border-amber-200 rounded-md hover:bg-amber-100 cursor-pointer"
                                      title="Request Additional Evidence"
                                    >
                                      <MessageSquarePlus className="w-4 h-4" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'consent' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-bold text-slate-900">Sent Compensation Consent Requests</h2>
          </div>
          {consents.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No consent requests sent yet. Open Offer Verification to request candidate consent.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {consents.map((c) => {
                const comp = compMap[c.offerId];
                return (
                  <div key={c.consentId} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-slate-900">{c.candidateName}</span>
                        <span className="font-mono text-slate-500">{c.offerId}</span>
                        <StatusBadge status={c.status} />
                      </div>
                      <p className="text-slate-600">{c.offerRole} at {c.companyName}</p>
                      <p className="text-slate-500">Reason: {c.reason} · Sent {formatTimestamp(c.requestedAt)}</p>
                    </div>
                    {c.status === 'Approved' && comp ? (
                      <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg font-mono tabular-nums text-right">
                        <p className="font-bold text-emerald-900">CTC: {formatCurrency(comp.ctc, comp.currency)}</p>
                        <p className="text-emerald-800">
                          Fixed: {formatCurrency(comp.fixedSalary, comp.currency)} · Var: {formatCurrency(comp.variableSalary, comp.currency)}
                        </p>
                      </div>
                    ) : (
                      <ConsentLockedBadge />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'fraud' && (
        <div className="space-y-6">
          <FraudReportForm account={account} />
          {fraudReports.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <h3 className="text-base font-bold text-slate-900">Your Fraud Reports</h3>
              {fraudReports.map((r) => (
                <div key={r.reportId} className="p-3 border border-slate-200 rounded-lg flex items-center justify-between text-xs">
                  <span><strong className="font-mono">{r.reportId}</strong> · {r.reportedEntityName}</span>
                  <StatusBadge status={r.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'notifications' && (
        <NotificationsPanel
          notifications={notifications}
          isDemo={isDemo}
          onNavigate={async (type, id) => {
            const t = (type || '').toLowerCase();
            if ((t === 'offer' || id?.startsWith('OFR')) && id) {
              let found = offers.find((o) => o.offerId === id);
              if (!found) {
                found = (await readDoc<OfferRecord>(isDemo, 'offers', id).catch(() => null)) || undefined;
              }
              if (found) {
                setSelectedOffer(found);
              }
              setActiveTab('verification');
            } else if (t === 'consent') {
              setActiveTab('consent');
            } else if (t === 'fraudreport' || t === 'fraud_report') {
              setActiveTab('fraud');
            } else {
              setActiveTab('org');
            }
          }}
        />
      )}

      {activeTab === 'org' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">HR Organization Profile</h2>
              <StatusBadge status={hrApp?.verificationStatus || account.accountStatus} />
            </div>
            <dl className="grid grid-cols-2 gap-y-2 text-sm pt-2 border-t border-slate-200">
              <dt className="text-slate-500">Full Name</dt>
              <dd className="font-medium text-slate-900">{account.displayName}</dd>
              <dt className="text-slate-500">Work Email</dt>
              <dd className="font-mono text-xs text-slate-700">{account.email}</dd>
              <dt className="text-slate-500">Company</dt>
              <dd className="font-medium text-slate-900">{hrApp?.companyName || account.organizationName || '—'}</dd>
              <dt className="text-slate-500">Designation</dt>
              <dd className="text-slate-900">{hrApp?.designation || account.designation || '—'}</dd>
            </dl>
          </div>
          <BlacklistAppealSection account={account} />
        </div>
      )}

      {selectedOffer && (
        <OfferDetailModal
          offer={selectedOffer}
          viewerRole="hr"
          viewerUid={account.uid}
          onClose={() => setSelectedOffer(null)}
          onRunAiReview={(o) => {
            setSelectedOffer(null);
            setAiReviewOffer(o);
          }}
        />
      )}

      {aiReviewOffer && (
        <AiOfferReviewModal
          offer={aiReviewOffer}
          reviewerRole="hr"
          reviewerUid={account.uid}
          canPersistDecision={isApproved}
          onClose={() => setAiReviewOffer(null)}
          onUseDecisionNote={(mode, note) => {
            setDecisionOfferId(aiReviewOffer.offerId);
            setDecisionMode(mode);
            setDecisionReason(note);
            setActiveTab('verification');
            setAiReviewOffer(null);
          }}
        />
      )}
    </DashboardShell>
  );
}
