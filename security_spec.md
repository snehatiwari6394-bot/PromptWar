# OfferTrust Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **Role Integrity**: No user may self-assign `role: 'admin'` or self-approve `accountStatus: 'active'` for `hr` or `company` roles upon registration.
2. **PII & Compensation Isolation**: Private salary figures (`ctc`, `fixedSalary`, `variableSalary`) and private offer PDF document IDs live exclusively in `offerCompensations/{offerId}`, readable only by the Candidate owner, the issuing Company owner, an Admin, or an HR UID explicitly present in `grantedHrUids`.
3. **Consent Revocation**: Revoking a `consentRequests/{consentId}` record atomically removes the HR UID from `offerCompensations/{offerId}.grantedHrUids`, immediately denying subsequent HR reads.
4. **Organization Authority**: Unverified companies (`verificationStatus != 'Verified'`) cannot issue `company_issued` offers marked `Verified`.
5. **Immutable Audit Trail**: Entries in `auditLogs/{logId}` are append-only (`allow update, delete: if false;`).
6. **Admin-Only Blacklisting**: Only verified Admins (`isAdmin()`) may create or overturn `blacklistRecords`.
7. **Blacklist & Suspension Guard**: Suspended users cannot create offers, issue verification approvals, or submit consent requests.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Role Escalation Create**: Candidate registers with `{ uid: 'cand1', role: 'admin', accountStatus: 'active' }` -> DENIED.
2. **Role Escalation Update**: Candidate updates `users/cand1` changing `role` to `'hr'` or `accountStatus` to `'active'` -> DENIED.
3. **Spoofed Admin Email**: Unverified email user (`email_verified: false`) claims admin email to list `users` -> DENIED.
4. **Cross-Candidate Offer Read**: Candidate B attempts `get` on Candidate A's `offerCompensations/off_1` -> DENIED.
5. **Unauthorized HR Salary Read**: HR without entry in `grantedHrUids` attempts `get` on `offerCompensations/off_1` -> DENIED.
6. **HR Self-Grant Consent**: HR attempts to update `consentRequests/con_1` to `status: 'Approved'` or add themselves to `offerCompensations/off_1.grantedHrUids` -> DENIED.
7. **Shadow Field Injection**: Candidate updates `offers/off_1` with `{ employmentStatus: 'Accepted', verificationStatus: 'Verified', companyConfirmed: true }` -> DENIED.
8. **Cross-Company Offer Tampering**: Company B attempts to update Company A's `offers/off_1` -> DENIED.
9. **Audit Log Tampering**: Admin or User attempts `update` or `delete` on `auditLogs/log_1` -> DENIED.
10. **Unauthorized Blacklist Creation**: HR or Candidate attempts `create` on `blacklistRecords/bl_1` -> DENIED.
11. **ID Poisoning**: User attempts `create` on `offers/{2KB_ID}` with invalid characters or length > 64 -> DENIED.
12. **Blanket List Scraping**: Unauthenticated or non-owner user attempts `list` on `users` or `offerCompensations` -> DENIED.
