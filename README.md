# OfferTrust — A Transparent and Verified Recruitment Offer Portal

**Tagline:** *Every Offer Verified. Every Decision Trusted.*  
Built for **PromptWars 2026** (Codex Monarch Community).

OfferTrust is a full-stack recruitment verification and transparency platform connecting **Candidates**, **HR Professionals**, **Companies**, and **Administrators** to prevent fake offer letters, flag duplicate submissions, enforce consent-gated compensation sharing, and manage evidence-backed fraud investigations and blacklists.

---

## Architecture & Technology Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Recharts
- **Backend:** Node.js + Express (`server.ts`) with Vite dev middleware and production static serving
- **Authentication:** Firebase Authentication (Google Sign-In + Email/Password + Forgot Password) with backend `firebase-admin` ID token verification (`verifyIdToken`)
- **Database:** Firebase Firestore with Eight-Pillars hardened security rules (`firestore.rules`) and composite indexes (`firestore.indexes.json`)
- **Document Storage:** Private server-side document vault (`private_vault/`, outside `public/` and `dist/`) enforcing Bearer auth + candidate consent checks on every download, plus Firebase Storage rule template (`storage.rules`)
- **AI & PDF Extraction:** `pdf-parse` text extraction + dual-mode scanner: deterministic, clearly labelled simulated results for demo accounts (no key required) and server-side Gemini API (`@google/genai`) for verified real accounts, with multimodal PDF/OCR analysis, prompt-injection isolation, and strict JSON schema output

---

## Implemented Features

1. **Four-Portal Gateway & Strict Role Isolation**
   - Separate Candidate, HR, Company, and Admin portals with distinct registration workflows.
   - Cross-portal access is blocked both in React routing and in Firestore security rules.
   - HR and Company accounts remain `pending` until approved by an Administrator (or verified Company for HR).
2. **Company Offer Issuance & Candidate Management**
   - Verified Companies issue official offers (`OFR-...`) linked to candidates by UID or email, triggering instant in-app notifications.
   - Candidates track **Document Verification Status** (`Pending Verification`, `Verified`, `Rejected`, `Expired`) separately from **Employment Status** (`Offered`, `Accepted`, `Declined`, `Withdrawn`, `Joined`).
3. **PDF Upload, SHA-256 Duplicate Detection & Dual-Mode Offer Scanner**
   - Uploads are hashed (`SHA-256`), parsed for text, and checked for duplicate hashes, repeated IDs, or overlapping company/role records.
   - Demo accounts use a deterministic simulator and receive an explicit `SIMULATED DEMO RESULT` label; it does not claim authenticity and requires no API key.
   - Verified real accounts use server-side Gemini multimodal analysis when `GEMINI_API_KEY` is configured. Live AI findings are advisory only—AI never marks an offer `Verified` automatically.
   - If the live API is not configured, real-account analysis reports `Unavailable` and keeps the offer `Pending Verification`; demo mode continues to work.
4. **Consent-Gated Compensation Sharing**
   - Private salary details (`ctc`, `fixedSalary`, `variableSalary`) and offer PDFs are isolated in `offerCompensations/{offerId}` and `private_vault/`.
   - HR must send a consent request; Candidates can **Approve**, **Reject**, or **Revoke**. Revocation atomically removes HR from `grantedHrUids` in Firestore and the server vault, immediately blocking future access.
5. **Fraud Investigation, Evidence-Backed Blacklist & Appeals**
   - Users submit categorized fraud reports with private evidence attachments.
   - Administrators investigate reports, update statuses, and create blacklist records referencing verified investigations.
   - Affected users can submit formal appeals, which Administrators can approve (overturning the blacklist) or reject with recorded reasoning.
6. **SHA-256 Tamper-Evident Audit Chain & Anonymized Transparency**
   - Critical state transitions append immutable-style audit logs linked via `prevHash` -> `entryHash` (`SHA-256`).
   - Transparency benchmarks enforce a minimum cohort threshold (`sampleCount >= 3`) in both queries and Firestore security rules—never exposing candidate PII or individual salaries.

---

## Explicit Limitations & External Configuration

- **Cryptographic Digital Signatures:** No external PKI Certificate Authority is wired in this environment; digital signatures are transparently labeled `Manual Verification Required` or `Company Confirmed` rather than displaying a fake verified signature badge.
- **Audit Log Chain:** Implemented as a server/client SHA-256 tamper-evident hash chain (not a public blockchain network).
- **Email/Password Auth Provider:** Provisioned projects enable Google Sign-In by default. To enable Email/Password registration & login in Firebase Console:
  1. Open Firebase Console -> **Authentication -> Sign-in method**.
  2. Enable **Email/Password**.
- **Document Storage on Stateless Cloud Hosts:** By default in preview, PDFs are stored privately in `private_vault/` on the Node server with authenticated `/api/documents/:docId` access control. For multi-instance production hosting, configure Firebase Storage using the included `storage.rules` or mount persistent disk storage.

---

## Environment Variables (`.env.example`)

Copy `.env.example` to `.env` for local development (never commit `.env` or real secrets):

```env
GEMINI_API_KEY="" # Optional for demo mode; required for live AI on real accounts
APP_URL="http://localhost:3000"
INITIAL_ADMIN_SETUP_SECRET="CHANGE_TO_LONG_RANDOM_SECRET"
```

---

## AI Scanner Modes

- **Demo accounts:** No API key is required. The scanner returns deterministic sample output labelled `SIMULATED DEMO RESULT`. It is for demonstrating screens and workflows only; it does not authenticate companies, inspect signatures, or establish document authenticity.
- **Real accounts:** Set `GEMINI_API_KEY` in the server environment / hosting Secrets to enable live Gemini analysis. The key must never be placed in frontend variables (for example, `VITE_GEMINI_API_KEY`) or committed to source control.
- `/api/health` reports whether live Gemini is configured and whether the demo simulator is available. It never returns the key itself.
- AI analysis is advisory. HR/company/admin reviewers remain responsible for final decisions.

---

## Initial Administrator Setup (Secure)

Public registration **never** creates Admin accounts. To create the initial Administrator securely:

1. **Designated Bootstrap Email:** Sign in on the **Admin Portal** using Google Sign-In with the designated administrator email configured in `firestore.rules` and `server.ts`.
2. **Server Bootstrap Secret (Alternative):** Set `INITIAL_ADMIN_SETUP_SECRET` (at least 8 characters) in your server environment / Secrets panel, sign in on the **Admin Portal** with your verified Google/Email account, and enter the setup secret once to claim initial admin privileges.

---

## Demo Data Seeding (For Hackathon Judges)

1. Sign in to the **Admin Portal** as an authorized Administrator.
2. In **Admin Overview** (or **Settings & Demo**), click **Seed DEMO DATA**.
3. This creates clearly labeled `DEMO DATA` organizations, HR reviewers, candidate directory entries, verified/pending/rejected offers, consent requests, fraud reports, blacklist records, audit entries, and anonymized transparency cohorts.

---

## Running Locally & Deploying

```bash
# 1. Install dependencies
npm install

# 2. Start full-stack Express + Vite dev server on port 3000
npm run dev

# 3. Typecheck and build production bundle
npm run lint
npm run build

# 4. Run production server
NODE_ENV=production npm start
```

---

## Downloading Source Code & Preserving Live Data

- Click **Download ZIP** in the OfferTrust top navigation bar (or request `/api/export-zip`) to download a clean archive of all source code, Firestore/Storage rules, blueprint schema, and configuration templates.
- The ZIP **excludes** `.env`, `node_modules/`, `dist/`, `private_vault/`, and any private keys or service accounts.
- **Preserving Database Records:** A source code ZIP does not include live Firestore data or uploaded PDFs. Export Firestore collections separately via `gcloud firestore export` (or Firebase Console) and back up `private_vault/` before migrating environments.
