import { doc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

/**
 * Seeds clearly tagged DEMO DATA across all collections so hackathon judges
 * can immediately inspect verified offers, pending reviews, consent flows,
 * fraud investigations, blacklist appeals, audit chains, and transparency benchmarks.
 * Must be executed by an authenticated Administrator.
 */
export async function seedDemoEcosystem(adminUid: string, adminEmail: string, adminName: string): Promise<void> {
  const batch = writeBatch(db);

  // 1. Demo Organizations (Verified & Pending)
  const orgs = [
    {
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
      reviewedByAdminUid: adminUid,
      isDemoData: true,
    },
    {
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
      reviewedByAdminUid: adminUid,
      isDemoData: true,
    },
    {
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
    },
  ];

  for (const org of orgs) {
    batch.set(doc(db, 'organizations', org.orgId), {
      ...org,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', org.ownerUid), {
      uid: org.ownerUid,
      email: org.officialEmail,
      displayName: org.name,
      role: 'company',
      accountStatus: org.verificationStatus === 'Verified' ? 'active' : 'pending',
      organizationId: org.orgId,
      organizationName: org.name,
      isDemoData: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 2. Demo HR Professionals
  const hrs = [
    {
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
      reviewedByUid: adminUid,
      isDemoData: true,
    },
    {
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
    },
  ];

  for (const hr of hrs) {
    batch.set(doc(db, 'hrApplications', hr.uid), {
      ...hr,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'hrDirectory', hr.uid), {
      uid: hr.uid,
      fullName: hr.fullName,
      companyName: hr.companyName,
      organizationId: hr.organizationId,
      companyOwnerUid: hr.companyOwnerUid,
      designation: hr.designation,
      verificationStatus: hr.verificationStatus,
      isDemoData: true,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', hr.uid), {
      uid: hr.uid,
      email: hr.workEmail,
      displayName: hr.fullName,
      role: 'hr',
      accountStatus: hr.verificationStatus === 'Verified' ? 'active' : 'pending',
      organizationId: hr.organizationId,
      organizationName: hr.companyName,
      designation: hr.designation,
      isDemoData: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 3. Demo Candidates (Profile + Searchable Directory)
  const candidates = [
    {
      uid: 'DEMO_CAND_AARAV',
      fullName: 'Aarav Patel',
      email: 'aarav.patel@iitb.demo',
      maskedEmail: 'aa***@iitb.demo',
      college: 'IIT Bombay',
      department: 'Computer Science & Engineering',
      graduationYear: 2026,
      allowHrSearch: true,
      hasVerifiedOffers: true,
      offerCount: 2,
    },
    {
      uid: 'DEMO_CAND_PRIYA',
      fullName: 'Priya Iyer',
      email: 'priya.iyer@nitt.demo',
      maskedEmail: 'pr***@nitt.demo',
      college: 'NIT Trichy',
      department: 'Electronics & Communication',
      graduationYear: 2026,
      allowHrSearch: true,
      hasVerifiedOffers: false,
      offerCount: 1,
    },
  ];

  for (const c of candidates) {
    batch.set(doc(db, 'users', c.uid), {
      uid: c.uid,
      email: c.email,
      displayName: c.fullName,
      role: 'candidate',
      accountStatus: 'active',
      isDemoData: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'candidateProfiles', c.uid), {
      uid: c.uid,
      fullName: c.fullName,
      email: c.email,
      college: c.college,
      department: c.department,
      graduationYear: c.graduationYear,
      allowHrSearch: c.allowHrSearch,
      isDemoData: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'candidateDirectory', c.uid), {
      uid: c.uid,
      fullName: c.fullName,
      college: c.college,
      department: c.department,
      graduationYear: c.graduationYear,
      allowHrSearch: c.allowHrSearch,
      maskedEmail: c.maskedEmail,
      hasVerifiedOffers: c.hasVerifiedOffers,
      offerCount: c.offerCount,
      isDemoData: true,
      updatedAt: serverTimestamp(),
    });
  }

  // 4. Demo Offers (Verified, Pending Verification, Rejected) + Consent-gated Compensations
  const demoOffers = [
    {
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
      comp: {
        ctc: 2400000,
        fixedSalary: 1900000,
        variableSalary: 500000,
        grantedHrUids: ['DEMO_HR_ANANYA'],
      },
    },
    {
      offerId: 'OFR-DEMO-2026-102',
      candidateId: 'DEMO_CAND_AARAV',
      candidateEmail: 'aarav.patel@iitb.demo',
      candidateName: 'Aarav Patel',
      companyId: 'DEMO_ORG_FINPULSE',
      companyOwnerUid: 'DEMO_COMP_FINPULSE',
      companyName: 'FinPulse Analytics Ltd',
      assignedHrUid: 'DEMO_HR_ANANYA',
      reviewerUids: ['DEMO_HR_ANANYA'],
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
      comp: {
        ctc: 2850000,
        fixedSalary: 2200000,
        variableSalary: 650000,
        grantedHrUids: [],
      },
    },
    {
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
      comp: {
        ctc: 3200000,
        fixedSalary: 1800000,
        variableSalary: 1400000,
        grantedHrUids: [],
      },
    },
  ];

  for (const item of demoOffers) {
    const { comp, ...offerFields } = item;
    batch.set(doc(db, 'offers', item.offerId), {
      ...offerFields,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'offerCompensations', item.offerId), {
      offerId: item.offerId,
      candidateId: item.candidateId,
      candidateEmail: item.candidateEmail,
      companyOwnerUid: item.companyOwnerUid,
      grantedHrUids: comp.grantedHrUids,
      currency: 'INR',
      ctc: comp.ctc,
      fixedSalary: comp.fixedSalary,
      variableSalary: comp.variableSalary,
      documentFileName: `${item.offerId}.pdf`,
      isDemoData: true,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'aiAnalyses', item.offerId), {
      offerId: item.offerId,
      candidateId: item.candidateId,
      candidateEmail: item.candidateEmail,
      companyOwnerUid: item.companyOwnerUid,
      assignedHrUid: item.assignedHrUid,
      reviewerUids: item.reviewerUids,
      status: 'Completed',
      modelUsed: 'gemini-4-hydrogen (DEMO DATA)',
      ocrUsed: false,
      riskLevel: item.aiRiskLevel === 'High' ? 'High' : item.aiRiskLevel === 'Medium' ? 'Medium' : 'Low',
      confidenceNote: 'DEMO DATA advisory analysis — real Gemini runs on newly uploaded PDFs.',
      extractedCompany: item.companyName,
      extractedCandidate: item.candidateName,
      extractedRole: item.jobRole,
      extractedOfferRef: item.extractedOfferRef,
      salaryMatchStatus: item.aiRiskLevel === 'High' ? 'Mismatch Detected' : 'Matches Submitted',
      suspiciousIndicators:
        item.aiRiskLevel === 'High'
          ? ['Unverified signatory domain on letterhead', 'Offer reference overlaps prior flagged template']
          : [],
      missingInformation: item.aiRiskLevel === 'Medium' ? ['Missing authorized signatory designation'] : [],
      explanation:
        item.aiRiskLevel === 'High'
          ? 'DEMO DATA: Document metadata exhibits template anomalies and conflicting reference identifier. Requires manual verification.'
          : 'DEMO DATA: Extracted entity details align with submitted record; confirmation from issuing organization completes verification.',
      recommendedNextStep:
        item.aiRiskLevel === 'High'
          ? 'Escalate to Admin Fraud Investigation and verify directly with organization.'
          : 'Await company confirmation or HR approval.',
      analyzedAt: serverTimestamp(),
    });
  }

  // 5. Demo Duplicate Alert & Consent Request & Fraud Report & Blacklist
  batch.set(doc(db, 'duplicateAlerts', 'DEMO_ALERT_103'), {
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
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'consentRequests', 'DEMO_CONSENT_101'), {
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
    respondedAt: new Date().toISOString(),
    isDemoData: true,
    requestedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'fraudReports', 'DEMO_FRD_001'), {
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
    investigatorUid: adminUid,
    isDemoData: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'blacklistRecords', 'DEMO_BL_001'), {
    blacklistId: 'DEMO_BL_001',
    entityType: 'HR',
    entityId: 'DEMO_SUSPENDED_RECRUITER',
    entityName: 'Rajeev Verma (Unverified Agency)',
    reason: 'DEMO DATA: Issued forged offer letters impersonating Tier-1 SaaS employers with upfront security deposit demands.',
    evidenceSummary: 'Confirmed forged reference numbers across 3 student submissions and domain spoofing headers.',
    investigationRef: 'DEMO_FRD_001',
    adminUid,
    adminName,
    status: 'Active',
    appealStatus: 'None',
    isDemoData: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 6. Demo Transparency Aggregates (k >= 3 cohort minimum strictly enforced)
  const aggregates = [
    {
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
    },
    {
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
    },
    {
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
    },
    {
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
    },
  ];

  for (const agg of aggregates) {
    batch.set(doc(db, 'transparencyAggregates', agg.aggId), {
      ...agg,
      updatedAt: serverTimestamp(),
    });
  }

  // 7. Initial Demo Audit Log Entry
  batch.set(doc(db, 'auditLogs', 'DEMO_AUD_SEED'), {
    logId: 'DEMO_AUD_SEED',
    actorUid: adminUid,
    actorRole: 'admin',
    actorEmail: adminEmail,
    action: 'SEED_DEMO_ECOSYSTEM',
    targetCollection: 'platform',
    targetId: 'demo_dataset_2026',
    newStatus: 'Seeded',
    reason: 'Administrator initialized DEMO DATA dataset for Verihire demonstration.',
    prevHash: 'GENESIS_VERIHIRE_2026',
    entryHash: 'demo_seed_sha256_verified_anchor_2026',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'demo_seed_batch');
  }
}
