import { UserAccount, UserRole } from '../types/offertrust';

export type FilterOp = '==' | 'array-contains' | '>=';

export interface DemoFilter {
  field: string;
  op: FilterOp;
  value: unknown;
}

const STORAGE_KEY = 'verihire_demo_store_v1';

let demoSessionActive = false;

export function setDemoSessionActive(active: boolean) {
  demoSessionActive = active;
}

export function isDemoSessionActive(): boolean {
  return demoSessionActive;
}

function nowIso(): string {
  return new Date().toISOString();
}

function resolveTimestamps(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) return obj.map(resolveTimestamps);
  if (typeof obj === 'object') {
    const rec = obj as Record<string, unknown>;
    // Detect Firestore serverTimestamp() FieldValue sentinel
    if ('_methodName' in rec || (Object.keys(rec).length === 0 && obj.constructor?.name !== 'Object')) {
      return nowIso();
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rec)) {
      if (v && typeof v === 'object' && ('_methodName' in (v as Record<string, unknown>) || (v as { constructor?: { name?: string } }).constructor?.name === 'FieldValue' || (v as { constructor?: { name?: string } }).constructor?.name === 'ServerTimestampTransform')) {
        out[k] = nowIso();
      } else {
        out[k] = resolveTimestamps(v);
      }
    }
    return out;
  }
  return obj;
}

export const DEMO_ADMIN_ACCOUNT: UserAccount = {
  uid: 'DEMO_ADMIN',
  email: 'admin@verihire.demo',
  displayName: 'VERIHIRE Demo Administrator',
  role: 'admin',
  accountStatus: 'active',
  isDemoData: true,
};

function createInitialDemoDb(): Record<string, Record<string, Record<string, unknown>>> {
  const ts = nowIso();

  const users: Record<string, Record<string, unknown>> = {
    DEMO_ADMIN: {
      ...DEMO_ADMIN_ACCOUNT,
      createdAt: ts,
      updatedAt: ts,
    },
    DEMO_COMP_APEX: {
      uid: 'DEMO_COMP_APEX',
      email: 'talent@apexcloud.demo',
      displayName: 'Apex Cloud Systems Pvt Ltd',
      role: 'company',
      accountStatus: 'active',
      organizationId: 'DEMO_ORG_APEX',
      organizationName: 'Apex Cloud Systems Pvt Ltd',
      isDemoData: true,
      createdAt: ts,
      updatedAt: ts,
    },
    DEMO_COMP_FINPULSE: {
      uid: 'DEMO_COMP_FINPULSE',
      email: 'careers@finpulse.demo',
      displayName: 'FinPulse Analytics Ltd',
      role: 'company',
      accountStatus: 'active',
      organizationId: 'DEMO_ORG_FINPULSE',
      organizationName: 'FinPulse Analytics Ltd',
      isDemoData: true,
      createdAt: ts,
      updatedAt: ts,
    },
    DEMO_COMP_ORBIT: {
      uid: 'DEMO_COMP_ORBIT',
      email: 'hr-ops@orbitpay.demo',
      displayName: 'OrbitPay Ventures',
      role: 'company',
      accountStatus: 'pending',
      organizationId: 'DEMO_ORG_ORBIT',
      organizationName: 'OrbitPay Ventures',
      isDemoData: true,
      createdAt: ts,
      updatedAt: ts,
    },
    DEMO_HR_ANANYA: {
      uid: 'DEMO_HR_ANANYA',
      email: 'ananya.sharma@apexcloud.demo',
      displayName: 'Ananya Sharma',
      role: 'hr',
      accountStatus: 'active',
      organizationId: 'DEMO_ORG_APEX',
      organizationName: 'Apex Cloud Systems Pvt Ltd',
      designation: 'Lead Talent Partner',
      isDemoData: true,
      createdAt: ts,
      updatedAt: ts,
    },
    DEMO_HR_KABIR: {
      uid: 'DEMO_HR_KABIR',
      email: 'kabir.m@finpulse.demo',
      displayName: 'Kabir Mehta',
      role: 'hr',
      accountStatus: 'pending',
      organizationId: 'DEMO_ORG_FINPULSE',
      organizationName: 'FinPulse Analytics Ltd',
      designation: 'Campus Recruitment Lead',
      isDemoData: true,
      createdAt: ts,
      updatedAt: ts,
    },
    DEMO_CAND_AARAV: {
      uid: 'DEMO_CAND_AARAV',
      email: 'aarav.patel@iitb.demo',
      displayName: 'Aarav Patel',
      role: 'candidate',
      accountStatus: 'active',
      isDemoData: true,
      createdAt: ts,
      updatedAt: ts,
    },
    DEMO_CAND_PRIYA: {
      uid: 'DEMO_CAND_PRIYA',
      email: 'priya.iyer@nitt.demo',
      displayName: 'Priya Iyer',
      role: 'candidate',
      accountStatus: 'active',
      isDemoData: true,
      createdAt: ts,
      updatedAt: ts,
    },
  };

  const organizations: Record<string, Record<string, unknown>> = {
    DEMO_ORG_APEX: {
      orgId: 'DEMO_ORG_APEX',
      ownerUid: 'DEMO_COMP_APEX',
      name: 'Apex Cloud Systems Pvt Ltd',
      officialEmail: 'talent@apexcloud.demo',
      registrationNumber: 'CIN-U72900KA2021PTC148201',
      website: 'https://apexcloud.example.com',
      contactPerson: 'Vikram Nair',
      industry: 'Cloud Infrastructure & DevTools',
      verificationStatus: 'Verified',
      verificationReason: 'Verified against corporate registry and official domain ownership (DEMO DATA).',
      reviewedByAdminUid: 'DEMO_ADMIN',
      isDemoData: true,
      createdAt: ts,
      updatedAt: ts,
    },
    DEMO_ORG_FINPULSE: {
      orgId: 'DEMO_ORG_FINPULSE',
      ownerUid: 'DEMO_COMP_FINPULSE',
      name: 'FinPulse Analytics Ltd',
      officialEmail: 'careers@finpulse.demo',
      registrationNumber: 'CIN-U67190MH2019PTC329104',
      website: 'https://finpulse.example.com',
      contactPerson: 'Meera Krishnan',
      industry: 'FinTech & Risk Engineering',
      verificationStatus: 'Verified',
      verificationReason: 'Corporate KYC and signatory verification completed (DEMO DATA).',
      reviewedByAdminUid: 'DEMO_ADMIN',
      isDemoData: true,
      createdAt: ts,
      updatedAt: ts,
    },
    DEMO_ORG_ORBIT: {
      orgId: 'DEMO_ORG_ORBIT',
      ownerUid: 'DEMO_COMP_ORBIT',
      name: 'OrbitPay Ventures',
      officialEmail: 'hr-ops@orbitpay.demo',
      registrationNumber: 'CIN-U74999DL2024PTC401290',
      website: 'https://orbitpay.example.com',
      contactPerson: 'Rohan Kulkarni',
      industry: 'Payments',
      verificationStatus: 'Pending',
      isDemoData: true,
      createdAt: ts,
      updatedAt: ts,
    },
  };

  const hrApplications: Record<string, Record<string, unknown>> = {
    DEMO_HR_ANANYA: {
      uid: 'DEMO_HR_ANANYA',
      fullName: 'Ananya Sharma',
      workEmail: 'ananya.sharma@apexcloud.demo',
      companyName: 'Apex Cloud Systems Pvt Ltd',
      organizationId: 'DEMO_ORG_APEX',
      companyOwnerUid: 'DEMO_COMP_APEX',
      designation: 'Lead Talent Partner',
      workContact: '+91-80-4100-9200',
      verificationStatus: 'Verified',
      reviewReason: 'Confirmed by Apex Cloud Systems HR Operations (DEMO DATA).',
      reviewedByUid: 'DEMO_COMP_APEX',
      isDemoData: true,
      createdAt: ts,
      updatedAt: ts,
    },
    DEMO_HR_KABIR: {
      uid: 'DEMO_HR_KABIR',
      fullName: 'Kabir Mehta',
      workEmail: 'kabir.m@finpulse.demo',
      companyName: 'FinPulse Analytics Ltd',
      organizationId: 'DEMO_ORG_FINPULSE',
      companyOwnerUid: 'DEMO_COMP_FINPULSE',
      designation: 'Campus Recruitment Lead',
      workContact: '+91-22-6700-4410',
      verificationStatus: 'Pending',
      isDemoData: true,
      createdAt: ts,
      updatedAt: ts,
    },
  };

  const hrDirectory: Record<string, Record<string, unknown>> = {
    DEMO_HR_ANANYA: {
      uid: 'DEMO_HR_ANANYA',
      fullName: 'Ananya Sharma',
      companyName: 'Apex Cloud Systems Pvt Ltd',
      organizationId: 'DEMO_ORG_APEX',
      companyOwnerUid: 'DEMO_COMP_APEX',
      designation: 'Lead Talent Partner',
      verificationStatus: 'Verified',
      isDemoData: true,
      updatedAt: ts,
    },
    DEMO_HR_KABIR: {
      uid: 'DEMO_HR_KABIR',
      fullName: 'Kabir Mehta',
      companyName: 'FinPulse Analytics Ltd',
      organizationId: 'DEMO_ORG_FINPULSE',
      companyOwnerUid: 'DEMO_COMP_FINPULSE',
      designation: 'Campus Recruitment Lead',
      verificationStatus: 'Pending',
      isDemoData: true,
      updatedAt: ts,
    },
  };

  const candidateProfiles: Record<string, Record<string, unknown>> = {
    DEMO_CAND_AARAV: {
      uid: 'DEMO_CAND_AARAV',
      fullName: 'Aarav Patel',
      email: 'aarav.patel@iitb.demo',
      college: 'IIT Bombay',
      department: 'Computer Science & Engineering',
      graduationYear: 2026,
      allowHrSearch: true,
      isDemoData: true,
      createdAt: ts,
      updatedAt: ts,
    },
    DEMO_CAND_PRIYA: {
      uid: 'DEMO_CAND_PRIYA',
      fullName: 'Priya Iyer',
      email: 'priya.iyer@nitt.demo',
      college: 'NIT Trichy',
      department: 'Electronics & Communication',
      graduationYear: 2026,
      allowHrSearch: true,
      isDemoData: true,
      createdAt: ts,
      updatedAt: ts,
    },
  };

  const candidateDirectory: Record<string, Record<string, unknown>> = {
    DEMO_CAND_AARAV: {
      uid: 'DEMO_CAND_AARAV',
      fullName: 'Aarav Patel',
      college: 'IIT Bombay',
      department: 'Computer Science & Engineering',
      graduationYear: 2026,
      allowHrSearch: true,
      maskedEmail: 'aa***@iitb.demo',
      hasVerifiedOffers: true,
      offerCount: 2,
      verificationStatus: 'Verified',
      reviewedByUid: 'DEMO_HR_ANANYA',
      reviewedByName: 'Ananya Sharma',
      reviewedByRole: 'hr',
      reviewNote: 'Verified candidate academic & offer profile.',
      isDemoData: true,
      updatedAt: ts,
    },
    DEMO_CAND_PRIYA: {
      uid: 'DEMO_CAND_PRIYA',
      fullName: 'Priya Iyer',
      college: 'NIT Trichy',
      department: 'Electronics & Communication',
      graduationYear: 2026,
      allowHrSearch: true,
      maskedEmail: 'pr***@nitt.demo',
      hasVerifiedOffers: false,
      offerCount: 1,
      verificationStatus: 'Pending',
      isDemoData: true,
      updatedAt: ts,
    },
  };

  const offers: Record<string, Record<string, unknown>> = {
    'OFR-DEMO-2026-101': {
      offerId: 'OFR-DEMO-2026-101',
      candidateId: 'DEMO_CAND_AARAV',
      candidateEmail: 'aarav.patel@iitb.demo',
      candidateName: 'Aarav Patel',
      companyId: 'DEMO_ORG_APEX',
      companyOwnerUid: 'DEMO_COMP_APEX',
      companyName: 'Apex Cloud Systems Pvt Ltd',
      assignedHrUid: 'DEMO_HR_ANANYA',
      reviewerUids: ['DEMO_HR_ANANYA'],
      jobRole: 'Software Development Engineer I',
      department: 'Distributed Storage',
      location: 'Bengaluru',
      offerDate: '2026-10-14',
      joiningDate: '2027-06-15',
      expiryDate: '2026-11-30',
      sourceType: 'company_issued',
      verificationStatus: 'Verified',
      employmentStatus: 'Accepted',
      signatureCheckStatus: 'Company Confirmed',
      companyConfirmed: true,
      aiRiskLevel: 'Low',
      duplicateFlag: false,
      documentSha256: '4b825dc642cb6eb9a060e54bf8d69288fbee4904a12f09c0018e9f87c1e1d402',
      extractedOfferRef: 'APEX-2026-SDE-881',
      isDemoData: true,
      createdByUid: 'DEMO_COMP_APEX',
      createdAt: ts,
      updatedAt: ts,
    },
    'OFR-DEMO-2026-102': {
      offerId: 'OFR-DEMO-2026-102',
      candidateId: 'DEMO_CAND_AARAV',
      candidateEmail: 'aarav.patel@iitb.demo',
      candidateName: 'Aarav Patel',
      companyId: 'DEMO_ORG_FINPULSE',
      companyOwnerUid: 'DEMO_COMP_FINPULSE',
      companyName: 'FinPulse Analytics Ltd',
      assignedHrUid: 'DEMO_HR_ANANYA',
      reviewerUids: ['DEMO_HR_ANANYA', 'DEMO_HR_KABIR'],
      jobRole: 'Quantitative Systems Engineer',
      department: 'Risk Platform',
      location: 'Mumbai',
      offerDate: '2026-11-05',
      joiningDate: '2027-07-01',
      expiryDate: '2026-12-10',
      sourceType: 'candidate_uploaded',
      verificationStatus: 'Pending Verification',
      employmentStatus: 'Offered',
      signatureCheckStatus: 'Manual Verification Required',
      companyConfirmed: false,
      aiRiskLevel: 'Medium',
      duplicateFlag: false,
      documentSha256: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
      extractedOfferRef: 'FP-BLR-2026-44',
      isDemoData: true,
      createdByUid: 'DEMO_CAND_AARAV',
      createdAt: ts,
      updatedAt: ts,
    },
    'OFR-DEMO-2026-103': {
      offerId: 'OFR-DEMO-2026-103',
      candidateId: 'DEMO_CAND_PRIYA',
      candidateEmail: 'priya.iyer@nitt.demo',
      candidateName: 'Priya Iyer',
      companyId: 'DEMO_ORG_ORBIT',
      companyOwnerUid: 'DEMO_COMP_ORBIT',
      companyName: 'OrbitPay Ventures',
      assignedHrUid: 'DEMO_HR_ANANYA',
      reviewerUids: ['DEMO_HR_ANANYA'],
      jobRole: 'Backend Engineer',
      department: 'Core Ledger',
      location: 'Gurugram',
      offerDate: '2026-11-12',
      joiningDate: '2027-06-01',
      expiryDate: '2026-12-01',
      sourceType: 'candidate_uploaded',
      verificationStatus: 'Rejected',
      employmentStatus: 'Declined',
      signatureCheckStatus: 'Manual Verification Required',
      companyConfirmed: false,
      aiRiskLevel: 'High',
      duplicateFlag: true,
      documentSha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      extractedOfferRef: 'ORB-FAKE-909',
      rejectionReason: 'Issuing domain and reference ID could not be corroborated by OrbitPay official recruitment team (DEMO DATA).',
      isDemoData: true,
      createdByUid: 'DEMO_CAND_PRIYA',
      createdAt: ts,
      updatedAt: ts,
    },
  };

  const offerCompensations: Record<string, Record<string, unknown>> = {
    'OFR-DEMO-2026-101': {
      offerId: 'OFR-DEMO-2026-101',
      candidateId: 'DEMO_CAND_AARAV',
      candidateEmail: 'aarav.patel@iitb.demo',
      companyOwnerUid: 'DEMO_COMP_APEX',
      grantedHrUids: ['DEMO_HR_ANANYA'],
      currency: 'INR',
      ctc: 2400000,
      fixedSalary: 1900000,
      variableSalary: 500000,
      documentFileName: 'OFR-DEMO-2026-101.pdf',
      isDemoData: true,
      updatedAt: ts,
    },
    'OFR-DEMO-2026-102': {
      offerId: 'OFR-DEMO-2026-102',
      candidateId: 'DEMO_CAND_AARAV',
      candidateEmail: 'aarav.patel@iitb.demo',
      companyOwnerUid: 'DEMO_COMP_FINPULSE',
      grantedHrUids: [],
      currency: 'INR',
      ctc: 2850000,
      fixedSalary: 2200000,
      variableSalary: 650000,
      documentFileName: 'OFR-DEMO-2026-102.pdf',
      isDemoData: true,
      updatedAt: ts,
    },
    'OFR-DEMO-2026-103': {
      offerId: 'OFR-DEMO-2026-103',
      candidateId: 'DEMO_CAND_PRIYA',
      candidateEmail: 'priya.iyer@nitt.demo',
      companyOwnerUid: 'DEMO_COMP_ORBIT',
      grantedHrUids: [],
      currency: 'INR',
      ctc: 3200000,
      fixedSalary: 1800000,
      variableSalary: 1400000,
      documentFileName: 'OFR-DEMO-2026-103.pdf',
      isDemoData: true,
      updatedAt: ts,
    },
  };

  const aiAnalyses: Record<string, Record<string, unknown>> = {
    'OFR-DEMO-2026-101': {
      offerId: 'OFR-DEMO-2026-101',
      candidateId: 'DEMO_CAND_AARAV',
      candidateEmail: 'aarav.patel@iitb.demo',
      companyOwnerUid: 'DEMO_COMP_APEX',
      assignedHrUid: 'DEMO_HR_ANANYA',
      reviewerUids: ['DEMO_HR_ANANYA'],
      status: 'Completed',
      modelUsed: 'gemini-4-hydrogen (DEMO DATA)',
      ocrUsed: false,
      riskLevel: 'Low',
      confidenceNote: 'DEMO DATA advisory analysis — click AI Review to run live Gemini screening.',
      extractedCompany: 'Apex Cloud Systems Pvt Ltd',
      extractedCandidate: 'Aarav Patel',
      extractedRole: 'Software Development Engineer I',
      extractedOfferRef: 'APEX-2026-SDE-881',
      salaryMatchStatus: 'Matches Submitted',
      suspiciousIndicators: [],
      missingInformation: [],
      explanation: 'DEMO DATA: Extracted entity details align with official employer-issued offer record.',
      recommendedNextStep: 'Official record confirmed.',
      analyzedAt: ts,
    },
    'OFR-DEMO-2026-102': {
      offerId: 'OFR-DEMO-2026-102',
      candidateId: 'DEMO_CAND_AARAV',
      candidateEmail: 'aarav.patel@iitb.demo',
      companyOwnerUid: 'DEMO_COMP_FINPULSE',
      assignedHrUid: 'DEMO_HR_ANANYA',
      reviewerUids: ['DEMO_HR_ANANYA', 'DEMO_HR_KABIR'],
      status: 'Completed',
      modelUsed: 'gemini-4-hydrogen (DEMO DATA)',
      ocrUsed: false,
      riskLevel: 'Medium',
      confidenceNote: 'DEMO DATA advisory analysis — awaiting HR or Company verification.',
      extractedCompany: 'FinPulse Analytics Ltd',
      extractedCandidate: 'Aarav Patel',
      extractedRole: 'Quantitative Systems Engineer',
      extractedOfferRef: 'FP-BLR-2026-44',
      salaryMatchStatus: 'Matches Submitted',
      suspiciousIndicators: [],
      missingInformation: ['Missing authorized signatory designation'],
      explanation: 'DEMO DATA: Candidate-uploaded offer matches company details; confirmation from HR or FinPulse completes verification.',
      recommendedNextStep: 'Await company confirmation or HR approval.',
      analyzedAt: ts,
    },
    'OFR-DEMO-2026-103': {
      offerId: 'OFR-DEMO-2026-103',
      candidateId: 'DEMO_CAND_PRIYA',
      candidateEmail: 'priya.iyer@nitt.demo',
      companyOwnerUid: 'DEMO_COMP_ORBIT',
      assignedHrUid: 'DEMO_HR_ANANYA',
      reviewerUids: ['DEMO_HR_ANANYA'],
      status: 'Completed',
      modelUsed: 'gemini-4-hydrogen (DEMO DATA)',
      ocrUsed: false,
      riskLevel: 'High',
      confidenceNote: 'DEMO DATA advisory analysis — flagged high-risk template anomaly.',
      extractedCompany: 'OrbitPay Ventures',
      extractedCandidate: 'Priya Iyer',
      extractedRole: 'Backend Engineer',
      extractedOfferRef: 'ORB-FAKE-909',
      salaryMatchStatus: 'Mismatch Detected',
      suspiciousIndicators: ['Unverified signatory domain on letterhead', 'Offer reference overlaps prior flagged template'],
      missingInformation: [],
      explanation: 'DEMO DATA: Document metadata exhibits template anomalies and conflicting reference identifier. Requires manual verification.',
      recommendedNextStep: 'Escalate to Admin Fraud Investigation and verify directly with organization.',
      analyzedAt: ts,
    },
  };

  const notifications: Record<string, Record<string, unknown>> = {
    NTF_DEMO_1: {
      notifId: 'NTF_DEMO_1',
      recipientUid: 'DEMO_CAND_AARAV',
      recipientRole: 'candidate',
      title: 'Official Offer Verified',
      message: 'Apex Cloud Systems Pvt Ltd issued & confirmed offer OFR-DEMO-2026-101.',
      type: 'offer_verified',
      relatedEntityType: 'offer',
      relatedEntityId: 'OFR-DEMO-2026-101',
      read: false,
      createdAt: ts,
    },
    NTF_DEMO_2: {
      notifId: 'NTF_DEMO_2',
      recipientUid: 'DEMO_CAND_AARAV',
      recipientRole: 'candidate',
      title: 'Offer Pending Verification',
      message: 'FinPulse Analytics offer OFR-DEMO-2026-102 is queued for HR & Company confirmation.',
      type: 'offer_uploaded',
      relatedEntityType: 'offer',
      relatedEntityId: 'OFR-DEMO-2026-102',
      read: false,
      createdAt: ts,
    },
    NTF_DEMO_3: {
      notifId: 'NTF_DEMO_3',
      recipientUid: 'DEMO_HR_ANANYA',
      recipientRole: 'hr',
      title: 'Pending Verification Request',
      message: 'Aarav Patel uploaded offer OFR-DEMO-2026-102 for verification review.',
      type: 'verification_request',
      relatedEntityType: 'offer',
      relatedEntityId: 'OFR-DEMO-2026-102',
      read: false,
      createdAt: ts,
    },
    NTF_DEMO_4: {
      notifId: 'NTF_DEMO_4',
      recipientUid: 'DEMO_COMP_FINPULSE',
      recipientRole: 'company',
      title: 'New HR Employee Pending Approval',
      message: 'Kabir Mehta (Campus Recruitment Lead) registered for FinPulse Analytics Ltd.',
      type: 'hr_application_submitted',
      relatedEntityType: 'hr',
      relatedEntityId: 'DEMO_HR_KABIR',
      read: false,
      createdAt: ts,
    },
  };

  const duplicateAlerts: Record<string, Record<string, unknown>> = {
    DEMO_ALERT_103: {
      alertId: 'DEMO_ALERT_103',
      offerId: 'OFR-DEMO-2026-103',
      conflictingOfferId: 'OFR-DEMO-2026-101',
      candidateId: 'DEMO_CAND_PRIYA',
      companyOwnerUid: 'DEMO_COMP_ORBIT',
      assignedHrUid: 'DEMO_HR_ANANYA',
      reviewerUids: ['DEMO_HR_ANANYA'],
      matchType: 'similar_offer_record',
      severity: 'High',
      reason: 'DEMO DATA: Offer template structure and reference prefix matched an unverified external submission.',
      status: 'Open',
      createdAt: ts,
    },
  };

  const consentRequests: Record<string, Record<string, unknown>> = {
    DEMO_CONSENT_101: {
      consentId: 'DEMO_CONSENT_101',
      candidateId: 'DEMO_CAND_AARAV',
      candidateName: 'Aarav Patel',
      offerId: 'OFR-DEMO-2026-101',
      offerRole: 'Software Development Engineer I',
      companyName: 'Apex Cloud Systems Pvt Ltd',
      hrUid: 'DEMO_HR_ANANYA',
      hrName: 'Ananya Sharma',
      hrOrgName: 'Apex Cloud Systems Pvt Ltd',
      requestedFields: ['Total CTC', 'Fixed Compensation', 'Variable Compensation'],
      reason: 'DEMO DATA: Verify competing compensation parity prior to final onboarding package.',
      status: 'Approved',
      respondedAt: ts,
      isDemoData: true,
      requestedAt: ts,
      updatedAt: ts,
    },
  };

  const fraudReports: Record<string, Record<string, unknown>> = {
    DEMO_FRD_001: {
      reportId: 'DEMO_FRD_001',
      reporterUid: 'DEMO_CAND_PRIYA',
      reporterRole: 'candidate',
      reporterName: 'Priya Iyer',
      category: 'Fake Offer Letter',
      reportedEntityType: 'Offer',
      reportedEntityId: 'OFR-DEMO-2026-103',
      reportedEntityName: 'OrbitPay Ventures (External Recruiter)',
      relatedOfferId: 'OFR-DEMO-2026-103',
      description: 'DEMO DATA: Received an unsolicited offer letter requesting an upfront refundable equipment deposit via personal UPI.',
      status: 'Under Review',
      investigatorUid: 'DEMO_ADMIN',
      isDemoData: true,
      createdAt: ts,
      updatedAt: ts,
    },
  };

  const blacklistRecords: Record<string, Record<string, unknown>> = {
    DEMO_BL_001: {
      blacklistId: 'DEMO_BL_001',
      entityType: 'HR',
      entityId: 'DEMO_SUSPENDED_RECRUITER',
      entityName: 'Rajeev Verma (Unverified Agency)',
      reason: 'DEMO DATA: Issued forged offer letters impersonating Tier-1 SaaS employers with upfront security deposit demands.',
      evidenceSummary: 'Confirmed forged reference numbers across 3 student submissions and domain spoofing headers.',
      investigationRef: 'DEMO_FRD_001',
      adminUid: 'DEMO_ADMIN',
      adminName: 'VERIHIRE Demo Administrator',
      status: 'Active',
      appealStatus: 'None',
      isDemoData: true,
      createdAt: ts,
      updatedAt: ts,
    },
  };

  const transparencyAggregates: Record<string, Record<string, unknown>> = {
    AGG_APEX_SDE1: {
      aggId: 'AGG_APEX_SDE1',
      companyName: 'Apex Cloud Systems Pvt Ltd',
      jobRole: 'Software Development Engineer I',
      location: 'Bengaluru',
      sampleCount: 18,
      verifiedCount: 16,
      minCtc: 2100000,
      maxCtc: 2650000,
      medianCtc: 2400000,
      avgFixedPct: 79,
      avgVariablePct: 21,
      isDemoData: true,
      updatedAt: ts,
    },
    AGG_FINPULSE_QUANT: {
      aggId: 'AGG_FINPULSE_QUANT',
      companyName: 'FinPulse Analytics Ltd',
      jobRole: 'Quantitative Systems Engineer',
      location: 'Mumbai',
      sampleCount: 11,
      verifiedCount: 9,
      minCtc: 2500000,
      maxCtc: 3100000,
      medianCtc: 2800000,
      avgFixedPct: 76,
      avgVariablePct: 24,
      isDemoData: true,
      updatedAt: ts,
    },
    AGG_CLOUD_DATA: {
      aggId: 'AGG_CLOUD_DATA',
      companyName: 'Apex Cloud Systems Pvt Ltd',
      jobRole: 'Data Platform Engineer',
      location: 'Hyderabad',
      sampleCount: 9,
      verifiedCount: 8,
      minCtc: 1950000,
      maxCtc: 2450000,
      medianCtc: 2200000,
      avgFixedPct: 82,
      avgVariablePct: 18,
      isDemoData: true,
      updatedAt: ts,
    },
    AGG_FINPULSE_PROD: {
      aggId: 'AGG_FINPULSE_PROD',
      companyName: 'FinPulse Analytics Ltd',
      jobRole: 'Product Analyst',
      location: 'Pune',
      sampleCount: 14,
      verifiedCount: 12,
      minCtc: 1450000,
      maxCtc: 1850000,
      medianCtc: 1650000,
      avgFixedPct: 85,
      avgVariablePct: 15,
      isDemoData: true,
      updatedAt: ts,
    },
  };

  const auditLogs: Record<string, Record<string, unknown>> = {
    DEMO_AUD_SEED: {
      logId: 'DEMO_AUD_SEED',
      actorUid: 'DEMO_ADMIN',
      actorRole: 'admin',
      actorEmail: 'admin@verihire.demo',
      action: 'SEED_DEMO_ECOSYSTEM',
      targetCollection: 'platform',
      targetId: 'demo_dataset_2026',
      newStatus: 'Seeded',
      reason: 'Initialized VERIHIRE judge prototype dataset.',
      prevHash: 'GENESIS_VERIHIRE_2026',
      entryHash: 'demo_seed_sha256_verified_anchor_2026',
      createdAt: ts,
    },
  };

  return {
    users,
    organizations,
    hrApplications,
    hrDirectory,
    candidateProfiles,
    candidateDirectory,
    offers,
    offerCompensations,
    offerDocuments: {},
    aiAnalyses,
    verificationRecords: {},
    duplicateAlerts,
    consentRequests,
    notifications,
    fraudReports,
    blacklistRecords,
    appeals: {},
    auditLogs,
    transparencyAggregates,
  };
}

let memoryDb: Record<string, Record<string, Record<string, unknown>>> | null = null;
const listeners = new Set<() => void>();

function loadStore(): Record<string, Record<string, Record<string, unknown>>> {
  if (memoryDb) return memoryDb;
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, Record<string, Record<string, unknown>>>;
      if (parsed && parsed.users && parsed.organizations) {
        memoryDb = parsed;
        return memoryDb;
      }
    }
  } catch {
    // Fallback to initial seed
  }
  memoryDb = createInitialDemoDb();
  persistStore();
  return memoryDb;
}

function persistStore() {
  if (!memoryDb) return;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryDb));
    }
  } catch {
    // Ignore storage quota errors
  }
  listeners.forEach((fn) => fn());
}

export function resetDemoStore() {
  memoryDb = createInitialDemoDb();
  persistStore();
}

function matchesFilters(item: Record<string, unknown>, filters: DemoFilter[] = []): boolean {
  for (const f of filters) {
    const val = item[f.field];
    if (f.op === '==') {
      if (val !== f.value) return false;
    } else if (f.op === 'array-contains') {
      if (!Array.isArray(val) || !val.includes(f.value)) return false;
    } else if (f.op === '>=') {
      if (typeof val !== 'number' || typeof f.value !== 'number' || val < f.value) return false;
    }
  }
  return true;
}

export function getDemoDocs<T = Record<string, unknown>>(
  collectionName: string,
  filters: DemoFilter[] = [],
): T[] {
  const store = loadStore();
  const col = store[collectionName] || {};
  return Object.values(col)
    .filter((item) => matchesFilters(item, filters))
    .map((item) => structuredClone(item) as T);
}

export function getDemoDoc<T = Record<string, unknown>>(
  collectionName: string,
  docId: string,
): T | null {
  const store = loadStore();
  const item = store[collectionName]?.[docId];
  return item ? (structuredClone(item) as T) : null;
}

export function setDemoDoc(
  collectionName: string,
  docId: string,
  data: Record<string, unknown>,
): void {
  const store = loadStore();
  if (!store[collectionName]) store[collectionName] = {};
  store[collectionName][docId] = resolveTimestamps(data) as Record<string, unknown>;
  persistStore();
}

export function updateDemoDoc(
  collectionName: string,
  docId: string,
  patch: Record<string, unknown>,
): void {
  const store = loadStore();
  if (!store[collectionName]) store[collectionName] = {};
  const existing = store[collectionName][docId] || {};
  store[collectionName][docId] = {
    ...existing,
    ...(resolveTimestamps(patch) as Record<string, unknown>),
  };
  persistStore();
}

export function subscribeDemoCollection<T = Record<string, unknown>>(
  collectionName: string,
  filters: DemoFilter[],
  onData: (items: T[]) => void,
): () => void {
  const emit = () => {
    onData(getDemoDocs<T>(collectionName, filters));
  };
  emit();
  listeners.add(emit);
  return () => {
    listeners.delete(emit);
  };
}

export function getDemoUsersByRole(role?: UserRole): UserAccount[] {
  const all = getDemoDocs<UserAccount>('users');
  if (!role) return all;
  return all.filter((u) => u.role === role);
}
