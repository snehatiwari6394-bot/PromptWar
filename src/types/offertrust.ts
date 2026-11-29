export type UserRole = 'candidate' | 'hr' | 'company' | 'admin';
export type AccountStatus = 'active' | 'pending' | 'rejected' | 'suspended';
export type OrgVerificationStatus = 'Pending' | 'Verified' | 'Rejected' | 'Suspended';
export type OfferVerificationStatus = 'Pending Verification' | 'Verified' | 'Rejected' | 'Expired';
export type OfferEmploymentStatus = 'Offered' | 'Accepted' | 'Declined' | 'Withdrawn' | 'Joined';
export type SignatureCheckStatus = 'Manual Verification Required' | 'Signature Check Unavailable' | 'Company Confirmed';
export type AiRiskLevel = 'Low' | 'Medium' | 'High' | 'Unavailable' | 'Pending';
export type ConsentStatus = 'Pending' | 'Approved' | 'Rejected' | 'Revoked';
export type FraudReportStatus = 'Submitted' | 'Under Review' | 'Additional Evidence Required' | 'Resolved' | 'Rejected';

export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  NAME_MAX: 120,
  ORG_MAX: 160,
  EMAIL_MAX: 200,
  ROLE_MAX: 140,
  REASON_MAX: 600,
  DESCRIPTION_MAX: 1500,
};

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  accountStatus: AccountStatus;
  organizationId?: string;
  organizationName?: string;
  designation?: string;
  phone?: string;
  isDemoData?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CandidateProfile {
  uid: string;
  fullName: string;
  email: string;
  college: string;
  department: string;
  graduationYear: number;
  phone?: string;
  allowHrSearch: boolean;
  isDemoData?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CandidateDirectoryEntry {
  uid: string;
  fullName: string;
  college: string;
  department: string;
  graduationYear: number;
  allowHrSearch: boolean;
  maskedEmail?: string;
  hasVerifiedOffers: boolean;
  offerCount: number;
  verificationStatus?: 'Pending' | 'Verified' | 'Rejected';
  reviewedByUid?: string;
  reviewedByName?: string;
  reviewedByRole?: 'company' | 'hr' | 'admin';
  reviewNote?: string;
  isDemoData?: boolean;
  updatedAt?: unknown;
}

export interface Organization {
  orgId: string;
  ownerUid: string;
  name: string;
  officialEmail: string;
  registrationNumber: string;
  website?: string;
  contactPerson: string;
  industry: string;
  verificationStatus: OrgVerificationStatus;
  verificationReason?: string;
  reviewedByAdminUid?: string;
  isDemoData?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HrApplication {
  uid: string;
  fullName: string;
  workEmail: string;
  companyName: string;
  organizationId?: string;
  companyOwnerUid?: string;
  designation: string;
  workContact?: string;
  verificationStatus: OrgVerificationStatus;
  reviewReason?: string;
  reviewedByUid?: string;
  isDemoData?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HrDirectoryEntry {
  uid: string;
  fullName: string;
  companyName: string;
  organizationId?: string;
  companyOwnerUid?: string;
  designation: string;
  verificationStatus: OrgVerificationStatus;
  isDemoData?: boolean;
  updatedAt?: unknown;
}

export interface OfferRecord {
  offerId: string;
  candidateId?: string;
  candidateEmail: string;
  candidateName: string;
  companyId?: string;
  companyOwnerUid?: string;
  companyName: string;
  assignedHrUid?: string;
  reviewerUids?: string[];
  jobRole: string;
  department?: string;
  location?: string;
  offerDate: string;
  joiningDate?: string;
  expiryDate?: string;
  sourceType: 'company_issued' | 'candidate_uploaded';
  verificationStatus: OfferVerificationStatus;
  employmentStatus: OfferEmploymentStatus;
  signatureCheckStatus: SignatureCheckStatus;
  companyConfirmed: boolean;
  aiRiskLevel: AiRiskLevel;
  duplicateFlag: boolean;
  documentSha256?: string;
  extractedOfferRef?: string;
  rejectionReason?: string;
  isDemoData?: boolean;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OfferCompensation {
  offerId: string;
  candidateId?: string;
  candidateEmail: string;
  companyOwnerUid?: string;
  grantedHrUids: string[];
  currency: string;
  ctc: number;
  fixedSalary: number;
  variableSalary: number;
  documentId?: string;
  documentFileName?: string;
  demoPdfDataUrl?: string;
  isDemoData?: boolean;
  updatedAt?: unknown;
}

export interface AiAnalysis {
  offerId: string;
  candidateId?: string;
  candidateEmail?: string;
  companyOwnerUid?: string;
  assignedHrUid?: string;
  reviewerUids?: string[];
  status: 'Completed' | 'Unavailable' | 'Failed';
  modelUsed?: string;
  ocrUsed?: boolean;
  riskLevel: 'Low' | 'Medium' | 'High' | 'Unavailable';
  confidenceNote?: string;
  extractedCompany?: string;
  extractedCandidate?: string;
  extractedRole?: string;
  extractedOfferRef?: string;
  salaryMatchStatus?: string;
  suspiciousIndicators?: string[];
  missingInformation?: string[];
  explanation: string;
  recommendedNextStep?: string;
  errorMessage?: string;
  analyzedAt?: unknown;
}

export interface VerificationRecord {
  recordId: string;
  offerId: string;
  candidateId?: string;
  companyOwnerUid?: string;
  assignedHrUid?: string;
  reviewerUids?: string[];
  actorUid: string;
  actorRole: UserRole;
  actorName: string;
  action: string;
  previousStatus?: string;
  newStatus: string;
  reason?: string;
  createdAt?: unknown;
}

export interface DuplicateAlert {
  alertId: string;
  offerId: string;
  conflictingOfferId?: string;
  candidateId?: string;
  companyOwnerUid?: string;
  assignedHrUid?: string;
  reviewerUids?: string[];
  matchType: 'exact_document_hash' | 'repeated_offer_id' | 'similar_offer_record';
  severity: 'Warning' | 'High';
  reason: string;
  status: 'Open' | 'Reviewed_Safe' | 'Confirmed_Duplicate';
  reviewedByUid?: string;
  reviewNote?: string;
  createdAt?: unknown;
}

export interface ConsentRequest {
  consentId: string;
  candidateId: string;
  candidateName: string;
  offerId: string;
  offerRole: string;
  companyName: string;
  hrUid: string;
  hrName: string;
  hrOrgName: string;
  requestedFields: string[];
  reason: string;
  status: ConsentStatus;
  requestedAt?: unknown;
  respondedAt?: string;
  revokedAt?: string;
  expiresAt?: string;
  isDemoData?: boolean;
  updatedAt?: unknown;
}

export interface NotificationItem {
  notifId: string;
  recipientUid: string;
  recipientRole: UserRole;
  title: string;
  message: string;
  type: string;
  relatedEntityType?: string;
  relatedEntityId?: string;
  read: boolean;
  createdAt?: unknown;
}

export interface FraudReport {
  reportId: string;
  reporterUid: string;
  reporterRole: UserRole;
  reporterName: string;
  category:
    | 'Fake Offer Letter'
    | 'Misleading Compensation'
    | 'Fake Company Identity'
    | 'Fraudulent HR Account'
    | 'Duplicate or Manipulated Offer'
    | 'Other Misconduct';
  reportedEntityType: 'Candidate' | 'HR' | 'Company' | 'Offer';
  reportedEntityId?: string;
  reportedEntityName: string;
  relatedOfferId?: string;
  description: string;
  evidenceDocumentId?: string;
  evidenceFileName?: string;
  status: FraudReportStatus;
  investigatorUid?: string;
  finalDecision?: string;
  decisionReason?: string;
  isDemoData?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BlacklistRecord {
  blacklistId: string;
  entityType: 'Candidate' | 'HR' | 'Company';
  entityId: string;
  entityName: string;
  reason: string;
  evidenceSummary: string;
  investigationRef: string;
  adminUid: string;
  adminName: string;
  status: 'Active' | 'Overturned';
  appealStatus: 'None' | 'Pending' | 'Approved' | 'Rejected';
  isDemoData?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppealRecord {
  appealId: string;
  blacklistId: string;
  appellantUid: string;
  appellantName: string;
  entityType: 'Candidate' | 'HR' | 'Company';
  explanation: string;
  supportingDetails?: string;
  status: 'Submitted' | 'Under Review' | 'Approved' | 'Rejected';
  reviewedByAdminUid?: string;
  adminDecisionReason?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLog {
  logId: string;
  actorUid: string;
  actorRole: UserRole;
  actorEmail?: string;
  action: string;
  targetCollection: string;
  targetId: string;
  previousStatus?: string;
  newStatus?: string;
  reason?: string;
  prevHash: string;
  entryHash: string;
  createdAt?: unknown;
}

export interface TransparencyAggregate {
  aggId: string;
  companyName: string;
  jobRole: string;
  location: string;
  sampleCount: number;
  verifiedCount: number;
  minCtc: number;
  maxCtc: number;
  medianCtc: number;
  avgFixedPct: number;
  avgVariablePct: number;
  isDemoData?: boolean;
  updatedAt?: unknown;
}
