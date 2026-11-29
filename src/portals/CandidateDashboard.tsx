import React, { useEffect, useMemo, useState } from 'react';
import {
  doc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import {
  LayoutDashboard,
  User,
  Briefcase,
  Upload,
  ShieldCheck,
  Lock,
  Bell,
  AlertTriangle,
  Settings,
  Search,
  CheckCircle2,
  XCircle,
  Ban,
  Bot,
  FileText,
} from 'lucide-react';
import { db, apiFetch, handleFirestoreError, OperationType } from '../lib/firebase';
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
  CandidateProfile,
  ConsentRequest,
  FraudReport,
  HrDirectoryEntry,
  NotificationItem,
  OfferCompensation,
  OfferEmploymentStatus,
  OfferRecord,
  Organization,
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
import { StatusBadge } from '../components/StatusBadge';
import { OfferDetailModal } from '../components/OfferDetailModal';
import { AiOfferReviewModal } from '../components/AiOfferReviewModal';
import { NotificationsPanel } from '../components/NotificationsPanel';
import { FraudReportForm } from '../components/FraudReportModal';
import { TransparencyExplorer } from '../components/TransparencyExplorer';
import { BlacklistAppealSection } from '../components/BlacklistAppealSection';

interface CandidateDashboardProps {
  account: UserAccount;
  onLogout: () => void;
}

export function CandidateDashboard({ account, onLogout }: CandidateDashboardProps) {
  const isDemo = resolveDemoFlag(account.isDemoData || account.uid.startsWith('DEMO_'));
  const [activeTab, setActiveTab] = useState('overview');
  const [profile, setProfile] = useState<CandidateProfile | null>(null);
  const [candDirEntry, setCandDirEntry] = useState<CandidateDirectoryEntry | null>(null);
  const [offers, setOffers] = useState<OfferRecord[]>([]);
  const [compMap, setCompMap] = useState<Record<string, OfferCompensation>>({});
  const [consents, setConsents] = useState<ConsentRequest[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [fraudReports, setFraudReports] = useState<FraudReport[]>([]);
  const [verifiedOrgs, setVerifiedOrgs] = useState<Organization[]>([]);
  const [verifiedHrs, setVerifiedHrs] = useState<HrDirectoryEntry[]>([]);
  const [selectedOffer, setSelectedOffer] = useState<OfferRecord | null>(null);
  const [aiReviewOffer, setAiReviewOffer] = useState<OfferRecord | null>(null);

  // Filters
  const [offerSearch, setOfferSearch] = useState('');
  const [verificationFilter, setVerificationFilter] = useState('All');

  // Profile Form
  const [editName, setEditName] = useState(account.displayName);
  const [editCollege, setEditCollege] = useState('');
  const [editDept, setEditDept] = useState('');
  const [editGradYear, setEditGradYear] = useState('2026');
  const [editPhone, setEditPhone] = useState('');
  const [allowHrSearch, setAllowHrSearch] = useState(true);
  const [profileMsg, setProfileMsg] = useState('');

  // Upload Offer Form
  const [upCompanyName, setUpCompanyName] = useState('');
  const [upSelectedOrgId, setUpSelectedOrgId] = useState('');
  const [upSelectedHrUid, setUpSelectedHrUid] = useState('');
  const [upJobRole, setUpJobRole] = useState('');
  const [upOfferDate, setUpOfferDate] = useState('');
  const [upJoiningDate, setUpJoiningDate] = useState('');
  const [upCtc, setUpCtc] = useState('');
  const [upFixed, setUpFixed] = useState('');
  const [upVariable, setUpVariable] = useState('');
  const [upFile, setUpFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadResultMsg, setUploadResultMsg] = useState('');

  useEffect(() => {
    readDoc<CandidateProfile>(isDemo, 'candidateProfiles', account.uid)
      .then((p) => {
        if (p) {
          setProfile(p);
          setEditName(p.fullName);
          setEditCollege(p.college);
          setEditDept(p.department);
          setEditGradYear(String(p.graduationYear));
          setEditPhone(p.phone || '');
          setAllowHrSearch(p.allowHrSearch);
        } else {
          setProfile(null);
          setEditName(account.displayName);
          setEditCollege('');
          setEditDept('');
          setEditGradYear('2026');
          setEditPhone('');
          setAllowHrSearch(true);
        }
      })
      .catch((err) => handleFirestoreError(err, OperationType.GET, `candidateProfiles/${account.uid}`));

    const uDir = subscribeCol<CandidateDirectoryEntry>(
      isDemo,
      'candidateDirectory',
      [{ field: 'uid', op: '==', value: account.uid }],
      (list) => setCandDirEntry(list[0] || null),
      () => {},
    );

    const u1 = subscribeCol<OfferRecord>(
      isDemo,
      'offers',
      [{ field: 'candidateId', op: '==', value: account.uid }],
      (list) => {
        setOffers((prev) => {
          const map = new Map<string, OfferRecord>();
          prev.filter((p) => p.candidateId !== account.uid).forEach((p) => map.set(p.offerId, p));
          list.forEach((l) => map.set(l.offerId, l));
          return Array.from(map.values());
        });
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'offers'),
    );

    let u1b = () => {};
    if (account.email) {
      u1b = subscribeCol<OfferRecord>(
        isDemo,
        'offers',
        [{ field: 'candidateEmail', op: '==', value: account.email.toLowerCase() }],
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
    }

    const u2 = subscribeCol<OfferCompensation>(
      isDemo,
      'offerCompensations',
      [{ field: 'candidateId', op: '==', value: account.uid }],
      (list) => {
        const next: Record<string, OfferCompensation> = {};
        list.forEach((data) => {
          next[data.offerId] = data;
        });
        setCompMap((prev) => ({ ...prev, ...next }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'offerCompensations'),
    );

    let u2b = () => {};
    if (account.email) {
      u2b = subscribeCol<OfferCompensation>(
        isDemo,
        'offerCompensations',
        [{ field: 'candidateEmail', op: '==', value: account.email.toLowerCase() }],
        (list) => {
          const next: Record<string, OfferCompensation> = {};
          list.forEach((data) => {
            next[data.offerId] = data;
          });
          setCompMap((prev) => ({ ...prev, ...next }));
        },
        () => {},
      );
    }

    const u3 = subscribeCol<ConsentRequest>(
      isDemo,
      'consentRequests',
      [{ field: 'candidateId', op: '==', value: account.uid }],
      setConsents,
      (err) => handleFirestoreError(err, OperationType.LIST, 'consentRequests'),
    );

    const u4 = subscribeCol<NotificationItem>(
      isDemo,
      'notifications',
      [{ field: 'recipientUid', op: '==', value: account.uid }],
      setNotifications,
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications'),
    );

    const u5 = subscribeCol<FraudReport>(
      isDemo,
      'fraudReports',
      [{ field: 'reporterUid', op: '==', value: account.uid }],
      setFraudReports,
      (err) => handleFirestoreError(err, OperationType.LIST, 'fraudReports'),
    );

    const u6 = subscribeCol<Organization>(
      isDemo,
      'organizations',
      [{ field: 'verificationStatus', op: '==', value: 'Verified' }],
      setVerifiedOrgs,
      () => {},
    );

    const u7 = subscribeCol<HrDirectoryEntry>(
      isDemo,
      'hrDirectory',
      [{ field: 'verificationStatus', op: '==', value: 'Verified' }],
      setVerifiedHrs,
      () => {},
    );

    return () => {
      uDir();
      u1();
      u1b();
      u2();
      u2b();
      u3();
      u4();
      u5();
      u6();
      u7();
    };
  }, [account.uid, account.email, account.displayName, isDemo]);

  const stats = useMemo(() => {
    const total = offers.length;
    const verified = offers.filter((o) => o.verificationStatus === 'Verified').length;
    const pending = offers.filter((o) => o.verificationStatus === 'Pending Verification').length;
    const rejected = offers.filter((o) => o.verificationStatus === 'Rejected').length;
    return { total, verified, pending, rejected };
  }, [offers]);

  const filteredOffers = useMemo(() => {
    const q = offerSearch.trim().toLowerCase();
    return offers.filter((o) => {
      if (verificationFilter !== 'All' && o.verificationStatus !== verificationFilter) return false;
      if (!q) return true;
      return (
        o.companyName.toLowerCase().includes(q) ||
        o.jobRole.toLowerCase().includes(q) ||
        o.offerId.toLowerCase().includes(q)
      );
    });
  }, [offers, offerSearch, verificationFilter]);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const pendingConsentCount = consents.filter((c) => c.status === 'Pending').length;

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'profile', label: 'My Profile', icon: User },
    { id: 'offers', label: 'My Offers', icon: Briefcase, badge: offers.length },
    { id: 'upload', label: 'Upload Offer', icon: Upload },
    { id: 'verification', label: 'Verification Status', icon: ShieldCheck },
    { id: 'consent', label: 'Consent & Privacy', icon: Lock, badge: pendingConsentCount },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { id: 'fraud', label: 'Fraud Reports', icon: AlertTriangle },
    { id: 'settings', label: 'Settings & Compare', icon: Settings },
  ];

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileMsg('');
    const ts = isDemo ? new Date().toISOString() : serverTimestamp();
    try {
      const gradYear = Number(editGradYear) || 2026;
      if (profile) {
        await patchRecord(isDemo, 'candidateProfiles', account.uid, {
          fullName: editName.trim(),
          college: editCollege.trim(),
          department: editDept.trim(),
          graduationYear: gradYear,
          phone: editPhone.trim(),
          allowHrSearch,
          updatedAt: ts,
        });
      } else {
        const newProfile = {
          uid: account.uid,
          fullName: editName.trim(),
          email: account.email,
          college: editCollege.trim(),
          department: editDept.trim(),
          graduationYear: gradYear,
          ...(editPhone.trim() ? { phone: editPhone.trim() } : {}),
          allowHrSearch,
          ...(isDemo ? { isDemoData: true } : {}),
          createdAt: ts,
          updatedAt: ts,
        };
        await writeRecord(isDemo, 'candidateProfiles', account.uid, newProfile);
        setProfile(newProfile as CandidateProfile);
      }

      const [localPart, domainPart] = (account.email || '').split('@');
      const maskedEmail = domainPart ? `${localPart.slice(0, 2)}***@${domainPart}` : '';
      const existingDir = await readDoc<CandidateDirectoryEntry>(isDemo, 'candidateDirectory', account.uid).catch(() => null);
      if (existingDir) {
        await patchRecord(isDemo, 'candidateDirectory', account.uid, {
          fullName: editName.trim(),
          college: editCollege.trim(),
          department: editDept.trim(),
          graduationYear: gradYear,
          allowHrSearch,
          ...(maskedEmail ? { maskedEmail } : {}),
          hasVerifiedOffers: stats.verified > 0,
          offerCount: stats.total,
          updatedAt: ts,
        });
      } else {
        await writeRecord(isDemo, 'candidateDirectory', account.uid, {
          uid: account.uid,
          fullName: editName.trim(),
          college: editCollege.trim(),
          department: editDept.trim(),
          graduationYear: gradYear,
          allowHrSearch,
          ...(maskedEmail ? { maskedEmail } : {}),
          hasVerifiedOffers: stats.verified > 0,
          offerCount: stats.total,
          verificationStatus: 'Pending',
          ...(isDemo ? { isDemoData: true } : {}),
          updatedAt: ts,
        });
      }

      await patchRecord(isDemo, 'users', account.uid, {
        displayName: editName.trim(),
        phone: editPhone.trim(),
        updatedAt: ts,
      });
      setProfileMsg('Profile and privacy preferences updated.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `candidateProfiles/${account.uid}`);
    }
  }

  async function handleEmploymentStatusChange(offer: OfferRecord, nextStatus: OfferEmploymentStatus) {
    const ts = isDemo ? new Date().toISOString() : serverTimestamp();
    try {
      await patchRecord(isDemo, 'offers', offer.offerId, {
        candidateId: account.uid,
        employmentStatus: nextStatus,
        updatedAt: ts,
      });
      if (compMap[offer.offerId] && !compMap[offer.offerId].candidateId) {
        await patchRecord(isDemo, 'offerCompensations', offer.offerId, {
          candidateId: account.uid,
          updatedAt: ts,
        });
      }
      if (offer.companyOwnerUid) {
        await sendNotification({
          recipientUid: offer.companyOwnerUid,
          recipientRole: 'company',
          title: `Offer Status Updated: ${nextStatus}`,
          message: `${account.displayName} updated employment status for ${offer.jobRole} (${offer.offerId}) to ${nextStatus}.`,
          type: 'offer_status_changed',
          relatedEntityType: 'offer',
          relatedEntityId: offer.offerId,
        });
      }
      await writeAuditLog({
        actorUid: account.uid,
        actorRole: 'candidate',
        actorEmail: account.email,
        action: 'UPDATE_EMPLOYMENT_STATUS',
        targetCollection: 'offers',
        targetId: offer.offerId,
        previousStatus: offer.employmentStatus,
        newStatus: nextStatus,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `offers/${offer.offerId}`);
    }
  }

  async function handleUploadOffer(e: React.FormEvent) {
    e.preventDefault();
    setUploadError('');
    setUploadResultMsg('');
    if (!upFile) {
      setUploadError('Please select an offer letter PDF file (max 10 MB).');
      return;
    }
    if (upFile.type !== 'application/pdf') {
      setUploadError('Only PDF documents are accepted.');
      return;
    }
    if (upFile.size > 10 * 1024 * 1024) {
      setUploadError('PDF file must be 10 MB or smaller.');
      return;
    }

    setUploading(true);
    const ts = isDemo ? new Date().toISOString() : serverTimestamp();
    try {
      const offerId = makeId('OFR');
      const selectedOrg = verifiedOrgs.find((o) => o.orgId === upSelectedOrgId);
      const companyName = selectedOrg ? selectedOrg.name : upCompanyName.trim();
      const companyOwnerUid = selectedOrg ? selectedOrg.ownerUid : '';
      const orgHrUids = selectedOrg
        ? verifiedHrs
            .filter((h) => h.organizationId === selectedOrg.orgId || (companyOwnerUid && h.companyOwnerUid === companyOwnerUid))
            .map((h) => h.uid)
        : [];
      const assignedHrUid = upSelectedHrUid || orgHrUids[0] || '';
      const reviewerUids = Array.from(
        new Set([...(upSelectedHrUid ? [upSelectedHrUid] : []), ...orgHrUids].filter(Boolean)),
      ).slice(0, 10);

      // 1. Secure upload (private vault in Real Mode; client SHA-256 metadata in Demo Mode)
      const { docId, sha256, fileName, sizeBytes } = await uploadOfferDocumentDual(isDemo, {
        file: upFile,
        offerId,
        candidateId: account.uid,
        candidateEmail: account.email.toLowerCase(),
        companyOwnerUid,
      });

      // 2. Duplicate Detection across candidate's existing offers
      const existingOffers = await readCol<OfferRecord>(isDemo, 'offers', [
        { field: 'candidateId', op: '==', value: account.uid },
      ]);
      let duplicateMatch: { offerId: string; type: 'exact_document_hash' | 'similar_offer_record'; reason: string } | null = null;
      for (const ex of existingOffers) {
        if (ex.documentSha256 && ex.documentSha256 === sha256) {
          duplicateMatch = {
            offerId: ex.offerId,
            type: 'exact_document_hash',
            reason: `Exact PDF SHA-256 match with existing offer ${ex.offerId} (${ex.companyName}).`,
          };
          break;
        } else if (
          ex.companyName.toLowerCase() === companyName.toLowerCase() &&
          ex.jobRole.toLowerCase() === upJobRole.trim().toLowerCase()
        ) {
          duplicateMatch = {
            offerId: ex.offerId,
            type: 'similar_offer_record',
            reason: `Similar offer record already exists for ${companyName} — ${upJobRole.trim()} (${ex.offerId}).`,
          };
        }
      }

      // 3. Call real Gemini API verification engine
      let aiStatus: 'Completed' | 'Unavailable' | 'Failed' = 'Unavailable';
      let aiRiskLevel: 'Low' | 'Medium' | 'High' | 'Unavailable' = 'Unavailable';
      let aiPayload: Record<string, unknown> = {
        offerId,
        candidateId: account.uid,
        candidateEmail: account.email.toLowerCase(),
        ...(companyOwnerUid ? { companyOwnerUid } : {}),
        ...(assignedHrUid ? { assignedHrUid } : {}),
        reviewerUids,
        status: 'Unavailable',
        riskLevel: 'Unavailable',
        explanation: 'AI analysis could not be completed. Offer remains Pending Verification.',
        analyzedAt: ts,
      };

      const submittedPayload = {
        companyName,
        candidateName: account.displayName,
        jobRole: upJobRole.trim(),
        offerDate: upOfferDate,
        joiningDate: upJoiningDate,
        ctc: Number(upCtc),
        fixedSalary: Number(upFixed),
        variableSalary: Number(upVariable),
        currency: 'INR',
      };

      try {
        let aiRes: Response;
        if (isDemo) {
          const aiFd = new FormData();
          aiFd.append('file', upFile);
          aiFd.append('demoMode', 'true');
          aiFd.append('submitted', JSON.stringify(submittedPayload));
          aiRes = await fetch('/api/ai/analyze-offer', {
            method: 'POST',
            body: aiFd,
          });
        } else {
          aiRes = await apiFetch('/api/ai/analyze-offer', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              docId,
              submitted: submittedPayload,
            }),
          });
        }
        const aiJson = await aiRes.json();
        if (aiRes.ok && aiJson.status === 'Completed') {
          aiStatus = 'Completed';
          aiRiskLevel = aiJson.riskLevel;
          aiPayload = {
            offerId,
            candidateId: account.uid,
            candidateEmail: account.email.toLowerCase(),
            ...(companyOwnerUid ? { companyOwnerUid } : {}),
            ...(assignedHrUid ? { assignedHrUid } : {}),
            reviewerUids,
            status: 'Completed',
            modelUsed: aiJson.modelUsed || (aiJson.simulated ? 'DEMO_SIMULATOR' : 'gemini-4-hydrogen'),
            mode: aiJson.mode || (aiJson.simulated ? 'demo' : 'live'),
            simulated: Boolean(aiJson.simulated),
            ocrUsed: Boolean(aiJson.ocrUsed),
            riskLevel: aiJson.riskLevel,
            confidenceNote: aiJson.confidenceNote || '',
            extractedCompany: aiJson.extractedCompany || '',
            extractedCandidate: aiJson.extractedCandidate || '',
            extractedRole: aiJson.extractedRole || '',
            extractedOfferRef: aiJson.extractedOfferRef || '',
            salaryMatchStatus: aiJson.salaryMatchStatus || '',
            suspiciousIndicators: aiJson.suspiciousIndicators || [],
            missingInformation: aiJson.missingInformation || [],
            explanation: aiJson.explanation,
            recommendedNextStep: aiJson.recommendedNextStep || '',
            analyzedAt: ts,
          };
        } else {
          aiStatus = aiJson.status || 'Unavailable';
          aiPayload.status = aiStatus;
          aiPayload.errorMessage = aiJson.errorMessage || 'AI service unavailable.';
          aiPayload.explanation = aiJson.errorMessage || 'AI analysis could not run.';
        }
      } catch {
        aiStatus = 'Failed';
        aiPayload.status = 'Failed';
        aiPayload.errorMessage = 'Network error reaching AI verification endpoint.';
      }

      // 4. Persist Offer (ALWAYS Pending Verification — AI never auto-verifies!)
      await writeRecord(isDemo, 'offers', offerId, {
        offerId,
        candidateId: account.uid,
        candidateEmail: account.email.toLowerCase(),
        candidateName: account.displayName,
        ...(selectedOrg ? { companyId: selectedOrg.orgId } : {}),
        ...(companyOwnerUid ? { companyOwnerUid } : {}),
        companyName,
        ...(assignedHrUid ? { assignedHrUid } : {}),
        reviewerUids,
        jobRole: upJobRole.trim(),
        offerDate: upOfferDate,
        ...(upJoiningDate ? { joiningDate: upJoiningDate } : {}),
        sourceType: 'candidate_uploaded',
        verificationStatus: 'Pending Verification',
        employmentStatus: 'Offered',
        signatureCheckStatus: 'Manual Verification Required',
        companyConfirmed: false,
        aiRiskLevel,
        duplicateFlag: Boolean(duplicateMatch),
        documentSha256: sha256,
        ...(aiPayload.extractedOfferRef ? { extractedOfferRef: String(aiPayload.extractedOfferRef) } : {}),
        ...(isDemo ? { isDemoData: true } : {}),
        createdByUid: account.uid,
        createdAt: ts,
        updatedAt: ts,
      });

      // 5. Persist consent-gated Compensation & Document Metadata
      await writeRecord(isDemo, 'offerCompensations', offerId, {
        offerId,
        candidateId: account.uid,
        candidateEmail: account.email.toLowerCase(),
        ...(companyOwnerUid ? { companyOwnerUid } : {}),
        grantedHrUids: [],
        currency: 'INR',
        ctc: Number(upCtc),
        fixedSalary: Number(upFixed),
        variableSalary: Number(upVariable),
        documentId: docId,
        documentFileName: fileName,
        ...(isDemo ? { isDemoData: true } : {}),
        updatedAt: ts,
      });

      await writeRecord(isDemo, 'offerDocuments', docId, {
        docId,
        offerId,
        ownerUid: account.uid,
        candidateId: account.uid,
        candidateEmail: account.email.toLowerCase(),
        ...(companyOwnerUid ? { companyOwnerUid } : {}),
        grantedHrUids: [],
        fileName,
        mimeType: 'application/pdf',
        sizeBytes,
        sha256,
        storageMode: isDemo ? 'demo_client_metadata' : 'server_private_vault',
        createdAt: ts,
      });

      await writeRecord(isDemo, 'aiAnalyses', offerId, aiPayload);

      if (duplicateMatch) {
        const alertId = makeId('DUP');
        await writeRecord(isDemo, 'duplicateAlerts', alertId, {
          alertId,
          offerId,
          conflictingOfferId: duplicateMatch.offerId,
          candidateId: account.uid,
          ...(companyOwnerUid ? { companyOwnerUid } : {}),
          ...(assignedHrUid ? { assignedHrUid } : {}),
          reviewerUids,
          matchType: duplicateMatch.type,
          severity: duplicateMatch.type === 'exact_document_hash' ? 'High' : 'Warning',
          reason: duplicateMatch.reason,
          status: 'Open',
          createdAt: ts,
        });
      }

      await recordVerificationHistory({
        offerId,
        candidateId: account.uid,
        companyOwnerUid: companyOwnerUid || undefined,
        assignedHrUid: assignedHrUid || undefined,
        reviewerUids,
        actorUid: account.uid,
        actorRole: 'candidate',
        actorName: account.displayName,
        action: 'Offer PDF Uploaded & Screened',
        newStatus: 'Pending Verification',
        reason: `SHA-256 recorded. AI screening status: ${aiStatus} (${aiRiskLevel}). Awaiting trusted HR/company confirmation.`,
      });

      await sendNotification({
        recipientUid: account.uid,
        recipientRole: 'candidate',
        title: 'Offer Uploaded — Pending Verification',
        message: `Offer ${offerId} (${companyName}) was saved securely and queued for verification.`,
        type: 'offer_uploaded',
        relatedEntityType: 'offer',
        relatedEntityId: offerId,
      });

      for (const hrUid of reviewerUids) {
        await sendNotification({
          recipientUid: hrUid,
          recipientRole: 'hr',
          title: 'New Verification Request',
          message: `${account.displayName} uploaded an offer letter (${offerId}) for ${companyName}.`,
          type: 'verification_request',
          relatedEntityType: 'offer',
          relatedEntityId: offerId,
        });
      }
      if (companyOwnerUid) {
        await sendNotification({
          recipientUid: companyOwnerUid,
          recipientRole: 'company',
          title: 'Candidate Offer Confirmation Needed',
          message: `${account.displayName} uploaded offer ${offerId} naming ${companyName}.`,
          type: 'company_confirmation_needed',
          relatedEntityType: 'offer',
          relatedEntityId: offerId,
        });
      }

      await writeAuditLog({
        actorUid: account.uid,
        actorRole: 'candidate',
        actorEmail: account.email,
        action: 'UPLOAD_OFFER_PDF',
        targetCollection: 'offers',
        targetId: offerId,
        newStatus: 'Pending Verification',
      });

      setUploadResultMsg(
        `Offer ${offerId} uploaded! AI Status: ${aiStatus} (Risk: ${aiRiskLevel})${duplicateMatch ? ' · Duplicate Warning Flagged' : ''}. Offer remains Pending Verification until HR or Company confirms.`,
      );
      setUpCompanyName('');
      setUpJobRole('');
      setUpOfferDate('');
      setUpJoiningDate('');
      setUpCtc('');
      setUpFixed('');
      setUpVariable('');
      setUpFile(null);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Offer upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function handleConsentDecision(
    consent: ConsentRequest,
    nextStatus: 'Approved' | 'Rejected' | 'Revoked',
  ) {
    const ts = isDemo ? new Date().toISOString() : serverTimestamp();
    try {
      const comp = compMap[consent.offerId];
      const currentGranted = comp?.grantedHrUids || [];
      const nextGranted =
        nextStatus === 'Approved'
          ? Array.from(new Set([...currentGranted, consent.hrUid])).slice(0, 10)
          : currentGranted.filter((id) => id !== consent.hrUid);

      if (isDemo) {
        await patchRecord(true, 'consentRequests', consent.consentId, {
          status: nextStatus,
          ...(nextStatus === 'Revoked'
            ? { revokedAt: new Date().toISOString() }
            : { respondedAt: new Date().toISOString() }),
          updatedAt: ts,
        });
        if (comp) {
          await patchRecord(true, 'offerCompensations', consent.offerId, {
            candidateId: account.uid,
            grantedHrUids: nextGranted,
            updatedAt: ts,
          });
          if (comp.documentId) {
            await patchRecord(true, 'offerDocuments', comp.documentId, {
              candidateId: account.uid,
              grantedHrUids: nextGranted,
            });
          }
        }
      } else {
        const batch = writeBatch(db);
        batch.update(doc(db, 'consentRequests', consent.consentId), {
          status: nextStatus,
          ...(nextStatus === 'Revoked'
            ? { revokedAt: new Date().toISOString() }
            : { respondedAt: new Date().toISOString() }),
          updatedAt: serverTimestamp(),
        });

        if (comp) {
          batch.update(doc(db, 'offerCompensations', consent.offerId), {
            candidateId: account.uid,
            grantedHrUids: nextGranted,
            updatedAt: serverTimestamp(),
          });
          if (comp.documentId) {
            batch.update(doc(db, 'offerDocuments', comp.documentId), {
              candidateId: account.uid,
              grantedHrUids: nextGranted,
            });
          }
        }
        await batch.commit();

        if (comp?.documentId) {
          await apiFetch(`/api/documents/${comp.documentId}/consent`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              hrUid: consent.hrUid,
              action: nextStatus === 'Approved' ? 'grant' : 'revoke',
            }),
          }).catch(() => undefined);
        }
      }

      await sendNotification({
        recipientUid: consent.hrUid,
        recipientRole: 'hr',
        title: `Compensation Consent ${nextStatus}`,
        message: `${account.displayName} ${nextStatus.toLowerCase()} your compensation access request for ${consent.offerId}.`,
        type: 'consent_decision',
        relatedEntityType: 'consent',
        relatedEntityId: consent.consentId,
      });

      await writeAuditLog({
        actorUid: account.uid,
        actorRole: 'candidate',
        actorEmail: account.email,
        action: `CONSENT_${nextStatus.toUpperCase()}`,
        targetCollection: 'consentRequests',
        targetId: consent.consentId,
        previousStatus: consent.status,
        newStatus: nextStatus,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `consentRequests/${consent.consentId}`);
    }
  }

  return (
    <DashboardShell
      portalTitle="Candidate Portal"
      account={account}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      unreadNotifications={unreadCount}
      onOpenNotifications={() => setActiveTab('notifications')}
      onLogout={onLogout}
    >
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-900">Candidate Profile Verification Status</p>
              <p className="text-xs text-slate-600 mt-0.5">
                {candDirEntry?.reviewNote
                  ? `Reviewed by ${candDirEntry.reviewedByName || candDirEntry.reviewedByRole || 'Reviewer'}: ${candDirEntry.reviewNote}`
                  : 'Verified Companies and HR partners can review and approve your candidate profile.'}
              </p>
            </div>
            <StatusBadge status={candDirEntry?.verificationStatus || 'Pending'} />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <button type="button" onClick={() => { setVerificationFilter('All'); setActiveTab('offers'); }} className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-emerald-300 hover:shadow-sm transition">
              <p className="text-xs font-medium text-slate-500">Total Offers</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{stats.total}</p>
              <p className="text-[11px] text-emerald-700 mt-2">View all offers →</p>
            </button>
            <button type="button" onClick={() => { setVerificationFilter('Verified'); setActiveTab('offers'); }} className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-emerald-300 hover:shadow-sm transition">
              <p className="text-xs font-medium text-slate-500">Verified Offers</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">{stats.verified}</p>
              <p className="text-[11px] text-emerald-700 mt-2">View verified →</p>
            </button>
            <button type="button" onClick={() => { setVerificationFilter('Pending Verification'); setActiveTab('offers'); }} className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-amber-300 hover:shadow-sm transition">
              <p className="text-xs font-medium text-slate-500">Pending Verification</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">{stats.pending}</p>
              <p className="text-[11px] text-amber-700 mt-2">View pending →</p>
            </button>
            <button type="button" onClick={() => { setVerificationFilter('Rejected'); setActiveTab('offers'); }} className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-red-300 hover:shadow-sm transition">
              <p className="text-xs font-medium text-slate-500">Rejected Offers</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-red-700 mt-1">{stats.rejected}</p>
              <p className="text-[11px] text-red-700 mt-2">View rejected →</p>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-slate-900">Recent Offers</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('offers')}
                  className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                >
                  View all
                </button>
              </div>
              {offers.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-500">
                  No offers linked yet. Upload an offer PDF or wait for an employer to issue an offer to <span className="font-mono">{account.email}</span>.
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {offers.slice(0, 4).map((o) => (
                    <button
                      key={o.offerId}
                      type="button"
                      onClick={() => setSelectedOffer(o)}
                      className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 rounded-lg px-2 transition-colors cursor-pointer"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{o.jobRole}</p>
                        <p className="text-xs text-slate-500">{o.companyName} · <span className="font-mono">{o.offerId}</span></p>
                      </div>
                      <StatusBadge status={o.verificationStatus} />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-slate-900">Latest Notifications</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('notifications')}
                  className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                >
                  Open inbox
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">No recent notifications.</p>
              ) : (
                <div className="divide-y divide-slate-200">
                  {notifications.slice(0, 4).map((n) => (
                    <button
                      key={n.notifId}
                      type="button"
                      onClick={() => setActiveTab('notifications')}
                      className="w-full py-3 text-left hover:bg-slate-50 rounded-lg px-2 transition-colors cursor-pointer"
                    >
                      <p className="text-sm font-medium text-slate-900">{n.title}</p>
                      <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <BlacklistAppealSection account={account} />
        </div>
      )}

      {activeTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="bg-white border border-slate-200 rounded-xl p-6 max-w-2xl space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900">Candidate Profile</h2>
            <StatusBadge status={candDirEntry?.verificationStatus || 'Pending'} />
          </div>
          {profileMsg && (
            <div className="p-3 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">{profileMsg}</div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                disabled
                value={profile?.email || account.email}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 text-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">College / University</label>
              <input
                type="text"
                required
                value={editCollege}
                onChange={(e) => setEditCollege(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Course / Department</label>
              <input
                type="text"
                required
                value={editDept}
                onChange={(e) => setEditDept(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Graduation Year</label>
              <input
                type="number"
                required
                value={editGradYear}
                onChange={(e) => setEditGradYear(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
              <input
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <label className="flex items-center gap-2.5 pt-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={allowHrSearch}
              onChange={(e) => setAllowHrSearch(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Allow verified HR professionals to discover my academic profile (compensation always stays locked without consent)</span>
          </label>
          <button
            type="submit"
            className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-emerald-700 transition-colors cursor-pointer"
          >
            Save Profile
          </button>
        </form>
      )}

      {activeTab === 'offers' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={offerSearch}
                onChange={(e) => setOfferSearch(e.target.value)}
                placeholder="Search company, role, or Offer ID..."
                className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg w-72"
              />
            </div>
            <select
              value={verificationFilter}
              onChange={(e) => setVerificationFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
            >
              <option value="All">All Verification Statuses</option>
              <option value="Verified">Verified</option>
              <option value="Pending Verification">Pending Verification</option>
              <option value="Rejected">Rejected</option>
              <option value="Expired">Expired</option>
            </select>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {filteredOffers.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No offers match your filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">Company &amp; Role</th>
                      <th className="py-3 px-4">Offer ID</th>
                      <th className="py-3 px-4 text-right">CTC / Fixed / Var</th>
                      <th className="py-3 px-4">Dates</th>
                      <th className="py-3 px-4">Verification Status</th>
                      <th className="py-3 px-4">Employment Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {filteredOffers.map((o) => {
                      const comp = compMap[o.offerId];
                      return (
                        <tr key={o.offerId} className="hover:bg-slate-50">
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-900">{o.companyName}</p>
                            <p className="text-xs text-slate-600">{o.jobRole}</p>
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-slate-700">{o.offerId}</td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                            {comp ? (
                              <div>
                                <p className="font-semibold text-slate-900">{formatCurrency(comp.ctc, comp.currency)}</p>
                                <p className="text-slate-500">
                                  {formatCurrency(comp.fixedSalary, comp.currency)} / {formatCurrency(comp.variableSalary, comp.currency)}
                                </p>
                              </div>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600">
                            <p>Off: {o.offerDate}</p>
                            <p>Join: {o.joiningDate || '—'}</p>
                          </td>
                          <td className="py-3 px-4">
                            <StatusBadge status={o.verificationStatus} />
                          </td>
                          <td className="py-3 px-4">
                            <select
                              value={o.employmentStatus}
                              onChange={(e) =>
                                handleEmploymentStatusChange(o, e.target.value as OfferEmploymentStatus)
                              }
                              className="px-2 py-1 text-xs font-medium border border-slate-200 rounded-md bg-white"
                            >
                              <option value="Offered">Offered</option>
                              <option value="Accepted">Accepted</option>
                              <option value="Declined">Declined</option>
                              <option value="Withdrawn">Withdrawn</option>
                              <option value="Joined">Joined</option>
                            </select>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex justify-end gap-2 flex-wrap">
                              <button
                                type="button"
                                onClick={() => setSelectedOffer(o)}
                                className="px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer whitespace-nowrap"
                              >
                                Inspect Details
                              </button>
                              <button
                                type="button"
                                onClick={() => setAiReviewOffer(o)}
                                className="px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-100 rounded-lg hover:bg-indigo-100 cursor-pointer whitespace-nowrap"
                              >
                                <span className="inline-flex items-center gap-1"><Bot className="w-3.5 h-3.5" /> AI Scan</span>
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
        </div>
      )}

      {activeTab === 'upload' && (
        <form onSubmit={handleUploadOffer} className="bg-white border border-slate-200 rounded-xl p-6 max-w-3xl space-y-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Upload Offer Letter for Verification</h2>
            <p className="text-xs text-slate-600 mt-1">
              Uploaded PDFs are stored privately with SHA-256 hashing, checked for duplicates, and screened by Gemini AI as advisory evidence. Final verification always requires company or authorized HR confirmation.
            </p>
          </div>

          {uploadError && (
            <div className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">{uploadError}</div>
          )}
          {uploadResultMsg && (
            <div className="p-3 text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg">{uploadResultMsg}</div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Select Registered Verified Company (Optional)
              </label>
              <select
                value={upSelectedOrgId}
                onChange={(e) => {
                  setUpSelectedOrgId(e.target.value);
                  const found = verifiedOrgs.find((o) => o.orgId === e.target.value);
                  if (found) setUpCompanyName(found.name);
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="">-- External / Unlisted Company --</option>
                {verifiedOrgs.map((org) => (
                  <option key={org.orgId} value={org.orgId}>
                    {org.name} (Verified)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name</label>
              <input
                type="text"
                required
                value={upCompanyName}
                onChange={(e) => setUpCompanyName(e.target.value)}
                placeholder="e.g. Apex Cloud Systems Pvt Ltd"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Job Role</label>
              <input
                type="text"
                required
                value={upJobRole}
                onChange={(e) => setUpJobRole(e.target.value)}
                placeholder="e.g. Software Development Engineer I"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Assign Reviewing HR (Optional)</label>
              <select
                value={upSelectedHrUid}
                onChange={(e) => setUpSelectedHrUid(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="">-- Select Verified HR Reviewer --</option>
                {verifiedHrs.map((hr) => (
                  <option key={hr.uid} value={hr.uid}>
                    {hr.fullName} · {hr.companyName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Offer Date</label>
              <input
                type="date"
                required
                value={upOfferDate}
                onChange={(e) => setUpOfferDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Joining Date (Optional)</label>
              <input
                type="date"
                value={upJoiningDate}
                onChange={(e) => setUpJoiningDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Total CTC (INR)</label>
              <input
                type="number"
                required
                min={0}
                value={upCtc}
                onChange={(e) => setUpCtc(e.target.value)}
                placeholder="2400000"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fixed Salary (INR)</label>
              <input
                type="number"
                required
                min={0}
                value={upFixed}
                onChange={(e) => setUpFixed(e.target.value)}
                placeholder="1900000"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Variable Salary (INR)</label>
              <input
                type="number"
                required
                min={0}
                value={upVariable}
                onChange={(e) => setUpVariable(e.target.value)}
                placeholder="500000"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Offer Letter PDF (Max 10 MB)</label>
            <label className="flex items-center gap-3 px-4 py-4 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50">
              <FileText className="w-5 h-5 text-slate-500" />
              <span className="text-sm text-slate-700">
                {upFile ? `${upFile.name} (${(upFile.size / 1024).toFixed(1)} KB)` : 'Select offer letter PDF file'}
              </span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => setUpFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={uploading}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Bot className="w-4 h-4" />
            <span>{uploading ? 'Hashing, Extracting & Running AI Screening...' : 'Upload & Run Verification'}</span>
          </button>
        </form>
      )}

      {activeTab === 'verification' && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Verification Breakdown</h2>
          {offers.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              No offers available to inspect.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {offers.map((o) => (
                <div key={o.offerId} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs text-slate-500">{o.offerId}</p>
                      <h3 className="text-base font-bold text-slate-900">{o.companyName}</h3>
                      <p className="text-xs text-slate-600">{o.jobRole}</p>
                    </div>
                    <StatusBadge status={o.verificationStatus} />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-200">
                    <div>
                      <span className="text-slate-500">Company Confirmation:</span>
                      <p className="font-medium text-slate-900">{o.companyConfirmed ? 'Confirmed' : 'Pending'}</p>
                    </div>
                    <div>
                      <span className="text-slate-500">Signature Status:</span>
                      <p className="font-medium text-slate-900">{o.signatureCheckStatus}</p>
                    </div>
                    <div>
                      <span className="text-slate-500">AI Risk Advisory:</span>
                      <div className="mt-0.5"><StatusBadge status={o.aiRiskLevel} /></div>
                    </div>
                    <div>
                      <span className="text-slate-500">Duplicate Check:</span>
                      <p className="font-medium text-slate-900">{o.duplicateFlag ? 'Flagged for Review' : 'Clear'}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedOffer(o)}
                    className="w-full py-2 text-xs font-semibold text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
                  >
                    View Full Verification History &amp; AI Findings
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'consent' && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Consent &amp; Compensation Privacy</h2>
            <p className="text-xs text-slate-600 mt-1">
              HR professionals cannot view your CTC, fixed/variable breakdown, or private offer PDF without your active approval. Revoking access immediately blocks future access.
            </p>
          </div>
          {consents.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              No HR consent requests received yet.
            </div>
          ) : (
            <div className="space-y-3">
              {consents.map((c) => (
                <div key={c.consentId} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">{c.hrName}</span>
                      <span className="text-xs text-slate-500">· {c.hrOrgName}</span>
                      <StatusBadge status={c.status} />
                    </div>
                    <p className="text-xs text-slate-600">
                      Offer: <span className="font-mono">{c.offerId}</span> ({c.offerRole} at {c.companyName})
                    </p>
                    <p className="text-xs text-slate-600">Requested: {c.requestedFields.join(', ')}</p>
                    <p className="text-xs text-slate-500">Reason: {c.reason}</p>
                    <p className="text-[11px] font-mono text-slate-400">Requested: {formatTimestamp(c.requestedAt)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {c.status === 'Pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleConsentDecision(c, 'Approved')}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConsentDecision(c, 'Rejected')}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}
                    {c.status === 'Approved' && (
                      <button
                        type="button"
                        onClick={() => handleConsentDecision(c, 'Revoked')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>Revoke Access</span>
                      </button>
                    )}
                  </div>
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
              setActiveTab('offers');
              if (found) {
                setSelectedOffer(found);
              }
            } else if (t === 'consent' || id?.startsWith('CON')) {
              setActiveTab('consent');
            } else if (t === 'fraudreport' || t === 'fraud_report' || t === 'fraud' || id?.startsWith('FRD')) {
              setActiveTab('fraud');
            } else if (t === 'blacklist' || t === 'appeal' || id?.startsWith('BLK') || id?.startsWith('APL')) {
              setActiveTab('settings');
            } else {
              setActiveTab('offers');
            }
          }}
        />
      )}

      {activeTab === 'fraud' && (
        <div className="space-y-6">
          <FraudReportForm account={account} />
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h3 className="text-base font-bold text-slate-900">Your Submitted Fraud Reports</h3>
            {fraudReports.length === 0 ? (
              <p className="text-sm text-slate-500">You have not submitted any fraud reports.</p>
            ) : (
              <div className="divide-y divide-slate-200">
                {fraudReports.map((r) => (
                  <div key={r.reportId} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-mono font-semibold text-slate-900">{r.reportId}</span>
                      <span className="mx-1.5 text-slate-400">·</span>
                      <span className="font-medium text-slate-800">{r.category} ({r.reportedEntityName})</span>
                      <p className="text-slate-600 mt-1">{r.description}</p>
                      {r.decisionReason && <p className="text-slate-800 mt-1"><strong>Admin Decision:</strong> {r.decisionReason}</p>}
                    </div>
                    <StatusBadge status={r.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="space-y-8">
          <TransparencyExplorer compact />
          <BlacklistAppealSection account={account} />
        </div>
      )}

      {aiReviewOffer && (
        <AiOfferReviewModal
          offer={aiReviewOffer}
          reviewerRole="candidate"
          reviewerUid={account.uid}
          canPersistDecision={false}
          onClose={() => setAiReviewOffer(null)}
        />
      )}
      {selectedOffer && (
        <OfferDetailModal
          offer={selectedOffer}
          viewerRole="candidate"
          viewerUid={account.uid}
          onClose={() => setSelectedOffer(null)}
        />
      )}
    </DashboardShell>
  );
}
