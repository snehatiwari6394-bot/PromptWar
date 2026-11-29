import React, { useEffect, useMemo, useState } from 'react';
import { serverTimestamp } from 'firebase/firestore';
import {
  LayoutDashboard,
  Users,
  Building2,
  UserCheck,
  Briefcase,
  AlertTriangle,
  Ban,
  Scale,
  History,
  BarChart3,
  Settings,
  Database,
  ExternalLink,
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
import { apiFetch, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  patchRecord,
  resolveDemoFlag,
  subscribeCol,
  writeRecord,
} from '../lib/dataLayer';
import { resetDemoStore } from '../lib/demoStore';
import {
  AppealRecord,
  AuditLog,
  BlacklistRecord,
  FraudReport,
  HrApplication,
  OfferRecord,
  Organization,
  UserAccount,
} from '../types/offertrust';
import {
  formatTimestamp,
  makeId,
  recordVerificationHistory,
  sendNotification,
  writeAuditLog,
} from '../lib/audit';
import { seedDemoEcosystem } from '../lib/demoSeed';
import { DashboardShell, NavItem } from '../components/DashboardShell';
import { StatusBadge } from '../components/StatusBadge';
import { OfferDetailModal } from '../components/OfferDetailModal';
import { TransparencyExplorer } from '../components/TransparencyExplorer';
import { AiOfferReviewModal } from '../components/AiOfferReviewModal';

interface AdminDashboardProps {
  account: UserAccount;
  onLogout: () => void;
}

export function AdminDashboard({ account, onLogout }: AdminDashboardProps) {
  const isDemo = resolveDemoFlag(account.isDemoData || account.uid.startsWith('DEMO_'));
  const [activeTab, setActiveTab] = useState('overview');
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [hrs, setHrs] = useState<HrApplication[]>([]);
  const [offers, setOffers] = useState<OfferRecord[]>([]);
  const [fraudReports, setFraudReports] = useState<FraudReport[]>([]);
  const [blacklists, setBlacklists] = useState<BlacklistRecord[]>([]);
  const [appeals, setAppeals] = useState<AppealRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [selectedOffer, setSelectedOffer] = useState<OfferRecord | null>(null);
  const [aiReviewOffer, setAiReviewOffer] = useState<OfferRecord | null>(null);
  const [selectedHr, setSelectedHr] = useState<HrApplication | null>(null);

  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [seeding, setSeeding] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [healthInfo, setHealthInfo] = useState<{ geminiConfigured: boolean; firebaseConfigured: boolean; signatureValidation: string } | null>(null);

  // Fraud Investigation & Blacklist Form State
  const [activeReport, setActiveReport] = useState<FraudReport | null>(null);
  const [reportDecisionStatus, setReportDecisionStatus] = useState<FraudReport['status']>('Under Review');
  const [reportDecisionReason, setReportDecisionReason] = useState('');
  const [blEntityType, setBlEntityType] = useState<'Candidate' | 'HR' | 'Company'>('HR');
  const [blEntityId, setBlEntityId] = useState('');
  const [blEntityName, setBlEntityName] = useState('');
  const [blInvestigationRef, setBlInvestigationRef] = useState('');
  const [blReason, setBlReason] = useState('');
  const [blEvidence, setBlEvidence] = useState('');

  // Appeal Decision State
  const [activeAppeal, setActiveAppeal] = useState<AppealRecord | null>(null);
  const [appealReason, setAppealReason] = useState('');

  useEffect(() => {
    const u1 = subscribeCol<UserAccount>(isDemo, 'users', [], setUsers, (e) => handleFirestoreError(e, OperationType.LIST, 'users'));
    const u2 = subscribeCol<Organization>(isDemo, 'organizations', [], setOrgs, () => {});
    const u3 = subscribeCol<HrApplication>(isDemo, 'hrApplications', [], setHrs, () => {});
    const u4 = subscribeCol<OfferRecord>(isDemo, 'offers', [], setOffers, () => {});
    const u5 = subscribeCol<FraudReport>(isDemo, 'fraudReports', [], setFraudReports, () => {});
    const u6 = subscribeCol<BlacklistRecord>(isDemo, 'blacklistRecords', [], setBlacklists, () => {});
    const u7 = subscribeCol<AppealRecord>(isDemo, 'appeals', [], setAppeals, () => {});
    const u8 = subscribeCol<AuditLog>(isDemo, 'auditLogs', [], setAuditLogs, () => {});

    fetch('/api/health').then((r) => r.json()).then(setHealthInfo).catch(() => undefined);

    return () => {
      u1(); u2(); u3(); u4(); u5(); u6(); u7(); u8();
    };
  }, [isDemo]);

  const stats = useMemo(() => ({
    candidates: users.filter((u) => u.role === 'candidate').length,
    companies: users.filter((u) => u.role === 'company').length,
    hrs: users.filter((u) => u.role === 'hr').length,
    totalOffers: offers.length,
    verifiedOffers: offers.filter((o) => o.verificationStatus === 'Verified').length,
    pendingOffers: offers.filter((o) => o.verificationStatus === 'Pending Verification').length,
    rejectedOffers: offers.filter((o) => o.verificationStatus === 'Rejected').length,
    openFraud: fraudReports.filter((f) => f.status !== 'Resolved' && f.status !== 'Rejected').length,
    activeBlacklist: blacklists.filter((b) => b.status === 'Active').length,
    pendingOrgs: orgs.filter((o) => o.verificationStatus === 'Pending').length,
    pendingHrs: hrs.filter((h) => h.verificationStatus === 'Pending').length,
    pendingAppeals: appeals.filter((a) => a.status === 'Submitted' || a.status === 'Under Review').length,
  }), [users, offers, fraudReports, blacklists, orgs, hrs, appeals]);

  const overviewChartData = [
    { label: 'Verified', count: stats.verifiedOffers },
    { label: 'Pending', count: stats.pendingOffers },
    { label: 'Rejected', count: stats.rejectedOffers },
    { label: 'Open Fraud', count: stats.openFraud },
    { label: 'Blacklisted', count: stats.activeBlacklist },
  ];

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'All' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        (u.role !== 'candidate' && u.email.toLowerCase().includes(q)) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, roleFilter]);

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'users', label: 'User Management', icon: Users, badge: users.length },
    { id: 'companies', label: 'Company Verification', icon: Building2, badge: stats.pendingOrgs },
    { id: 'hrs', label: 'HR Verification', icon: UserCheck, badge: stats.pendingHrs },
    { id: 'offers', label: 'Offer Management', icon: Briefcase, badge: stats.pendingOffers },
    { id: 'fraud', label: 'Fraud Reports', icon: AlertTriangle, badge: stats.openFraud },
    { id: 'blacklist', label: 'Blacklist', icon: Ban, badge: stats.activeBlacklist },
    { id: 'appeals', label: 'Appeals', icon: Scale, badge: stats.pendingAppeals },
    { id: 'audit', label: 'Audit Logs', icon: History },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'settings', label: 'Settings & Demo', icon: Settings },
  ];

  const sortedOrgs = useMemo(() => {
    return [...orgs].sort((a, b) => {
      if (a.verificationStatus === 'Pending' && b.verificationStatus !== 'Pending') return -1;
      if (b.verificationStatus === 'Pending' && a.verificationStatus !== 'Pending') return 1;
      return a.name.localeCompare(b.name);
    });
  }, [orgs]);

  const sortedHrs = useMemo(() => {
    return [...hrs].sort((a, b) => {
      if (a.verificationStatus === 'Pending' && b.verificationStatus !== 'Pending') return -1;
      if (b.verificationStatus === 'Pending' && a.verificationStatus !== 'Pending') return 1;
      return a.fullName.localeCompare(b.fullName);
    });
  }, [hrs]);

  async function handleSeedDemo() {
    setSeeding(true);
    setStatusMsg('');
    try {
      if (isDemo) {
        resetDemoStore();
        setStatusMsg('Local Demo Sandbox reset with seeded companies, HR accounts, candidates, offers, fraud reports, blacklist, and audit logs.');
      } else {
        await seedDemoEcosystem(account.uid, account.email, account.displayName);
        setStatusMsg('DEMO DATA seeded across organizations, HR, candidates, offers, consent requests, fraud reports, blacklist, audit chain, and transparency aggregates.');
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to seed demo data.');
    } finally {
      setSeeding(false);
    }
  }

  async function handleUserStatusChange(user: UserAccount, nextStatus: UserAccount['accountStatus']) {
    const ts = isDemo ? new Date().toISOString() : serverTimestamp();
    try {
      await patchRecord(isDemo, 'users', user.uid, {
        accountStatus: nextStatus,
        updatedAt: ts,
      });
      await writeAuditLog({
        actorUid: account.uid,
        actorRole: 'admin',
        actorEmail: account.email,
        action: 'ADMIN_UPDATE_USER_STATUS',
        targetCollection: 'users',
        targetId: user.uid,
        previousStatus: user.accountStatus,
        newStatus: nextStatus,
      });
      setStatusMsg(`User ${user.displayName} set to ${nextStatus}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  }

  async function handleOrgDecision(org: Organization, nextStatus: Organization['verificationStatus']) {
    const ts = isDemo ? new Date().toISOString() : serverTimestamp();
    try {
      await patchRecord(isDemo, 'organizations', org.orgId, {
        verificationStatus: nextStatus,
        reviewedByAdminUid: account.uid,
        verificationReason: `${nextStatus} by Administrator ${account.displayName}.`,
        updatedAt: ts,
      });
      await patchRecord(isDemo, 'users', org.ownerUid, {
        accountStatus: nextStatus === 'Verified' ? 'active' : nextStatus === 'Rejected' ? 'rejected' : 'suspended',
        updatedAt: ts,
      });
      await sendNotification({
        recipientUid: org.ownerUid,
        recipientRole: 'company',
        title: `Company Verification: ${nextStatus}`,
        message: `VERIHIRE Administrator marked ${org.name} as ${nextStatus}.`,
        type: 'company_verification_updated',
        relatedEntityType: 'organization',
        relatedEntityId: org.orgId,
      });
      await writeAuditLog({
        actorUid: account.uid,
        actorRole: 'admin',
        actorEmail: account.email,
        action: `ADMIN_ORG_${nextStatus.toUpperCase()}`,
        targetCollection: 'organizations',
        targetId: org.orgId,
        previousStatus: org.verificationStatus,
        newStatus: nextStatus,
      });
      setStatusMsg(`Organization ${org.name} updated to ${nextStatus}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `organizations/${org.orgId}`);
    }
  }

  async function handleHrDecision(hr: HrApplication, nextStatus: HrApplication['verificationStatus']) {
    const ts = isDemo ? new Date().toISOString() : serverTimestamp();
    try {
      await patchRecord(isDemo, 'hrApplications', hr.uid, {
        verificationStatus: nextStatus,
        reviewedByUid: account.uid,
        reviewReason: `${nextStatus} by Administrator ${account.displayName}.`,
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
        title: `HR Account ${nextStatus}`,
        message: `Administrator updated your HR verification status to ${nextStatus}.`,
        type: 'hr_verification_updated',
        relatedEntityType: 'hr',
        relatedEntityId: hr.uid,
      });
      await writeAuditLog({
        actorUid: account.uid,
        actorRole: 'admin',
        actorEmail: account.email,
        action: `ADMIN_HR_${nextStatus.toUpperCase()}`,
        targetCollection: 'hrApplications',
        targetId: hr.uid,
        previousStatus: hr.verificationStatus,
        newStatus: nextStatus,
      });
      setStatusMsg(`HR ${hr.fullName} updated to ${nextStatus}.`);
      setSelectedHr(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `hrApplications/${hr.uid}`);
    }
  }

  async function handleAdminOfferDecision(offer: OfferRecord, nextStatus: 'Verified' | 'Rejected') {
    const reason =
      nextStatus === 'Rejected'
        ? 'Rejected by Administrator following verification review.'
        : 'Approved by Administrator following evidence review.';
    const ts = isDemo ? new Date().toISOString() : serverTimestamp();
    try {
      await patchRecord(isDemo, 'offers', offer.offerId, {
        verificationStatus: nextStatus,
        ...(nextStatus === 'Rejected' ? { rejectionReason: reason } : {}),
        updatedAt: ts,
      });
      await recordVerificationHistory({
        offerId: offer.offerId,
        candidateId: offer.candidateId,
        companyOwnerUid: offer.companyOwnerUid,
        actorUid: account.uid,
        actorRole: 'admin',
        actorName: account.displayName,
        action: `Admin ${nextStatus} Offer`,
        previousStatus: offer.verificationStatus,
        newStatus: nextStatus,
        reason,
      });
      if (offer.candidateId) {
        await sendNotification({
          recipientUid: offer.candidateId,
          recipientRole: 'candidate',
          title: `Offer ${nextStatus}`,
          message: `Administrator updated offer ${offer.offerId} to ${nextStatus}.`,
          type: 'offer_status_changed',
          relatedEntityType: 'offer',
          relatedEntityId: offer.offerId,
        });
      }
      await writeAuditLog({
        actorUid: account.uid,
        actorRole: 'admin',
        actorEmail: account.email,
        action: `ADMIN_OFFER_${nextStatus.toUpperCase()}`,
        targetCollection: 'offers',
        targetId: offer.offerId,
        previousStatus: offer.verificationStatus,
        newStatus: nextStatus,
        reason,
      });
      setStatusMsg(`Offer ${offer.offerId} marked ${nextStatus}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `offers/${offer.offerId}`);
    }
  }

  async function handleUpdateFraudReport(e: React.FormEvent) {
    e.preventDefault();
    if (!activeReport) return;
    const ts = isDemo ? new Date().toISOString() : serverTimestamp();
    try {
      await patchRecord(isDemo, 'fraudReports', activeReport.reportId, {
        status: reportDecisionStatus,
        investigatorUid: account.uid,
        finalDecision: reportDecisionStatus,
        decisionReason: reportDecisionReason.trim(),
        updatedAt: ts,
      });
      await sendNotification({
        recipientUid: activeReport.reporterUid,
        recipientRole: activeReport.reporterRole,
        title: `Fraud Report Updated: ${reportDecisionStatus}`,
        message: `Report ${activeReport.reportId} is now ${reportDecisionStatus}: ${reportDecisionReason.trim()}`,
        type: 'fraud_report_update',
        relatedEntityType: 'fraudReport',
        relatedEntityId: activeReport.reportId,
      });
      await writeAuditLog({
        actorUid: account.uid,
        actorRole: 'admin',
        actorEmail: account.email,
        action: 'ADMIN_UPDATE_FRAUD_REPORT',
        targetCollection: 'fraudReports',
        targetId: activeReport.reportId,
        previousStatus: activeReport.status,
        newStatus: reportDecisionStatus,
        reason: reportDecisionReason.trim(),
      });
      setStatusMsg(`Fraud report ${activeReport.reportId} updated to ${reportDecisionStatus}.`);
      setActiveReport(null);
      setReportDecisionReason('');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `fraudReports/${activeReport.reportId}`);
    }
  }

  async function handleCreateBlacklist(e: React.FormEvent) {
    e.preventDefault();
    const ts = isDemo ? new Date().toISOString() : serverTimestamp();
    try {
      const blacklistId = makeId('BLK');
      await writeRecord(isDemo, 'blacklistRecords', blacklistId, {
        blacklistId,
        entityType: blEntityType,
        entityId: blEntityId.trim(),
        entityName: blEntityName.trim(),
        reason: blReason.trim(),
        evidenceSummary: blEvidence.trim(),
        investigationRef: blInvestigationRef.trim(),
        adminUid: account.uid,
        adminName: account.displayName,
        status: 'Active',
        appealStatus: 'None',
        ...(isDemo ? { isDemoData: true } : {}),
        createdAt: ts,
        updatedAt: ts,
      });
      const matchedUser = users.find((u) => u.uid === blEntityId.trim());
      if (matchedUser) {
        await sendNotification({
          recipientUid: matchedUser.uid,
          recipientRole: matchedUser.role,
          title: 'Account Blacklist Notice',
          message: `Your account was placed on the VERIHIRE blacklist (${blacklistId}) following investigation ${blInvestigationRef.trim()}. You may submit a formal appeal.`,
          type: 'blacklist_notice',
          relatedEntityType: 'blacklist',
          relatedEntityId: blacklistId,
        });
      }
      await writeAuditLog({
        actorUid: account.uid,
        actorRole: 'admin',
        actorEmail: account.email,
        action: 'ADMIN_CREATE_BLACKLIST',
        targetCollection: 'blacklistRecords',
        targetId: blacklistId,
        newStatus: 'Active',
        reason: blReason.trim(),
      });
      setStatusMsg(`Blacklist record ${blacklistId} created following investigation ${blInvestigationRef.trim()}.`);
      setBlEntityId('');
      setBlEntityName('');
      setBlInvestigationRef('');
      setBlReason('');
      setBlEvidence('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'blacklistRecords');
    }
  }

  async function handleAppealDecision(decision: 'Approved' | 'Rejected') {
    if (!activeAppeal) return;
    const ts = isDemo ? new Date().toISOString() : serverTimestamp();
    try {
      await patchRecord(isDemo, 'appeals', activeAppeal.appealId, {
        status: decision,
        reviewedByAdminUid: account.uid,
        adminDecisionReason: appealReason.trim() || `${decision} by Administrator.`,
        updatedAt: ts,
      });
      await patchRecord(isDemo, 'blacklistRecords', activeAppeal.blacklistId, {
        appealStatus: decision,
        ...(decision === 'Approved' ? { status: 'Overturned' } : {}),
        updatedAt: ts,
      });
      const appellant = users.find((u) => u.uid === activeAppeal.appellantUid);
      if (appellant) {
        await sendNotification({
          recipientUid: appellant.uid,
          recipientRole: appellant.role,
          title: `Blacklist Appeal ${decision}`,
          message: `Administrator ${decision.toLowerCase()} appeal ${activeAppeal.appealId}: ${appealReason.trim()}`,
          type: 'appeal_decided',
          relatedEntityType: 'appeal',
          relatedEntityId: activeAppeal.appealId,
        });
      }
      await writeAuditLog({
        actorUid: account.uid,
        actorRole: 'admin',
        actorEmail: account.email,
        action: `ADMIN_APPEAL_${decision.toUpperCase()}`,
        targetCollection: 'appeals',
        targetId: activeAppeal.appealId,
        previousStatus: activeAppeal.status,
        newStatus: decision,
        reason: appealReason.trim(),
      });
      setStatusMsg(`Appeal ${activeAppeal.appealId} ${decision}.`);
      setActiveAppeal(null);
      setAppealReason('');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `appeals/${activeAppeal.appealId}`);
    }
  }

  async function handleViewEvidence(evidenceId: string) {
    if (isDemo || evidenceId.startsWith('EV_DEMO')) {
      setStatusMsg(`Demo fraud evidence (${evidenceId}) is stored locally in the demo sandbox.`);
      return;
    }
    const res = await apiFetch(`/api/evidence/${evidenceId}`);
    if (!res.ok) {
      setStatusMsg('Failed to retrieve evidence file.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.download = `${evidenceId}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  return (
    <DashboardShell
      portalTitle="Admin Portal"
      account={account}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      unreadNotifications={stats.openFraud + stats.pendingOrgs + stats.pendingHrs}
      onLogout={onLogout}
    >
      {statusMsg && (
        <div className="mb-6 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
          {statusMsg}
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-5">
            <div>
              <h2 className="text-base font-bold text-slate-900">Platform Governance Console</h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Monitor verification queues, investigate fraud, and seed clearly labeled DEMO DATA for hackathon evaluation.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSeedDemo}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
            >
              <Database className="w-4 h-4" />
              <span>{seeding ? 'Seeding DEMO DATA...' : 'Seed DEMO DATA'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            <button type="button" onClick={() => setActiveTab('users')} className="text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-emerald-400 hover:shadow-sm">
              <p className="text-xs text-slate-500">Candidates / Cos / HR</p>
              <p className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {stats.candidates} / {stats.companies} / {stats.hrs}
              </p>
            </button>
            <button type="button" onClick={() => setActiveTab('offers')} className="text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-emerald-400 hover:shadow-sm">
              <p className="text-xs text-slate-500">Total Offers</p>
              <p className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">{stats.totalOffers}</p>
            </button>
            <button type="button" onClick={() => setActiveTab('offers')} className="text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-emerald-400 hover:shadow-sm">
              <p className="text-xs text-slate-500">Verified / Pending</p>
              <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                {stats.verifiedOffers} / {stats.pendingOffers}
              </p>
            </button>
            <button type="button" onClick={() => setActiveTab('fraud')} className="text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-emerald-400 hover:shadow-sm">
              <p className="text-xs text-slate-500">Open Fraud Reports</p>
              <p className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1">{stats.openFraud}</p>
            </button>
            <button type="button" onClick={() => setActiveTab('blacklist')} className="text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-emerald-400 hover:shadow-sm">
              <p className="text-xs text-slate-500">Active Blacklist</p>
              <p className="text-xl font-bold font-mono tabular-nums text-red-700 mt-1">{stats.activeBlacklist}</p>
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-sm font-bold text-slate-900 mb-4">Verification &amp; Risk Activity Summary</h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={overviewChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0f172a" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search name, email, UID..."
              className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg w-72"
            />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
            >
              <option value="All">All Roles</option>
              <option value="candidate">Candidate</option>
              <option value="hr">HR</option>
              <option value="company">Company</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Name &amp; Email</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Governance Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredUsers.map((u) => (
                    <tr key={u.uid} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">
                          {u.displayName}
                          {u.isDemoData && <span className="ml-2 text-[10px] font-mono text-slate-500">DEMO DATA</span>}
                        </p>
                        <p className="text-xs font-mono text-slate-500">{u.role === 'candidate' ? 'Candidate email protected' : u.email} · {u.uid}</p>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs uppercase">{u.role}</td>
                      <td className="py-3 px-4"><StatusBadge status={u.accountStatus} /></td>
                      <td className="py-3 px-4 text-right space-x-1.5">
                        {u.role !== 'admin' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleUserStatusChange(u, 'active')}
                              className="px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md cursor-pointer"
                            >
                              Activate
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUserStatusChange(u, 'suspended')}
                              className="px-2.5 py-1 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-md cursor-pointer"
                            >
                              Suspend
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'companies' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200">
          {sortedOrgs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No organizations registered yet.</div>
          ) : (
            sortedOrgs.map((o) => (
              <div
                key={o.orgId}
                className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  o.verificationStatus === 'Pending' ? 'bg-amber-50/40' : ''
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-900">{o.name}</h3>
                    <StatusBadge status={o.verificationStatus} />
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    Reg: <span className="font-mono">{o.registrationNumber}</span> · Email: <span className="font-mono">{o.officialEmail}</span> · Industry: {o.industry}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {o.verificationStatus !== 'Verified' && (
                    <button
                      type="button"
                      onClick={() => handleOrgDecision(o, 'Verified')}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
                    >
                      Accept Company
                    </button>
                  )}
                  {o.verificationStatus !== 'Rejected' && (
                    <button
                      type="button"
                      onClick={() => handleOrgDecision(o, 'Rejected')}
                      className="px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer"
                    >
                      Reject
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleOrgDecision(o, 'Suspended')}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
                  >
                    Suspend
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'hrs' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200">
          {sortedHrs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No HR applications registered yet.</div>
          ) : (
            sortedHrs.map((h) => (
              <div
                key={h.uid}
                className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  h.verificationStatus === 'Pending' ? 'bg-amber-50/40' : ''
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-900">{h.fullName}</h3>
                    <StatusBadge status={h.verificationStatus} />
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    {h.designation} at {h.companyName} · <span className="font-mono">{h.workEmail}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedHr(h)}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                  >
                    View Details
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedHr(h)}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg cursor-pointer"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedHr(h)}
                    className="px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg cursor-pointer"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => handleHrDecision(h, 'Suspended')}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                  >
                    Suspend
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'offers' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Offer ID</th>
                  <th className="py-3 px-4">Company &amp; Role</th>
                  <th className="py-3 px-4">Candidate</th>
                  <th className="py-3 px-4">AI Risk</th>
                  <th className="py-3 px-4">Verification</th>
                  <th className="py-3 px-4 text-right">Admin Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {offers.map((o) => (
                  <tr key={o.offerId} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-xs">{o.offerId}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{o.companyName}</p>
                      <p className="text-xs text-slate-500">{o.jobRole}</p>
                    </td>
                    <td className="py-3 px-4 text-xs">{o.candidateName}</td>
                    <td className="py-3 px-4"><StatusBadge status={o.aiRiskLevel} /></td>
                    <td className="py-3 px-4"><StatusBadge status={o.verificationStatus} /></td>
                    <td className="py-3 px-4 text-right space-x-1.5">
                      <button
                        type="button"
                        onClick={() => setAiReviewOffer(o)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md cursor-pointer"
                      >
                        <Bot className="w-3.5 h-3.5" /> AI Review
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedOffer(o)}
                        className="px-2.5 py-1 text-xs font-semibold bg-slate-100 rounded-md cursor-pointer"
                      >
                        Inspect
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdminOfferDecision(o, 'Verified')}
                        className="px-2.5 py-1 text-xs font-semibold text-white bg-emerald-700 rounded-md cursor-pointer"
                      >
                        Verify
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdminOfferDecision(o, 'Rejected')}
                        className="px-2.5 py-1 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-md cursor-pointer"
                      >
                        Reject
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'fraud' && (
        <div className="space-y-6">
          {activeReport && (
            <form onSubmit={handleUpdateFraudReport} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">
                Investigate Fraud Report: {activeReport.reportId} ({activeReport.reportedEntityName})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Investigation Status</label>
                  <select
                    value={reportDecisionStatus}
                    onChange={(e) => setReportDecisionStatus(e.target.value as FraudReport['status'])}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="Under Review">Under Review</option>
                    <option value="Additional Evidence Required">Additional Evidence Required</option>
                    <option value="Resolved">Resolved</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Decision Reason / Findings</label>
                  <input
                    type="text"
                    required
                    value={reportDecisionReason}
                    onChange={(e) => setReportDecisionReason(e.target.value)}
                    placeholder="Record investigation findings..."
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg cursor-pointer">
                  Save Investigation Decision
                </button>
                <button type="button" onClick={() => setActiveReport(null)} className="px-4 py-2 text-xs font-semibold bg-slate-100 rounded-lg cursor-pointer">
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {fraudReports.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">No fraud reports submitted yet.</div>
            ) : (
              fraudReports.map((r) => (
                <div key={r.reportId} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900">{r.reportId}</span>
                      <span className="text-xs font-semibold text-slate-700">{r.category}</span>
                      <StatusBadge status={r.status} />
                    </div>
                    <p className="text-sm font-medium text-slate-900">
                      Reported: {r.reportedEntityName} ({r.reportedEntityType})
                    </p>
                    <p className="text-xs text-slate-600">{r.description}</p>
                    <p className="text-[11px] text-slate-500">
                      Reporter: {r.reporterName} ({r.reporterRole}) · {formatTimestamp(r.createdAt)}
                    </p>
                    {r.decisionReason && (
                      <p className="text-xs text-slate-800"><strong>Findings:</strong> {r.decisionReason}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {r.evidenceDocumentId && (
                      <button
                        type="button"
                        onClick={() => handleViewEvidence(r.evidenceDocumentId!)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
                      >
                        <span>View Evidence</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveReport(r);
                        setReportDecisionStatus(r.status);
                        setReportDecisionReason(r.decisionReason || '');
                      }}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg cursor-pointer"
                    >
                      Investigate
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'blacklist' && (
        <div className="space-y-6">
          <form onSubmit={handleCreateBlacklist} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Create Evidence-Backed Blacklist Record</h3>
            <p className="text-xs text-slate-600">
              Blacklist decisions require an investigation reference and verified evidence summary. Automatic AI blacklisting is strictly prohibited.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Entity Type</label>
                <select
                  value={blEntityType}
                  onChange={(e) => setBlEntityType(e.target.value as 'Candidate' | 'HR' | 'Company')}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Candidate">Candidate</option>
                  <option value="HR">HR</option>
                  <option value="Company">Company</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Entity UID</label>
                <input
                  type="text"
                  required
                  value={blEntityId}
                  onChange={(e) => setBlEntityId(e.target.value)}
                  placeholder="User or Org UID"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Entity Name</label>
                <input
                  type="text"
                  required
                  value={blEntityName}
                  onChange={(e) => setBlEntityName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Investigation Ref ID</label>
                <input
                  type="text"
                  required
                  value={blInvestigationRef}
                  onChange={(e) => setBlInvestigationRef(e.target.value)}
                  placeholder="FRD_..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reason for Blacklist</label>
                <input
                  type="text"
                  required
                  minLength={5}
                  value={blReason}
                  onChange={(e) => setBlReason(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Verified Evidence Summary</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={blEvidence}
                  onChange={(e) => setBlEvidence(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 cursor-pointer">
              Record Blacklist Decision
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {blacklists.map((b) => (
              <div key={b.blacklistId} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-900">{b.blacklistId}</span>
                    <span className="font-semibold text-slate-800">{b.entityName} ({b.entityType})</span>
                    <StatusBadge status={b.status} />
                  </div>
                  <p className="text-slate-700"><strong>Reason:</strong> {b.reason}</p>
                  <p className="text-slate-600"><strong>Evidence:</strong> {b.evidenceSummary} · Ref: <span className="font-mono">{b.investigationRef}</span></p>
                </div>
                <span className="font-mono text-slate-500">Appeal: {b.appealStatus}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'appeals' && (
        <div className="space-y-4">
          {activeAppeal && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                Review Appeal {activeAppeal.appealId} from {activeAppeal.appellantName}
              </h3>
              <textarea
                rows={2}
                value={appealReason}
                onChange={(e) => setAppealReason(e.target.value)}
                placeholder="Administrator ruling reason..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleAppealDecision('Approved')}
                  className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg cursor-pointer"
                >
                  Approve &amp; Overturn Blacklist
                </button>
                <button
                  type="button"
                  onClick={() => handleAppealDecision('Rejected')}
                  className="px-4 py-2 text-xs font-semibold text-white bg-red-700 rounded-lg cursor-pointer"
                >
                  Reject Appeal
                </button>
                <button
                  type="button"
                  onClick={() => setActiveAppeal(null)}
                  className="px-4 py-2 text-xs font-semibold bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {appeals.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">No blacklist appeals submitted.</div>
            ) : (
              appeals.map((a) => (
                <div key={a.appealId} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-slate-900">{a.appealId}</span>
                      <span className="font-semibold text-slate-800">{a.appellantName} ({a.entityType})</span>
                      <StatusBadge status={a.status} />
                    </div>
                    <p className="text-slate-700">{a.explanation}</p>
                    {a.adminDecisionReason && <p className="text-slate-800"><strong>Decision:</strong> {a.adminDecisionReason}</p>}
                  </div>
                  {a.status === 'Submitted' && (
                    <button
                      type="button"
                      onClick={() => setActiveAppeal(a)}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg cursor-pointer"
                    >
                      Review Appeal
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-bold text-slate-900">SHA-256 Hash-Chained Audit Trail</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Append-only audit entries linked sequentially via SHA-256 digests (tamper-evident hash chain; not a public blockchain network).
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Action &amp; Target</th>
                  <th className="py-3 px-4">Transition</th>
                  <th className="py-3 px-4">Entry SHA-256</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {auditLogs.map((log) => (
                  <tr key={log.logId} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-slate-500">{formatTimestamp(log.createdAt)}</td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-slate-900 uppercase">{log.actorRole}</span>
                      <p className="font-mono text-[11px] text-slate-500">{log.actorEmail || log.actorUid}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-mono font-semibold text-slate-900">{log.action}</p>
                      <p className="text-slate-500">{log.targetCollection}/{log.targetId}</p>
                    </td>
                    <td className="py-3 px-4">
                      {log.previousStatus ? `${log.previousStatus} → ` : ''}
                      <span className="font-semibold text-slate-900">{log.newStatus || '—'}</span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600" title={log.entryHash}>
                      {log.entryHash.slice(0, 18)}...
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'analytics' && <TransparencyExplorer />}

      {activeTab === 'settings' && (
        <div className="space-y-6 max-w-3xl">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">System Capabilities &amp; Health</h2>
            {healthInfo && (
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <dt className="text-xs text-slate-500">Firebase Configuration</dt>
                  <dd className="font-semibold text-slate-900 mt-0.5">
                    {healthInfo.firebaseConfigured ? 'Connected' : 'Not Configured'}
                  </dd>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <dt className="text-xs text-slate-500">Gemini AI Verification Engine</dt>
                  <dd className="font-semibold text-slate-900 mt-0.5">
                    {healthInfo.geminiConfigured ? 'Configured (gemini-4-hydrogen)' : 'Unavailable (GEMINI_API_KEY missing)'}
                  </dd>
                </div>
                <div className="sm:col-span-2 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <dt className="text-xs text-slate-500">Cryptographic Digital Signature Check</dt>
                  <dd className="font-semibold text-slate-900 mt-0.5">{healthInfo.signatureValidation}</dd>
                </div>
              </dl>
            )}
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={handleSeedDemo}
                disabled={seeding}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-emerald-700 cursor-pointer"
              >
                <Database className="w-4 h-4" />
                <span>{seeding ? 'Seeding...' : 'Seed / Refresh DEMO DATA'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedHr && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[88vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">HR Verification Details</h2>
                <p className="text-xs text-slate-500">Review the complete HR profile and assigned candidate records.</p>
              </div>
              <button type="button" onClick={() => setSelectedHr(null)} className="px-3 py-1.5 text-xs rounded-lg bg-slate-100">Close</button>
            </div>
            <div className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div><p className="text-xs text-slate-500">Full Name</p><p className="font-semibold">{selectedHr.fullName}</p></div>
                <div><p className="text-xs text-slate-500">Work Email</p><p className="font-semibold break-all">{selectedHr.workEmail}</p></div>
                <div><p className="text-xs text-slate-500">Company</p><p className="font-semibold">{selectedHr.companyName}</p></div>
                <div><p className="text-xs text-slate-500">Designation</p><p className="font-semibold">{selectedHr.designation}</p></div>
                <div><p className="text-xs text-slate-500">Work Contact</p><p className="font-semibold">{selectedHr.workContact || 'Not provided'}</p></div>
                <div><p className="text-xs text-slate-500">Verification Status</p><StatusBadge status={selectedHr.verificationStatus} /></div>
                <div><p className="text-xs text-slate-500">Company Owner UID</p><p className="font-mono text-xs break-all">{selectedHr.companyOwnerUid || 'Not linked'}</p></div>
                <div><p className="text-xs text-slate-500">HR Account UID</p><p className="font-mono text-xs break-all">{selectedHr.uid}</p></div>
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900 mb-2">Candidates Assigned to This HR</h3>
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                  {offers.filter((offer) => offer.assignedHrUid === selectedHr.uid).length === 0 ? (
                    <p className="p-4 text-sm text-slate-500">No candidates are currently assigned to this HR.</p>
                  ) : offers.filter((offer) => offer.assignedHrUid === selectedHr.uid).map((offer) => (
                    <div key={offer.offerId} className="p-3 flex items-center justify-between gap-3">
                      <div><p className="text-sm font-semibold">{offer.candidateName}</p><p className="text-xs text-slate-500">{offer.jobRole} · {offer.offerId}</p></div>
                      <StatusBadge status={offer.verificationStatus} />
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => handleHrDecision(selectedHr, 'Verified')} className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg">Accept HR</button>
                <button type="button" onClick={() => handleHrDecision(selectedHr, 'Rejected')} className="px-4 py-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg">Reject HR</button>
                <button type="button" onClick={async () => { await sendNotification({ recipientUid: selectedHr.uid, recipientRole: 'hr', title: 'Admin Message', message: `Administrator ${account.displayName} has requested you to review your HR profile and verification status.`, type: 'admin_message', relatedEntityType: 'hr', relatedEntityId: selectedHr.uid }); setStatusMsg(`Notification sent to ${selectedHr.fullName}.`); }} className="px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 rounded-lg">Send Notification</button>
              </div>
            </div>
          </div>
        </div>
      )}
      {aiReviewOffer && (
        <AiOfferReviewModal
          offer={aiReviewOffer}
          reviewerRole="admin"
          reviewerUid={account.uid}
          canPersistDecision={false}
          onClose={() => setAiReviewOffer(null)}
        />
      )}
      {selectedOffer && (
        <OfferDetailModal
          offer={selectedOffer}
          viewerRole="admin"
          viewerUid={account.uid}
          onClose={() => setSelectedOffer(null)}
        />
      )}
    </DashboardShell>
  );
}
