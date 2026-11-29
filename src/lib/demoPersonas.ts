import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
} from './firebase';
import { seedDemoEcosystem } from './demoSeed';
import { makeId, sendNotification, writeAuditLog } from './audit';
import {
  DEMO_ADMIN_ACCOUNT,
  getDemoDocs,
  getDemoUsersByRole,
  setDemoDoc,
  setDemoSessionActive,
} from './demoStore';
import { Organization, UserAccount, UserRole } from '../types/offertrust';

export interface DemoPersonaPreset {
  account: UserAccount;
  subtitle: string;
  badgeText: string;
}

export const CURATED_DEMO_PERSONAS: DemoPersonaPreset[] = [
  {
    account: DEMO_ADMIN_ACCOUNT,
    subtitle: 'Full Platform Governance, Company Approval, Fraud & Blacklist',
    badgeText: 'Demo Admin',
  },
  {
    account: {
      uid: 'DEMO_CAND_AARAV',
      email: 'aarav.patel@iitb.demo',
      displayName: 'Aarav Patel',
      role: 'candidate',
      accountStatus: 'active',
      isDemoData: true,
    },
    subtitle: 'IIT Bombay · B.Tech CSE 2026 · 1 Verified Offer, 1 Pending Offer',
    badgeText: 'Active Candidate',
  },
  {
    account: {
      uid: 'DEMO_CAND_PRIYA',
      email: 'priya.iyer@nitt.demo',
      displayName: 'Priya Iyer',
      role: 'candidate',
      accountStatus: 'active',
      isDemoData: true,
    },
    subtitle: 'NIT Trichy · ECE 2026 · Pending Candidate Verification & Flagged Case',
    badgeText: 'Pending Verification',
  },
  {
    account: {
      uid: 'DEMO_HR_ANANYA',
      email: 'ananya.sharma@apexcloud.demo',
      displayName: 'Ananya Sharma',
      role: 'hr',
      accountStatus: 'active',
      organizationId: 'DEMO_ORG_APEX',
      organizationName: 'Apex Cloud Systems Pvt Ltd',
      designation: 'Lead Talent Partner',
      isDemoData: true,
    },
    subtitle: 'Apex Cloud Systems Pvt Ltd · Lead Talent Partner',
    badgeText: 'Verified HR',
  },
  {
    account: {
      uid: 'DEMO_HR_KABIR',
      email: 'kabir.m@finpulse.demo',
      displayName: 'Kabir Mehta',
      role: 'hr',
      accountStatus: 'pending',
      organizationId: 'DEMO_ORG_FINPULSE',
      organizationName: 'FinPulse Analytics Ltd',
      designation: 'Campus Recruitment Lead',
      isDemoData: true,
    },
    subtitle: 'FinPulse Analytics Ltd · Pending Company Approval',
    badgeText: 'Pending HR',
  },
  {
    account: {
      uid: 'DEMO_COMP_APEX',
      email: 'talent@apexcloud.demo',
      displayName: 'Apex Cloud Systems Pvt Ltd',
      role: 'company',
      accountStatus: 'active',
      organizationId: 'DEMO_ORG_APEX',
      organizationName: 'Apex Cloud Systems Pvt Ltd',
      isDemoData: true,
    },
    subtitle: 'Cloud Infrastructure & DevTools · Verified Employer',
    badgeText: 'Verified Company',
  },
  {
    account: {
      uid: 'DEMO_COMP_FINPULSE',
      email: 'careers@finpulse.demo',
      displayName: 'FinPulse Analytics Ltd',
      role: 'company',
      accountStatus: 'active',
      organizationId: 'DEMO_ORG_FINPULSE',
      organizationName: 'FinPulse Analytics Ltd',
      isDemoData: true,
    },
    subtitle: 'FinTech & Risk Engineering · Verified Employer (Has Pending HR)',
    badgeText: 'Verified Company',
  },
  {
    account: {
      uid: 'DEMO_COMP_ORBIT',
      email: 'hr-ops@orbitpay.demo',
      displayName: 'OrbitPay Ventures',
      role: 'company',
      accountStatus: 'pending',
      organizationId: 'DEMO_ORG_ORBIT',
      organizationName: 'OrbitPay Ventures',
      isDemoData: true,
    },
    subtitle: 'Payments · Pending Admin Verification',
    badgeText: 'Pending Company',
  },
];

export async function ensureAdminAndDemoSeed(
  uid: string,
  email: string,
  displayName: string,
): Promise<UserAccount> {
  const isDesignated =
    email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
  const adminRef = doc(db, 'admins', uid);
  const adminSnap = await getDoc(adminRef);

  if (!adminSnap.exists()) {
    if (!isDesignated) {
      throw new Error(
        `Real Admin setup requires the designated administrator account (${BOOTSTRAPPED_ADMIN_EMAIL}).`,
      );
    }
    await setDoc(adminRef, {
      uid,
      email,
      displayName: displayName || 'Platform Administrator',
      createdAt: serverTimestamp(),
    });
  }

  const userRef = doc(db, 'users', uid);
  const userSnap = await getDoc(userRef);
  let adminAccount: UserAccount;

  if (!userSnap.exists()) {
    adminAccount = {
      uid,
      email,
      displayName: displayName || 'Platform Administrator',
      role: 'admin',
      accountStatus: 'active',
    };
    await setDoc(userRef, {
      ...adminAccount,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    adminAccount = userSnap.data() as UserAccount;
  }

  // Auto-seed the DEMO DATA ecosystem once if not yet present in Firestore
  const markerSnap = await getDoc(doc(db, 'users', 'DEMO_CAND_AARAV'));
  if (!markerSnap.exists()) {
    await seedDemoEcosystem(
      uid,
      email,
      adminAccount.displayName || displayName || 'Platform Administrator',
    );
  }

  return adminAccount;
}

export function fetchDemoAccounts(role?: UserRole): DemoPersonaPreset[] {
  const storeUsers = getDemoUsersByRole(role);
  const presetMap = new Map<string, DemoPersonaPreset>();

  for (const preset of CURATED_DEMO_PERSONAS) {
    if (!role || preset.account.role === role) {
      presetMap.set(preset.account.uid, preset);
    }
  }

  for (const acc of storeUsers) {
    const existing = presetMap.get(acc.uid);
    const statusLabel =
      acc.accountStatus === 'active'
        ? acc.role === 'candidate'
          ? 'Active Candidate'
          : acc.role === 'hr'
            ? 'Verified HR'
            : acc.role === 'company'
              ? 'Verified Company'
              : 'Demo Admin'
        : `${acc.accountStatus.charAt(0).toUpperCase() + acc.accountStatus.slice(1)} ${acc.role.toUpperCase()}`;

    if (existing) {
      presetMap.set(acc.uid, {
        ...existing,
        account: acc,
        badgeText: statusLabel,
      });
    } else {
      presetMap.set(acc.uid, {
        account: acc,
        subtitle: acc.organizationName || 'Custom Demo Email Persona',
        badgeText: statusLabel,
      });
    }
  }

  return Array.from(presetMap.values());
}

export async function createCustomDemoAccount(params: {
  role: 'candidate' | 'hr' | 'company';
  email: string;
  displayName: string;
  orgOrCollege: string;
  designationOrDept: string;
  organizationId?: string;
  autoApprove?: boolean;
}): Promise<UserAccount> {
  const cleanEmail = params.email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Enter a valid demo email address (e.g. rohit@iitd.demo).');
  }
  const cleanName = params.displayName.trim();
  if (!cleanName) {
    throw new Error('Display name is required.');
  }

  // Ensure demo mode is active so audit/notifications route to demoStore
  setDemoSessionActive(true);
  const uid = makeId(`DEMO_${params.role.toUpperCase()}`);
  const ts = new Date().toISOString();

  if (params.role === 'candidate') {
    const account: UserAccount = {
      uid,
      email: cleanEmail,
      displayName: cleanName,
      role: 'candidate',
      accountStatus: 'active',
      isDemoData: true,
    };
    setDemoDoc('users', uid, { ...account, createdAt: ts, updatedAt: ts });
    setDemoDoc('candidateProfiles', uid, {
      uid,
      fullName: cleanName,
      email: cleanEmail,
      college: params.orgOrCollege.trim() || 'Demo Institute of Technology',
      department: params.designationOrDept.trim() || 'Computer Science',
      graduationYear: 2026,
      allowHrSearch: true,
      isDemoData: true,
      createdAt: ts,
      updatedAt: ts,
    });
    const [localPart, domainPart] = cleanEmail.split('@');
    setDemoDoc('candidateDirectory', uid, {
      uid,
      fullName: cleanName,
      college: params.orgOrCollege.trim() || 'Demo Institute of Technology',
      department: params.designationOrDept.trim() || 'Computer Science',
      graduationYear: 2026,
      allowHrSearch: true,
      maskedEmail: domainPart ? `${localPart.slice(0, 2)}***@${domainPart}` : '***',
      hasVerifiedOffers: false,
      offerCount: 0,
      verificationStatus: 'Pending',
      isDemoData: true,
      updatedAt: ts,
    });
    await writeAuditLog({
      actorUid: uid,
      actorRole: 'candidate',
      actorEmail: cleanEmail,
      action: 'CREATE_DEMO_CANDIDATE',
      targetCollection: 'users',
      targetId: uid,
      newStatus: 'active',
      reason: `Created demo candidate ${cleanEmail} (Pending Company/HR profile review)`,
    });
    return account;
  }

  if (params.role === 'hr') {
    const allOrgs = getDemoDocs<Organization>('organizations');
    const matchedOrg =
      (params.organizationId
        ? allOrgs.find((o) => o.orgId === params.organizationId)
        : undefined) ||
      allOrgs.find(
        (o) => o.name.trim().toLowerCase() === params.orgOrCollege.trim().toLowerCase(),
      ) ||
      allOrgs.find((o) => o.verificationStatus === 'Verified');

    const companyName = matchedOrg?.name || params.orgOrCollege.trim() || 'Apex Cloud Systems Pvt Ltd';
    const orgId = matchedOrg?.orgId || 'DEMO_ORG_APEX';
    const companyOwnerUid = matchedOrg?.ownerUid || 'DEMO_COMP_APEX';
    const designation = params.designationOrDept.trim() || 'Talent Acquisition Partner';
    const isApproved = Boolean(params.autoApprove);
    const status = isApproved ? 'active' : 'pending';
    const verificationStatus = isApproved ? 'Verified' : 'Pending';

    const account: UserAccount = {
      uid,
      email: cleanEmail,
      displayName: cleanName,
      role: 'hr',
      accountStatus: status,
      organizationId: orgId,
      organizationName: companyName,
      designation,
      isDemoData: true,
    };
    setDemoDoc('users', uid, { ...account, createdAt: ts, updatedAt: ts });
    setDemoDoc('hrApplications', uid, {
      uid,
      fullName: cleanName,
      workEmail: cleanEmail,
      companyName,
      organizationId: orgId,
      companyOwnerUid,
      designation,
      verificationStatus,
      ...(isApproved ? { reviewReason: 'Auto-approved demo HR persona.', reviewedByUid: companyOwnerUid } : {}),
      isDemoData: true,
      createdAt: ts,
      updatedAt: ts,
    });
    setDemoDoc('hrDirectory', uid, {
      uid,
      fullName: cleanName,
      companyName,
      organizationId: orgId,
      companyOwnerUid,
      designation,
      verificationStatus,
      isDemoData: true,
      updatedAt: ts,
    });
    if (!isApproved && companyOwnerUid) {
      await sendNotification({
        recipientUid: companyOwnerUid,
        recipientRole: 'company',
        title: 'New HR Employee Pending Approval',
        message: `${cleanName} (${designation}) registered under ${companyName}.`,
        type: 'hr_application_submitted',
        relatedEntityType: 'hr',
        relatedEntityId: uid,
      });
    }
    await writeAuditLog({
      actorUid: uid,
      actorRole: 'hr',
      actorEmail: cleanEmail,
      action: 'CREATE_DEMO_HR',
      targetCollection: 'hrApplications',
      targetId: uid,
      newStatus: verificationStatus,
      reason: `Created demo HR persona ${cleanEmail}`,
    });
    return account;
  }

  const orgId = makeId('DEMO_ORG');
  const isApproved = Boolean(params.autoApprove);
  const status = isApproved ? 'active' : 'pending';
  const verificationStatus = isApproved ? 'Verified' : 'Pending';

  const account: UserAccount = {
    uid,
    email: cleanEmail,
    displayName: cleanName,
    role: 'company',
    accountStatus: status,
    organizationId: orgId,
    organizationName: cleanName,
    isDemoData: true,
  };
  setDemoDoc('users', uid, { ...account, createdAt: ts, updatedAt: ts });
  setDemoDoc('organizations', orgId, {
    orgId,
    ownerUid: uid,
    name: cleanName,
    officialEmail: cleanEmail,
    registrationNumber: `DEMO-CIN-${orgId.slice(-6)}`,
    contactPerson: params.designationOrDept.trim() || 'Recruitment Desk',
    industry: params.orgOrCollege.trim() || 'Technology & Software',
    verificationStatus,
    ...(isApproved ? { verificationReason: 'Auto-approved demo employer.', reviewedByAdminUid: 'DEMO_ADMIN' } : {}),
    isDemoData: true,
    createdAt: ts,
    updatedAt: ts,
  });
  await writeAuditLog({
    actorUid: uid,
    actorRole: 'company',
    actorEmail: cleanEmail,
    action: 'CREATE_DEMO_COMPANY',
    targetCollection: 'organizations',
    targetId: orgId,
    newStatus: verificationStatus,
    reason: `Created demo company persona ${cleanEmail}`,
  });
  return account;
}
