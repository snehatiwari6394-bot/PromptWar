import React, { useState } from 'react';
import {
  GraduationCap,
  UserCheck,
  Building2,
  ShieldAlert,
  ArrowRight,
  Lock,
  FileCheck2,
  Bot,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { UserRole } from '../types/offertrust';
import { TransparencyExplorer } from './TransparencyExplorer';
import { FIREBASE_PROJECT_ID } from '../lib/firebase';
import { VerihireLogo } from './VerihireLogo';

interface GatewayPageProps {
  onSelectPortal: (role: UserRole) => void;
}

const HERO_IMAGE_PATH = '/src/assets/images/verihire_hero_workspace_1795934322372.jpg';

const PORTALS: Array<{
  index: string;
  role: UserRole;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  cta: string;
}> = [
  {
    index: '01',
    role: 'candidate',
    title: 'Candidate Portal',
    description: 'Manage your job offers, verify documents, and control compensation consent.',
    icon: GraduationCap,
    cta: 'Candidate Login',
  },
  {
    index: '02',
    role: 'hr',
    title: 'HR Portal',
    description: 'Review candidate offer letters with Gemini AI screening and request consent.',
    icon: UserCheck,
    cta: 'HR Login',
  },
  {
    index: '03',
    role: 'company',
    title: 'Company Portal',
    description: 'Issue official offers, verify candidate submissions with AI, and approve HRs.',
    icon: Building2,
    cta: 'Company Login',
  },
  {
    index: '04',
    role: 'admin',
    title: 'Admin Portal',
    description: 'Monitor verification integrity, investigate fraud reports, and review appeals.',
    icon: ShieldAlert,
    cta: 'Admin Login',
  },
];

export function GatewayPage({ onSelectPortal }: GatewayPageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Bar */}
      <header className="bg-white/95 backdrop-blur-xs border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a href="#top" className="whitespace-nowrap shrink-0">
            <VerihireLogo size="md" />
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#portals" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Portals
            </a>
            <a href="#workflow" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#transparency" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Transparency
            </a>
            <a href="#setup" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Auth Setup
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href="#portals"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
            >
              <span>Choose Portal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Editorial Split Hero */}
        <section className="bg-slate-950 text-white border-b border-slate-800">
          <div className="max-w-7xl mx-auto px-6 py-12 lg:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              {/* Left Narrative Column */}
              <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
                <div className="space-y-5">
                  <p className="font-display text-xs font-semibold tracking-[0.1em] text-emerald-400">
                    VERIHIRE · Verify trust and get hired
                  </p>
                  <h1
                    className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight text-white text-balance leading-[1.08]"
                  >
                    Verify trust and get hired. Every offer authenticated.
                  </h1>
                  <p className="text-base text-slate-300 leading-relaxed max-w-xl">
                    A transparent recruitment offer verification platform connecting candidates, HR teams, employers, and administrators—pairing SHA-256 document checks, Gemini AI offer screening, and consent-gated compensation privacy.
                  </p>

                  <div className="flex flex-wrap items-center gap-4 pt-2">
                    <a
                      href="#portals"
                      className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Enter Your Portal</span>
                      <ArrowRight className="w-4 h-4" />
                    </a>
                    <a
                      href="#transparency"
                      className="inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold text-slate-200 border border-slate-700 rounded-lg hover:bg-slate-900 transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>View Market Benchmarks</span>
                    </a>
                  </div>
                </div>

                {/* Clean Unboxed Proof Strip */}
                <div className="grid grid-cols-3 gap-6 pt-6 border-t border-slate-800/90">
                  <div>
                    <p className="font-mono tabular-nums text-lg font-bold text-white">SHA-256</p>
                    <p className="text-xs text-slate-400 mt-0.5">Document Deduplication</p>
                  </div>
                  <div>
                    <p className="font-mono tabular-nums text-lg font-bold text-emerald-400">Gemini AI</p>
                    <p className="text-xs text-slate-400 mt-0.5">HR &amp; Company Review</p>
                  </div>
                  <div>
                    <p className="font-mono tabular-nums text-lg font-bold text-white">100%</p>
                    <p className="text-xs text-slate-400 mt-0.5">Consent-Gated Salary</p>
                  </div>
                </div>
              </div>

              {/* Right Visual Column */}
              <div className="lg:col-span-6 flex">
                <div className="relative w-full min-h-[280px] sm:min-h-[340px] lg:h-full rounded-xl overflow-hidden border border-slate-800 bg-slate-900">
                  {!heroImgFailed ? (
                    <img
                      src={HERO_IMAGE_PATH}
                      alt="Verihire authenticated employment offer agreement and verification desk"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-950 flex items-center justify-center p-8">
                      <div className="text-center space-y-3">
                        <ShieldCheck className="w-12 h-12 text-emerald-400 mx-auto" />
                        <p className="text-sm font-semibold text-white">
                          Authenticated Offer Ledger &amp; AI Review Workspace
                        </p>
                      </div>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-transparent" />
                  <div className="absolute bottom-0 inset-x-0 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-emerald-300">
                        Verified Recruitment Infrastructure
                      </p>
                      <p className="text-sm font-semibold text-white mt-0.5">
                        Employer-confirmed offer letters with AI discrepancy screening
                      </p>
                    </div>
                    <span className="font-mono text-xs text-slate-300 whitespace-nowrap shrink-0">
                      Candidate · HR · Company · Admin
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Four-Portal Role Gateway */}
        <section id="portals" className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-6 py-14">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-xs font-semibold text-emerald-700">Role-Isolated Gateways</p>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
                  Select Your Verification Portal
                </h2>
              </div>
              <p className="text-xs text-slate-600 max-w-md">
                Each portal enforces strict role boundaries—candidates see only their own records, HRs review candidate offers, companies manage candidates and HRs, and admins oversee governance.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {PORTALS.map((portal) => {
                const Icon = portal.icon;
                return (
                  <div
                    key={portal.role}
                    className="bg-slate-50 border border-slate-200 rounded-xl p-6 flex flex-col justify-between transition-all duration-150 hover:bg-white hover:border-emerald-300 hover:-translate-y-0.5"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-5">
                        <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center">
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className="font-mono text-xs font-semibold text-slate-400">
                          {portal.index}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900">{portal.title}</h3>
                      <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                        {portal.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectPortal(portal.role)}
                      className="mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-emerald-700 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>{portal.cta}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-700">
              <span>
                <strong className="text-emerald-700">Live Firebase Auth + Judge Demo Mode:</strong> Every portal above includes both real <strong>Firebase Authentication</strong> (Google Sign-In &amp; Email/Password) and <strong>1-Click Demo Accounts</strong> with pre-seeded data for judge presentations.
              </span>
            </div>
          </div>
        </section>

        {/* Asymmetric Bento Verification Architecture */}
        <section id="workflow" className="max-w-7xl mx-auto px-6 py-14 border-b border-slate-200">
          <div className="max-w-2xl mb-8">
            <p className="text-xs font-semibold text-emerald-700">Verification Architecture</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
              Built to Catch Forgeries Without Exposing Private Pay
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 sm:p-7 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-xs font-semibold text-emerald-700">01. AI Offer Review</p>
                  <h3 className="text-xl font-bold text-slate-900 mt-1">
                    Gemini AI Offer Screening for HR &amp; Company Reviewers
                  </h3>
                </div>
                <Bot className="w-6 h-6 text-emerald-700 shrink-0" />
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                HR professionals and company hiring teams can trigger on-demand Gemini AI offer reviews directly inside their verification queues—cross-checking letter PDFs or excerpts, reference IDs, company identities, and timeline anomalies while keeping final verification strictly in human hands.
              </p>
              <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-600">
                <span>OCR + PDF text comparison</span>
                <span aria-hidden="true">·</span>
                <span>Automated risk &amp; checklist output</span>
                <span aria-hidden="true">·</span>
                <span>1-click reviewer decision note</span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-xs font-semibold text-emerald-700">02. Hash Integrity</p>
                  <h3 className="text-lg font-bold text-slate-900 mt-1">
                    SHA-256 Duplicate Checks
                  </h3>
                </div>
                <FileCheck2 className="w-5 h-5 text-emerald-700 shrink-0" />
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Computes SHA-256 digests on every uploaded offer PDF and flags identical hashes, repeated offer IDs, or overlapping records for immediate review.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-xs font-semibold text-emerald-700">03. Privacy Vault</p>
                  <h3 className="text-lg font-bold text-slate-900 mt-1">
                    Consent-Gated Compensation
                  </h3>
                </div>
                <Lock className="w-5 h-5 text-emerald-700 shrink-0" />
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Exact CTC, fixed/variable breakdowns, and private offer PDFs stay locked in Firestore rules and server storage until the candidate grants explicit HR consent.
              </p>
            </div>

            <div className="lg:col-span-2 bg-slate-900 text-white border border-slate-800 rounded-xl p-6 sm:p-7 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-xs font-semibold text-emerald-400">04. Accountability</p>
                  <h3 className="text-xl font-bold text-white mt-1">
                    Evidence-Backed Fraud Investigations &amp; Appeals
                  </h3>
                </div>
                <Scale className="w-6 h-6 text-emerald-400 shrink-0" />
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">
                Candidates and employers can report suspicious documents with supporting evidence. Administrators review every case against a tamper-evident SHA-256 audit chain before issuing blacklist rulings, paired with a structured appeals process.
              </p>
            </div>
          </div>
        </section>

        {/* Public Anonymized Transparency Dashboard */}
        <section id="transparency" className="max-w-7xl mx-auto px-6 py-14 border-b border-slate-200">
          <TransparencyExplorer />
        </section>

        {/* Real Email & Google Auth Setup */}
        <section id="setup" className="max-w-7xl mx-auto px-6 py-14">
          <div className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-3xl">
              <h3 className="text-lg font-bold text-slate-900">Firebase Authentication &amp; Judge Demo Mode</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Google Sign-In is live immediately on project <span className="font-mono text-slate-900">{FIREBASE_PROJECT_ID}</span>, and every portal includes 1-click <strong>Demo Accounts</strong> for judge presentations. To also accept Email &amp; Password sign-ups, ensure Email/Password is toggled on in Firebase Authentication.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                <a
                  href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/providers`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-emerald-700 hover:underline"
                >
                  Open Firebase Auth Providers Console
                </a>
              </div>
            </div>
            <a
              href="#portals"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
            >
              <span>Get Started</span>
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </section>
      </main>

      <footer className="bg-white border-t border-slate-200 py-8">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <VerihireLogo size="sm" showTagline />
          <span>Role-Based Access Control · SHA-256 Audit Chain · Consent-Gated Compensation</span>
        </div>
      </footer>
    </div>
  );
}
