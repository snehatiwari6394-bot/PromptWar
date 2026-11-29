# OfferTrust / VERIHIRE update notes

This update is based on the uploaded `verihire-source-code.zip` and preserves the existing React + Firebase + Express + Gemini architecture.

## Changes made
- Refined the VERIHIRE wordmark weight and letter spacing; it remains uppercase.
- Added AI Offer Letter Scanner access for Candidate, HR, Company, and Admin portals. Candidate/Admin scans are read-only advisory reviews; HR/Company retain their review workflow. AI results are never presented as a guarantee of authenticity.
- Added HR verification detail modal in Admin with HR profile information, linked company, assigned offer/candidate records, Accept/Reject actions, and an Admin notification action.
- Hid candidate email addresses in the Admin user list and Admin offer detail view, and prevented candidate-email searches from revealing hidden candidate addresses.
- Restricted the HR candidate directory view to candidates who have an offer assigned to the currently signed-in HR.
- Added HR profile/offer decision notifications to the linked company, identifying the HR and candidate.
- Added company final selection/rejection notifications to the assigned HR.
- Added company-side HR and candidate detail views.
- Made the Admin, HR, Company, and Candidate overview metric cards clickable so they open the corresponding records/work areas. Candidate metrics open filtered offer lists.
- Company-issued offers now automatically generate a one-page PDF offer letter when the company does not upload its own PDF.
- Demo-issued company offers store the generated PDF in the demo data store so the candidate can download it from the offer detail view.
- New company-issued offers also notify the assigned HR.

## Configuration still required
- AI scanning uses the existing server-side Gemini integration. Configure `GEMINI_API_KEY` in the server environment / AI Studio Secrets to enable actual AI analysis. Without it, the scanner correctly reports that the AI service is unavailable; it does not fabricate a result.
- Real accounts continue to use Firebase authentication and email verification. Demo accounts use the existing zero-auth demo mode.
- Real PDF files are stored through the existing server private-vault upload route. Demo PDF data is local to that browser's demo store.

## Validation
- TypeScript/TSX syntax transpilation check passed for all source `.ts` and `.tsx` files.
- A full TypeScript typecheck and production build could not be completed in this environment because project dependencies were not installed; `npm install` timed out and `vite/client` is not present. Run `npm install` (or `bun install`) and then `npm run build` / `npm run lint` locally before deployment.

- Added Candidate-side AI Scan actions to the candidate offer list.
- Kept demo accounts on the existing demo-mode path without real-account Firebase email verification; real accounts continue through Firebase authentication and configured verification rules.

## Existing workflows retained and verified by source inspection
- Admin company registration approval/rejection with status updates, notification, and audit history.
- Admin HR verification detail view, assigned-offer list, accept/reject actions, and HR notification action.
- Separate Company HR and Candidate management areas with detail views.
- HR candidate records are scoped to the signed-in HR's assigned offers.
- Company final candidate decisions notify the assigned HR; HR candidate decisions notify the company.
- Company offer issuance creates a PDF if the company does not upload one, and stores offer document metadata for candidate access.

## Dual AI Mode Update (29 Nov 2026)

- Added a no-key Demo AI Scanner mode for demo accounts in both `/api/ai/analyze-offer` and `/api/ai/review-offer`.
- Demo responses are deterministic sample assessments and explicitly return `mode: "demo"`, `simulated: true`, and `modelUsed: "DEMO_SIMULATOR"`.
- Added visible `SIMULATED DEMO RESULT` warnings in the HR/Company/Admin/Candidate review modal so demo output cannot be mistaken for real authenticity verification.
- Candidate offer-upload analysis also stores the demo/live mode and simulated flag in the AI analysis record.
- Real authenticated accounts continue to use server-side Gemini only. If `GEMINI_API_KEY` is missing, live analysis returns an actionable unavailable response; it does not silently fall back to fake results.
- `/api/health` now reports `demoScannerAvailable` and `availableAiModes` without exposing secrets.
- Updated `.env.example` and README: `GEMINI_API_KEY` is optional for demos and required only for live AI analysis.

### Verification performed for this update

- All 30 TypeScript/TSX source files passed TypeScript transpilation syntax checks.
- A full dependency install/build could not be completed in this environment because `npm install` timed out. Run `npm install`, `npm run lint`, and `npm run build` locally before production deployment.
