# OfferTrust AI Scanner: Demo and Live Modes

## Demo mode (no API key)

Demo accounts call the scanner with `demoMode=true`. The server returns a deterministic sample assessment with:

- `mode: "demo"`
- `simulated: true`
- `modelUsed: "DEMO_SIMULATOR"`
- UI label: `SIMULATED DEMO RESULT`

This is for product demonstrations only. It does not call Gemini, authenticate an employer, validate signatures, inspect document authenticity, or determine whether an offer is genuine/fraudulent.

## Live mode (real accounts)

Real authenticated accounts use the Gemini API through the backend. Set `GEMINI_API_KEY` as a server-side environment variable or hosting secret. Never put the key in frontend code or a `VITE_` variable.

If the key is absent, real-account analysis returns `Unavailable`; it does not return simulated output. Offers remain pending human verification.

## Local setup

1. Copy `.env.example` to `.env`.
2. Leave `GEMINI_API_KEY` blank to test demo accounts only, or set your own key to enable live AI.
3. Run `npm install`.
4. Run `npm run dev`.
5. Open `http://localhost:3000/api/health` to see whether the demo simulator and live Gemini mode are available.
