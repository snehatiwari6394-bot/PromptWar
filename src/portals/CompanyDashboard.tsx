import React, { useEffect, useMemo, useState } from 'react';
import { serverTimestamp } from 'firebase/firestore';
import {
  LayoutDashboard,
  Building2,
  FilePlus2,
  Briefcase,
  ShieldCheck,
  Users,
  UserCheck,
  Bell,
  BarChart3,
  CheckCircle2,
  XCircle,
  FileText,
  Bot,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { handleFirestoreError, OperationType } from '../lib/firebase';
import {
  patchRecord,
  readCol,
  readDoc,
  resolveDemoFlag,
  subscribeCol,
  uploadOfferDocumentDual,
  writeRecord,
} from '../lib/dataLayer';
import {
  CandidateDirectoryEntry,
  HrApplication,
  NotificationItem,
  OfferCompensation,
  OfferEmploymentStatus,
  OfferRecord,
  Organization,
  UserAccount,
} from '../types/offertrust';
import {
  formatCurrency,
  makeId,
  recordVerificationHistory,
  sendNotification,
  writeAuditLog,
} from '../lib/audit';
import { DashboardShell, NavItem } from '../components/DashboardShell';
import { StatusBadge } from '../components/StatusBadge';
import { OfferDetailModal } from '../components/OfferDetailModal';
import { NotificationsPanel } from '../components/NotificationsPanel';
import { BlacklistAppealSection } from '../components/BlacklistAppealSection';
import { AiOfferReviewModal } from '../components/AiOfferReviewModal';
import { createOfferLetterPdf, fileToDataUrl } from '../lib/offerPdf';

interface CompanyDashboardProps {
  account: UserAccount;
  onLogout: () => void;
}

export function CompanyDashboard({ account, onLogout }: CompanyDashboardProps) {
  const isDemo = resolveDemoFlag(account.isDemoData || account.uid.startsWith('DEMO_'));
  const [activeTab, setActiveTab] = useState('overview');
  const [org, setOrg] = useState<Organization | null>(null);
  const [offers, setOffers] = useState<OfferRecord[]>([]);
  const [compMap, setCompMap] = useState<Record<string, OfferCompensation>>({});
  const [hrs, setHrs] = useState<HrApplication[]>([]);
  const [candidates, setCandidates] = useState<CandidateDirectoryEntry[]>([]);
  const [demoCandEmailMap, setDemoCandEmailMap] = useState<Record<string, string>>({});
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [selectedOffer, setSelectedOffer] = useState<OfferRecord | null>(null);
  const [selectedHrDetails, setSelectedHrDetails] = useState<HrApplication | null>(null);
  const [selectedCandidateDetails, setSelectedCandidateDetails] = useState<CandidateDirectoryEntry | null>(null);
  const [aiReviewOffer, setAiReviewOffer] = useState<OfferRecord | null>(null);

  // Issue Offer Form
  const [selectedCandidateUid, setSelectedCandidateUid] = useState('');
  const [candEmail, setCandEmail] = useState('');
  const [candName, setCandName] = useState('');
  const [jobRole, setJobRole] = useState('');
  const [department, setDepartment] = useState('');
  const [location, setLocation] = useState('');
  const [ctc, setCtc] = useState('');
  const [fixedSalary, setFixedSalary] = useState('');
  const [variableSalary, setVariableSalary] = useState('');
  const [offerDate, setOfferDate] = useState('');
  const [joiningDate, setJoiningDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [assignedHrUid, setAssignedHrUid] = useState('');
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [issuing, setIssuing] = useState(false);
  const [issueError, setIssueError] = useState('');
  const [issueSuccess, setIssueSuccess] = useState('');

  // Company Confirmation Reject Modal State
  const [rejectOfferId, setRejectOfferId] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  useEffect(() => {
    const u1 = subscribeCol<Organization>(
      isDemo,
      'organizations',
      [{ field: 'ownerUid', op: '==', value: account.uid }],
      (list) => setOrg(list[0] || null),
      (err) => handleFirestoreError(err, OperationType.LIST, 'organizations'),
    );

    const u2 = subscribeCol<OfferRecord>(
      isDemo,
      'offers',
      [{ field: 'companyOwnerUid', op: '==', value: account.uid }],
      setOffers,
      (err) => handleFirestoreError(err, OperationType.LIST, 'offers'),
    );

    const u3 = subscribeCol<OfferCompensation>(
      isDemo,
      'offerCompensations',
      [{ field: 'companyOwnerUid', op: '==', value: account.uid }],
      (list) => {
        const next: Record<string, OfferCompensation> = {};
        list.forEach((data) => {
          next[data.offerId] = data;
        });
        setCompMap(next);
      },
      () => {},
    );

    const u4 = subscribeCol<HrApplication>(
      isDemo,
      'hrApplications',
      [{ field: 'companyOwnerUid', op: '==', value: account.uid }],
      (list) => {
        setHrs((prev) => {
          const map = new Map<string, HrApplication>();
          prev.filter((h) => h.companyOwnerUid !== account.uid).forEach((h) => map.set(h.uid, h));
          list.forEach((h) => map.set(h.uid, h));
          return Array.from(map.values());
        });
      },
      () => {},
    );

    const u5 = subscribeCol<CandidateDirectoryEntry>(
      isDemo,
      'candidateDirectory',
      [{ field: 'allowHrSearch', op: '==', value: true }],
      setCandidates,
      () => {},
    );

    const u6 = subscribeCol<NotificationItem>(
      isDemo,
      'notifications',
      [{ field: 'recipientUid', op: '==', value: account.uid }],
      setNotifications,
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications'),
    );

    if (isDemo) {
      readCol<UserAccount>(true, 'users', [{ field: 'role', op: '==', value: 'candidate' }])
        .then((list) => {
          const map: Record<string, string> = {};
          list.forEach((u) => {
            map[u.uid] = u.email;
          });
          setDemoCandEmailMap(map);
        })
        .catch(() => {});
    } else {
      setDemoCandEmailMap({});
    }

    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
      u6();
    };
  }, [account.uid, isDemo]);

  // Also merge HR applications linked via organizationId in Demo Mode
  useEffect(() => {
    if (!isDemo || !org?.orgId) return;
    const unsub = subscribeCol<HrApplication>(
      true,
      'hrApplications',
      [{ field: 'organizationId', op: '==', value: org.orgId }],
      (list) => {
        setHrs((prev) => {
          const map = new Map<string, HrApplication>();
          prev.forEach((h) => map.set(h.uid, h));
          list.forEach((h) => map.set(h.uid, h));
          return Array.from(map.values());
        });
      },
      () => {},
    );
    return () => unsub();
  }, [isDemo, org?.orgId]);

  const isVerifiedCompany =
    org?.verificationStatus === 'Verified' ||
    (!org && account.accountStatus === 'active');
  const issuedOffers = useMemo(() => offers.filter((o) => o.sourceType === 'company_issued'), [offers]);
  const verificationQueue = useMemo(
    () => offers.filter((o) => o.sourceType === 'candidate_uploaded' && o.verificationStatus === 'Pending Verification'),
    [offers],
  );
  const pendingHrsCount = hrs.filter((h) => h.verificationStatus === 'Pending').length;
  const pendingCandidatesCount = candidates.filter((c) => (c.verificationStatus || 'Pending') === 'Pending').length;
  const unreadCount = notifications.filter((n) => !n.read).length;

  const statusChartData = useMemo(() => {
    const counts: Record<string, number> = { Offered: 0, Accepted: 0, Declined: 0, Withdrawn: 0, Joined: 0 };
    issuedOffers.forEach((o) => {
      counts[o.employmentStatus] = (counts[o.employmentStatus] || 0) + 1;
    });
    return Object.entries(counts).map(([status, count]) => ({ status, count }));
  }, [issuedOffers]);

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'profile', label: 'Company Profile', icon: Building2 },
    { id: 'issue', label: 'Issue New Offer', icon: FilePlus2 },
    { id: 'issued', label: 'Issued Offers', icon: Briefcase, badge: issuedOffers.length },
    { id: 'requests', label: 'Verification Requests', icon: ShieldCheck, badge: verificationQueue.length },
    { id: 'hrs', label: 'HR Management', icon: Users, badge: pendingHrsCount || hrs.length },
    { id: 'candidates', label: 'Candidates & Approvals', icon: UserCheck, badge: pendingCandidatesCount },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  ];

  async function handleIssueOffer(e: React.FormEvent) {
    e.preventDefault();
    setIssueError('');
    setIssueSuccess('');
    if (!isVerifiedCompany || !org) {
      setIssueError('Only Administrator-verified companies can issue official verified offers.');
      return;
    }

    setIssuing(true);
    const ts = isDemo ? new Date().toISOString() : serverTimestamp();
    try {
      const offerId = makeId('OFR');
      let docId = '';
      let sha256 = '';
      let fileName = '';
      let sizeBytes = 0;

      const officialPdf = pdfFile || createOfferLetterPdf({
        companyName: org.name,
        candidateName: candName.trim(),
        candidateEmail: candEmail.trim().toLowerCase(),
        jobRole: jobRole.trim(),
        department: department.trim(),
        location: location.trim(),
        ctc,
        fixedSalary,
        variableSalary,
        offerDate,
        joiningDate,
        employmentType: 'Full-time',
        offerId,
      });
      if (officialPdf.type !== 'application/pdf') throw new Error('Offer letter must be a PDF file.');
      {
        const uploaded = await uploadOfferDocumentDual(isDemo, {
          file: officialPdf,
          offerId,
          candidateId: selectedCandidateUid,
          candidateEmail: candEmail.trim().toLowerCase(),
          companyOwnerUid: account.uid,
        });
        docId = uploaded.docId;
        sha256 = uploaded.sha256;
        fileName = uploaded.fileName;
        sizeBytes = uploaded.sizeBytes;
      }

      const demoPdfDataUrl = isDemo ? await fileToDataUrl(officialPdf) : undefined;
      const reviewerUids = assignedHrUid ? [assignedHrUid] : [];
      await writeRecord(isDemo, 'offers', offerId, {
        offerId,
        ...(selectedCandidateUid ? { candidateId: selectedCandidateUid } : {}),
        candidateEmail: candEmail.trim().toLowerCase(),
        candidateName: candName.trim(),
        companyId: org.orgId,
        companyOwnerUid: account.uid,
        companyName: org.name,
        ...(assignedHrUid ? { assignedHrUid } : {}),
        reviewerUids,
        jobRole: jobRole.trim(),
        ...(department.trim() ? { department: department.trim() } : {}),
        ...(location.trim() ? { location: location.trim() } : {}),
        offerDate,
        ...(joiningDate ? { joiningDate } : {}),
        ...(expiryDate ? { expiryDate } : {}),
        sourceType: 'company_issued',
        verificationStatus: 'Verified',
        employmentStatus: 'Offered',
        signatureCheckStatus: 'Company Confirmed',
        companyConfirmed: true,
        aiRiskLevel: 'Low',
        duplicateFlag: false,
        ...(sha256 ? { documentSha256: sha256 } : {}),
        ...(isDemo ? { isDemoData: true } : {}),
        createdByUid: account.uid,
        createdAt: ts,
        updatedAt: ts,
      });

      await writeRecord(isDemo, 'offerCompensations', offerId, {
        offerId,
        ...(selectedCandidateUid ? { candidateId: selectedCandidateUid } : {}),
        candidateEmail: candEmail.trim().toLowerCase(),
        companyOwnerUid: account.uid,
        grantedHrUids: [],
        currency: 'INR',
        ctc: Number(ctc),
        fixedSalary: Number(fixedSalary),
        variableSalary: Number(variableSalary),
        ...(docId ? { documentId: docId, documentFileName: fileName } : {}),
        ...(demoPdfDataUrl ? { demoPdfDataUrl } : {}),
        ...(isDemo ? { isDemoData: true } : {}),
        updatedAt: ts,
      });

      if (docId) {
        await writeRecord(isDemo, 'offerDocuments', docId, {
          docId,
          offerId,
          ownerUid: account.uid,
          ...(selectedCandidateUid ? { candidateId: selectedCandidateUid } : {}),
          candidateEmail: candEmail.trim().toLowerCase(),
          companyOwnerUid: account.uid,
          grantedHrUids: [],
          fileName,
          mimeType: 'application/pdf',
          sizeBytes,
          sha256,
          storageMode: isDemo ? 'demo_client_metadata' : 'server_private_vault',
          createdAt: ts,
        });
      }

      await recordVerificationHistory({
        offerId,
        candidateId: selectedCandidateUid || undefined,
        companyOwnerUid: account.uid,
        assignedHrUid: assignedHrUid || undefined,
        reviewerUids,
        actorUid: account.uid,
        actorRole: 'company',
        actorName: org.name,
        action: 'Official Offer Issued',
        newStatus: 'Verified',
        reason: `Issued directly by verified employer ${org.name}.`,
      });

      if (selectedCandidateUid) {
        await sendNotification({
          recipientUid: selectedCandidateUid,
          recipientRole: 'candidate',
          title: `New Official Offer from ${org.name}`,
          message: `You received a verified offer for ${jobRole.trim()} (${offerId}). Open My Offers to review and respond.`,
          type: 'offer_issued',
          relatedEntityType: 'offer',
          relatedEntityId: offerId,
        });
      }
      if (assignedHrUid) {
        await sendNotification({
          recipientUid: assignedHrUid,
          recipientRole: 'hr',
          title: 'New Company Offer Issued',
          message: `${org.name} issued an official offer to ${candName.trim()} for ${jobRole.trim()} (${offerId}). The generated PDF is attached to the candidate offer record.`,
          type: 'company_offer_issued',
          relatedEntityType: 'offer',
          relatedEntityId: offerId,
        });
      }

      await writeAuditLog({
        actorUid: account.uid,
        actorRole: 'company',
        actorEmail: account.email,
        action: 'ISSUE_OFFICIAL_OFFER',
        targetCollection: 'offers',
        targetId: offerId,
        newStatus: 'Verified',
      });

      setIssueSuccess(`Official verified offer ${offerId} issued to ${candName.trim()} (${candEmail.trim()}).`);
      setSelectedCandidateUid('');
      setCandEmail('');
      setCandName('');
      setJobRole('');
      setDepartment('');
      setLocation('');
      setCtc('');
      setFixedSalary('');
      setVariableSalary('');
      setOfferDate('');
      setJoiningDate('');
      setExpiryDate('');
      setPdfFile(null);
    } catch (err) {
      setIssueError(err instanceof Error ? err.message : 'Failed to issue offer.');
    } finally {
      setIssuing(false);
    }
  }

  async function handleConfirmUploadedOffer(offer: OfferRecord) {
    if (!isVerifiedCompany || !org) return;
    const ts = isDemo ? new Date().toISOString() : serverTimestamp();
    try {
      await patchRecord(isDemo, 'offers', offer.offerId, {
        companyConfirmed: true,
        signatureCheckStatus: 'Company Confirmed',
        verificationStatus: 'Verified',
        updatedAt: ts,
      });
      await recordVerificationHistory({
        offerId: offer.offerId,
        candidateId: offer.candidateId,
        companyOwnerUid: account.uid,
        actorUid: account.uid,
        actorRole: 'company',
        actorName: org.name,
        action: 'Company Confirmed Authenticity',
        previousStatus: offer.verificationStatus,
        newStatus: 'Verified',
        reason: `Confirmed against official ${org.name} recruitment records.`,
      });
      if (offer.candidateId) {
        await sendNotification({
          recipientUid: offer.candidateId,
          recipientRole: 'candidate',
          title: 'Offer Confirmed & Verified',
          message: `${org.name} confirmed authenticity for offer ${offer.offerId}.`,
          type: 'offer_verified',
          relatedEntityType: 'offer',
          relatedEntityId: offer.offerId,
        });
      }
      await writeAuditLog({
        actorUid: account.uid,
        actorRole: 'company',
        actorEmail: account.email,
        action: 'COMPANY_CONFIRM_OFFER',
        targetCollection: 'offers',
        targetId: offer.offerId,
        previousStatus: offer.verificationStatus,
        newStatus: 'Verified',
      });
      setActionMsg(`Confirmed offer ${offer.offerId} as Verified.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `offers/${offer.offerId}`);
    }
  }

  async function handleRejectUploadedOffer(e: React.FormEvent) {
    e.preventDefault();
    const target = offers.find((o) => o.offerId === rejectOfferId);
    if (!target || !org) return;
    const ts = isDemo ? new Date().toISOString() : serverTimestamp();
    try {
      await patchRecord(isDemo, 'offers', target.offerId, {
        companyConfirmed: false,
        verificationStatus: 'Rejected',
        rejectionReason: rejectReason.trim(),
        updatedAt: ts,
      });
      await recordVerificationHistory({
        offerId: target.offerId,
        candidateId: target.candidateId,
        companyOwnerUid: account.uid,
        actorUid: account.uid,
        actorRole: 'company',
        actorName: org.name,
        action: 'Company Rejected Authenticity',
        previousStatus: target.verificationStatus,
        newStatus: 'Rejected',
        reason: rejectReason.trim(),
      });
      if (target.candidateId) {
        await sendNotification({
          recipientUid: target.candidateId,
          recipientRole: 'candidate',
          title: 'Offer Rejected by Company',
          message: `${org.name} rejected offer ${target.offerId}: ${rejectReason.trim()}`,
          type: 'offer_rejected',
          relatedEntityType: 'offer',
          relatedEntityId: target.offerId,
        });
      }
      await writeAuditLog({
        actorUid: account.uid,
        actorRole: 'company',
        actorEmail: account.email,
        action: 'COMPANY_REJECT_OFFER',
        targetCollection: 'offers',
        targetId: target.offerId,
        previousStatus: target.verificationStatus,
        newStatus: 'Rejected',
        reason: rejectReason.trim(),
      });
      setActionMsg(`Offer ${target.offerId} rejected.`);
      setRejectOfferId('');
      setRejectReason('');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `offers/${target.offerId}`);
    }
  }

  async function handleEmploymentUpdate(offer: OfferRecord, nextStatus: OfferEmploymentStatus) {
    const ts = isDemo ? new Date().toISOString() : serverTimestamp();
    try {
      await patchRecord(isDemo, 'offers', offer.offerId, {
        employmentStatus: nextStatus,
        updatedAt: ts,
      });
      if (offer.candidateId) {
        await sendNotification({
          recipientUid: offer.candidateId,
          recipientRole: 'candidate',
          title: `Offer Status Updated to ${nextStatus}`,
          message: `${org?.name || account.displayName} updated offer ${offer.offerId} to ${nextStatus}.`,
          type: 'offer_status_changed',
          relatedEntityType: 'offer',
          relatedEntityId: offer.offerId,
        });
      }
      if (offer.assignedHrUid && ['Accepted', 'Declined'].includes(nextStatus)) {
        await sendNotification({
          recipientUid: offer.assignedHrUid,
          recipientRole: 'hr',
          title: `Company Final Decision: ${nextStatus}`,
          message: `${org?.name || account.displayName} has ${nextStatus === 'Accepted' ? 'selected' : 'rejected'} candidate ${offer.candidateName} for ${offer.jobRole}. Offer: ${offer.offerId}.`,
          type: 'company_final_candidate_decision',
          relatedEntityType: 'offer',
          relatedEntityId: offer.offerId,
        });
      }
      await writeAuditLog({
        actorUid: account.uid,
        actorRole: 'company',
        actorEmail: account.email,
        action: 'COMPANY_UPDATE_EMPLOYMENT_STATUS',
        targetCollection: 'offers',
        targetId: offer.offerId,
        previousStatus: offer.employmentStatus,
        newStatus: nextStatus,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `offers/${offer.offerId}`);
    }
  }

  async function handleHrApproval(hr: HrApplication, nextStatus: 'Verified' | 'Rejected' | 'Suspended') {
    if (!isVerifiedCompany) return;
    const ts = isDemo ? new Date().toISOString() : serverTimestamp();
    try {
      await patchRecord(isDemo, 'hrApplications', hr.uid, {
        verificationStatus: nextStatus,
        reviewedByUid: account.uid,
        reviewReason: `${nextStatus} by ${org?.name || account.displayName}.`,
        updatedAt: ts,
      });
      await patchRecord(isDemo, 'hrDirectory', hr.uid, {
        verificationStatus: nextStatus,
        updatedAt: ts,
      });
      await patchRecord(isDemo, 'users', hr.uid, {
        accountStatus: nextStatus === 'Verified' ? 'active' : nextStatus === 'Rejected' ? 'rejected' : 'suspended',
        updatedAt: ts,
      });
      await sendNotification({
        recipientUid: hr.uid,
        recipientRole: 'hr',
        title: `HR Verification: ${nextStatus}`,
        message: `${org?.name || account.displayName} updated your HR verification status to ${nextStatus}.`,
        type: 'hr_verification_updated',
        relatedEntityType: 'hr',
        relatedEntityId: hr.uid,
      });
      await writeAuditLog({
        actorUid: account.uid,
        actorRole: 'company',
        actorEmail: account.email,
        action: `COMPANY_HR_${nextStatus.toUpperCase()}`,
        targetCollection: 'hrApplications',
        targetId: hr.uid,
        previousStatus: hr.verificationStatus,
        newStatus: nextStatus,
      });
      setActionMsg(`Employee / HR ${hr.fullName} updated to ${nextStatus}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `hrApplications/${hr.uid}`);
    }
  }

  async function handleCandidateApproval(cand: CandidateDirectoryEntry, nextStatus: 'Verified' | 'Rejected') {
    if (!isVerifiedCompany) return;
    const ts = isDemo ? new Date().toISOString() : serverTimestamp();
    const reviewerName = org?.name || account.displayName;
    const note =
      nextStatus === 'Verified'
        ? `Candidate profile accepted by company ${reviewerName}.`
        : `Candidate profile rejected by company ${reviewerName}.`;
    try {
      await patchRecord(isDemo, 'candidateDirectory', cand.uid, {
        verificationStatus: nextStatus,
        reviewedByUid: account.uid,
        reviewedByName: reviewerName,
        reviewedByRole: 'company',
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
      await writeAuditLog({
        actorUid: account.uid,
        actorRole: 'company',
        actorEmail: account.email,
        action: `COMPANY_CANDIDATE_${nextStatus.toUpperCase()}`,
        targetCollection: 'candidateDirectory',
        targetId: cand.uid,
        previousStatus: cand.verificationStatus || 'Pending',
        newStatus: nextStatus,
        reason: note,
      });
      setActionMsg(`Candidate ${cand.fullName} updated to ${nextStatus}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `candidateDirectory/${cand.uid}`);
    }
  }

  return (
    <DashboardShell
      portalTitle="Company Portal"
      account={account}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      unreadNotifications={unreadCount}
      onOpenNotifications={() => setActiveTab('notifications')}
      onLogout={onLogout}
    >
      {!isVerifiedCompany && (
        <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
          <strong>Organization Verification Status: {org?.verificationStatus || 'Pending'}.</strong> Only Verified organizations can issue official verified offers or approve HR personnel.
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
            <button type="button" onClick={() => setActiveTab('profile')} className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-emerald-400 hover:shadow-sm">
              <p className="text-xs text-slate-500">Org Verification</p>
              <div className="mt-2"><StatusBadge status={org?.verificationStatus || 'Pending'} /></div>
            </button>
            <button type="button" onClick={() => setActiveTab('issued')} className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-emerald-400 hover:shadow-sm">
              <p className="text-xs text-slate-500">Issued Offers</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{issuedOffers.length}</p>
            </button>
            <button type="button" onClick={() => setActiveTab('requests')} className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-emerald-400 hover:shadow-sm">
              <p className="text-xs text-slate-500">Pending Confirmations</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">{verificationQueue.length}</p>
            </button>
            <button type="button" onClick={() => setActiveTab('hrs')} className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-emerald-400 hover:shadow-sm">
              <p className="text-xs text-slate-500">Linked HR Team</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">{hrs.length}</p>
            </button>
          </div>
          <BlacklistAppealSection account={account} />
        </div>
      )}

      {activeTab === 'profile' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Organization Verification Profile</h2>
              <StatusBadge status={org?.verificationStatus || 'Pending'} />
            </div>
            {org ? (
              <dl className="grid grid-cols-2 gap-y-2.5 text-sm pt-2 border-t border-slate-200">
                <dt className="text-slate-500">Organization Name</dt>
                <dd className="font-semibold text-slate-900">{org.name}</dd>
                <dt className="text-slate-500">Official Email</dt>
                <dd className="font-mono text-xs text-slate-700">{org.officialEmail}</dd>
                <dt className="text-slate-500">Registration ID</dt>
                <dd className="font-mono text-xs text-slate-900">{org.registrationNumber}</dd>
                <dt className="text-slate-500">Industry</dt>
                <dd className="text-slate-900">{org.industry}</dd>
                <dt className="text-slate-500">Contact Person</dt>
                <dd className="text-slate-900">{org.contactPerson}</dd>
                <dt className="text-slate-500">Website</dt>
                <dd className="text-slate-700">{org.website || '—'}</dd>
              </dl>
            ) : (
              <p className="text-sm text-slate-500">Loading organization profile...</p>
            )}
            {org?.verificationReason && (
              <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3">
                <strong>Admin Verification Note:</strong> {org.verificationReason}
              </p>
            )}
          </div>
          <BlacklistAppealSection account={account} />
        </div>
      )}

      {activeTab === 'issue' && (
        <form onSubmit={handleIssueOffer} className="bg-white border border-slate-200 rounded-xl p-6 max-w-3xl space-y-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Issue Official Offer Letter</h2>
            <p className="text-xs text-slate-600 mt-1">
              Issued offers are stored in the shared VERIHIRE ledger, linked directly to the candidate account, and trigger an instant notification.
            </p>
          </div>

          {issueError && <div className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">{issueError}</div>}
          {issueSuccess && <div className="p-3 text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg">{issueSuccess}</div>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Quick-Select Registered Candidate (Optional — or enter Email below)
              </label>
              <select
                value={selectedCandidateUid}
                onChange={(e) => {
                  const uid = e.target.value;
                  setSelectedCandidateUid(uid);
                  const found = candidates.find((c) => c.uid === uid);
                  if (found) {
                    setCandName(found.fullName);
                    if (demoCandEmailMap[found.uid]) {
                      setCandEmail(demoCandEmailMap[found.uid]);
                    }
                  }
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="">-- Enter Candidate Email Manually --</option>
                {candidates.map((c) => (
                  <option key={c.uid} value={c.uid}>
                    {c.fullName} · {c.college} ({c.graduationYear}){c.maskedEmail ? ` · ${c.maskedEmail}` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Candidate Email</label>
              <input
                type="email"
                required
                value={candEmail}
                onChange={(e) => setCandEmail(e.target.value)}
                placeholder="candidate@college.edu"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Candidate Full Name</label>
              <input
                type="text"
                required
                value={candName}
                onChange={(e) => setCandName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Job Role</label>
              <input
                type="text"
                required
                value={jobRole}
                onChange={(e) => setJobRole(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Location</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Bengaluru / Remote"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Assign Company HR (Optional)</label>
              <select
                value={assignedHrUid}
                onChange={(e) => setAssignedHrUid(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="">-- None --</option>
                {hrs.filter((h) => h.verificationStatus === 'Verified').map((h) => (
                  <option key={h.uid} value={h.uid}>{h.fullName} ({h.designation})</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Total CTC (INR)</label>
              <input
                type="number"
                required
                min={0}
                value={ctc}
                onChange={(e) => setCtc(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fixed Compensation</label>
              <input
                type="number"
                required
                min={0}
                value={fixedSalary}
                onChange={(e) => setFixedSalary(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Variable Compensation</label>
              <input
                type="number"
                required
                min={0}
                value={variableSalary}
                onChange={(e) => setVariableSalary(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Offer Date</label>
              <input
                type="date"
                required
                value={offerDate}
                onChange={(e) => setOfferDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Joining Date</label>
              <input
                type="date"
                value={joiningDate}
                onChange={(e) => setJoiningDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Offer Expiry Date</label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Official Offer Letter PDF (Optional – generated automatically if not attached)</label>
            <label className="flex items-center gap-3 px-4 py-3 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50">
              <FileText className="w-4 h-4 text-slate-500" />
              <span className="text-xs text-slate-600">
                {pdfFile ? `${pdfFile.name} (${(pdfFile.size / 1024).toFixed(1)} KB)` : 'Attach official offer PDF'}
              </span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={issuing || !isVerifiedCompany}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
          >
            {issuing ? 'Issuing Official Offer...' : 'Issue Official Verified Offer'}
          </button>
        </form>
      )}

      {activeTab === 'issued' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {issuedOffers.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No offers issued yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Offer ID</th>
                    <th className="py-3 px-4">Candidate</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4 text-right">CTC</th>
                    <th className="py-3 px-4">Verification</th>
                    <th className="py-3 px-4">Employment Status</th>
                    <th className="py-3 px-4 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {issuedOffers.map((o) => {
                    const c = compMap[o.offerId];
                    return (
                      <tr key={o.offerId} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono text-xs">{o.offerId}</td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900">{o.candidateName}</p>
                          <p className="text-xs text-slate-500">{o.candidateEmail}</p>
                        </td>
                        <td className="py-3 px-4 text-slate-700">{o.jobRole}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {c ? formatCurrency(c.ctc, c.currency) : '—'}
                        </td>
                        <td className="py-3 px-4"><StatusBadge status={o.verificationStatus} /></td>
                        <td className="py-3 px-4">
                          <select
                            value={o.employmentStatus}
                            onChange={(e) => handleEmploymentUpdate(o, e.target.value as OfferEmploymentStatus)}
                            className="px-2 py-1 text-xs border border-slate-200 rounded-md bg-white"
                          >
                            <option value="Offered">Offered</option>
                            <option value="Accepted">Accepted</option>
                            <option value="Declined">Declined</option>
                            <option value="Withdrawn">Withdrawn</option>
                            <option value="Joined">Joined</option>
                          </select>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setAiReviewOffer(o)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 cursor-pointer"
                            >
                              <Bot className="w-3.5 h-3.5" />
                              <span>AI Review</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedOffer(o)}
                              className="px-3 py-1 text-xs font-semibold bg-slate-100 rounded-md hover:bg-slate-200 cursor-pointer"
                            >
                              Inspect
                            </button>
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
      )}

      {activeTab === 'requests' && (
        <div className="space-y-4">
          {rejectOfferId && (
            <form onSubmit={handleRejectUploadedOffer} className="bg-white border border-red-200 rounded-xl p-5 space-y-3">
              <p className="text-sm font-bold text-slate-900">Reject Candidate-Uploaded Offer {rejectOfferId}</p>
              <textarea
                required
                minLength={5}
                rows={2}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Mandatory explanation (e.g., Offer reference not found in company HR ledger)"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <div className="flex gap-2">
                <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-red-700 rounded-lg cursor-pointer">
                  Confirm Reject
                </button>
                <button type="button" onClick={() => setRejectOfferId('')} className="px-4 py-2 text-xs font-semibold bg-slate-100 rounded-lg cursor-pointer">
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {verificationQueue.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No candidate-uploaded offers pending company confirmation.
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {verificationQueue.map((o) => (
                  <div key={o.offerId} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="font-mono text-xs text-slate-500">{o.offerId}</p>
                      <p className="font-semibold text-slate-900">{o.candidateName} — {o.jobRole}</p>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={o.aiRiskLevel} />
                        {o.duplicateFlag && <StatusBadge status="Warning" />}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setAiReviewOffer(o)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 cursor-pointer"
                      >
                        <Bot className="w-3.5 h-3.5" />
                        <span>AI Review</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedOffer(o)}
                        className="px-3 py-1.5 text-xs font-semibold bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
                      >
                        Inspect
                      </button>
                      <button
                        type="button"
                        disabled={!isVerifiedCompany}
                        onClick={() => handleConfirmUploadedOffer(o)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Confirm Offer</span>
                      </button>
                      <button
                        type="button"
                        disabled={!isVerifiedCompany}
                        onClick={() => setRejectOfferId(o.offerId)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'hrs' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {hrs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No HR employee accounts currently linked to your organization.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {hrs.map((h) => (
                <div key={h.uid} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-slate-900">{h.fullName}</p>
                      <StatusBadge status={h.verificationStatus} />
                    </div>
                    <p className="text-xs text-slate-600">{h.designation} · <span className="font-mono">{h.workEmail}</span></p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setSelectedHrDetails(h)} className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg">View Details</button>
                  </div>
                  {isVerifiedCompany && (
                    <div className="flex items-center gap-2">
                      {h.verificationStatus !== 'Verified' && (
                        <button
                          type="button"
                          onClick={() => handleHrApproval(h, 'Verified')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Accept Employee</span>
                        </button>
                      )}
                      {h.verificationStatus !== 'Rejected' && (
                        <button
                          type="button"
                          onClick={() => handleHrApproval(h, 'Rejected')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'candidates' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Candidate Approvals</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Both verified Companies and HR partners can accept or reject registered candidate profiles.
              </p>
            </div>
          </div>
          {candidates.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No searchable candidates registered yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {candidates.map((c) => {
                const candStatus = c.verificationStatus || 'Pending';
                return (
                  <div key={c.uid} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-slate-900">{c.fullName}</p>
                        <StatusBadge status={candStatus} />
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {c.college} · {c.department} ({c.graduationYear})
                        {c.maskedEmail ? ` · ${c.maskedEmail}` : ''}
                      </p>
                      {c.reviewedByName && (
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Last reviewed by {c.reviewedByName} ({c.reviewedByRole || 'reviewer'})
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => setSelectedCandidateDetails(c)} className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg">View Details</button>
                    </div>
                    {isVerifiedCompany && (
                      <div className="flex items-center gap-2">
                        {candStatus !== 'Verified' && (
                          <button
                            type="button"
                            onClick={() => handleCandidateApproval(c, 'Verified')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Accept Candidate</span>
                          </button>
                        )}
                        {candStatus !== 'Rejected' && (
                          <button
                            type="button"
                            onClick={() => handleCandidateApproval(c, 'Rejected')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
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
              let target = offers.find((o) => o.offerId === id);
              if (!target) {
                target = (await readDoc<OfferRecord>(isDemo, 'offers', id).catch(() => null)) || undefined;
              }
              if (target) {
                setSelectedOffer(target);
                setActiveTab(target.sourceType === 'candidate_uploaded' ? 'requests' : 'issued');
              } else {
                setActiveTab('issued');
              }
            } else if (t === 'hr') {
              setActiveTab('hrs');
            } else {
              setActiveTab('profile');
            }
          }}
        />
      )}

      {activeTab === 'analytics' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Issued Offers by Employment Status</h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="status" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="count" fill="#059669" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {selectedOffer && (
        <OfferDetailModal
          offer={selectedOffer}
          viewerRole="company"
          viewerUid={account.uid}
          onClose={() => setSelectedOffer(null)}
          onRunAiReview={(o) => {
            setSelectedOffer(null);
            setAiReviewOffer(o);
          }}
        />
      )}

      {selectedHrDetails && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-xl max-h-[85vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between"><h2 className="text-lg font-bold">HR Details</h2><button type="button" onClick={() => setSelectedHrDetails(null)} className="px-3 py-1.5 text-xs bg-slate-100 rounded-lg">Close</button></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div><p className="text-xs text-slate-500">Name</p><p className="font-semibold">{selectedHrDetails.fullName}</p></div>
              <div><p className="text-xs text-slate-500">Work Email</p><p className="font-semibold break-all">{selectedHrDetails.workEmail}</p></div>
              <div><p className="text-xs text-slate-500">Company</p><p className="font-semibold">{selectedHrDetails.companyName}</p></div>
              <div><p className="text-xs text-slate-500">Designation</p><p className="font-semibold">{selectedHrDetails.designation}</p></div>
              <div><p className="text-xs text-slate-500">Contact</p><p className="font-semibold">{selectedHrDetails.workContact || 'Not provided'}</p></div>
              <div><p className="text-xs text-slate-500">Status</p><StatusBadge status={selectedHrDetails.verificationStatus} /></div>
            </div>
            <h3 className="font-semibold text-sm">Candidates assigned to this HR</h3>
            <div className="border border-slate-200 rounded-lg divide-y">
              {offers.filter((o) => o.assignedHrUid === selectedHrDetails.uid).length === 0 ? <p className="p-3 text-sm text-slate-500">No candidates assigned yet.</p> : offers.filter((o) => o.assignedHrUid === selectedHrDetails.uid).map((o) => <div key={o.offerId} className="p-3 flex justify-between gap-2"><span className="text-sm">{o.candidateName} · {o.jobRole}</span><StatusBadge status={o.verificationStatus} /></div>)}
            </div>
          </div>
        </div>
      )}
      {selectedCandidateDetails && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between"><h2 className="text-lg font-bold">Candidate Details</h2><button type="button" onClick={() => setSelectedCandidateDetails(null)} className="px-3 py-1.5 text-xs bg-slate-100 rounded-lg">Close</button></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div><p className="text-xs text-slate-500">Name</p><p className="font-semibold">{selectedCandidateDetails.fullName}</p></div>
              <div><p className="text-xs text-slate-500">Email</p><p className="font-semibold">{selectedCandidateDetails.maskedEmail || demoCandEmailMap[selectedCandidateDetails.uid] || 'Private'}</p></div>
              <div><p className="text-xs text-slate-500">College</p><p className="font-semibold">{selectedCandidateDetails.college}</p></div>
              <div><p className="text-xs text-slate-500">Department</p><p className="font-semibold">{selectedCandidateDetails.department}</p></div>
              <div><p className="text-xs text-slate-500">Graduation Year</p><p className="font-semibold">{selectedCandidateDetails.graduationYear}</p></div>
              <div><p className="text-xs text-slate-500">Verification</p><StatusBadge status={selectedCandidateDetails.verificationStatus || 'Pending'} /></div>
            </div>
            <p className="text-xs text-slate-500">Associated offers: {offers.filter((o) => o.candidateId === selectedCandidateDetails.uid).length}</p>
          </div>
        </div>
      )}
      {aiReviewOffer && (
        <AiOfferReviewModal
          offer={aiReviewOffer}
          reviewerRole="company"
          reviewerUid={account.uid}
          canPersistDecision={isVerifiedCompany}
          onClose={() => setAiReviewOffer(null)}
          onUseDecisionNote={(mode, note) => {
            if (mode === 'verify') {
              handleConfirmUploadedOffer(aiReviewOffer);
            } else {
              setRejectOfferId(aiReviewOffer.offerId);
              setRejectReason(note);
              setActiveTab('requests');
            }
            setAiReviewOffer(null);
          }}
        />
      )}
    </DashboardShell>
  );
}
