/**
 * OfferTrust Security Rules Verification Matrix
 * Documents the 12 adversarial payloads that firestore.rules must reject.
 */
export interface SecurityTestCase {
  id: string;
  title: string;
  actor: { uid: string | null; role?: string; email?: string; email_verified?: boolean };
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 'DD-01',
    title: 'Self-assign admin role on user create',
    actor: { uid: 'u_attacker', email: 'attacker@example.com', email_verified: true },
    operation: 'create',
    path: '/users/u_attacker',
    payload: { uid: 'u_attacker', email: 'attacker@example.com', displayName: 'Attacker', role: 'admin', accountStatus: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    title: 'Escalate own role on user update',
    actor: { uid: 'u_cand1', role: 'candidate', email_verified: true },
    operation: 'update',
    path: '/users/u_cand1',
    payload: { role: 'admin', accountStatus: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    title: 'Spoof admin with unverified email claim',
    actor: { uid: 'u_spoof', email: 'snehatiwari6394@gmail.com', email_verified: false },
    operation: 'list',
    path: '/users',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    title: 'Candidate B reads Candidate A compensation',
    actor: { uid: 'u_cand2', role: 'candidate', email_verified: true },
    operation: 'get',
    path: '/offerCompensations/OFR-1001',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    title: 'HR reads offer compensation without candidate consent',
    actor: { uid: 'u_hr1', role: 'hr', email_verified: true },
    operation: 'get',
    path: '/offerCompensations/OFR-1001',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    title: 'HR self-approves consent request',
    actor: { uid: 'u_hr1', role: 'hr', email_verified: true },
    operation: 'update',
    path: '/consentRequests/con_1',
    payload: { status: 'Approved' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    title: 'Candidate injects verificationStatus=Verified on offer update',
    actor: { uid: 'u_cand1', role: 'candidate', email_verified: true },
    operation: 'update',
    path: '/offers/OFR-1001',
    payload: { employmentStatus: 'Accepted', verificationStatus: 'Verified', companyConfirmed: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    title: 'Company B modifies Company A offer',
    actor: { uid: 'u_comp2', role: 'company', email_verified: true },
    operation: 'update',
    path: '/offers/OFR-1001',
    payload: { employmentStatus: 'Withdrawn' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    title: 'Delete or modify immutable audit log',
    actor: { uid: 'u_admin', role: 'admin', email: 'snehatiwari6394@gmail.com', email_verified: true },
    operation: 'delete',
    path: '/auditLogs/log_1',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    title: 'Non-admin creates blacklist record',
    actor: { uid: 'u_hr1', role: 'hr', email_verified: true },
    operation: 'create',
    path: '/blacklistRecords/bl_1',
    payload: { entityId: 'u_cand1', reason: 'Unverified claim' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    title: 'ID poisoning with invalid characters',
    actor: { uid: 'u_cand1', role: 'candidate', email_verified: true },
    operation: 'create',
    path: '/offers/invalid$id$with$chars',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    title: 'Unauthenticated list query on users',
    actor: { uid: null },
    operation: 'list',
    path: '/users',
    expected: 'PERMISSION_DENIED',
  },
];
