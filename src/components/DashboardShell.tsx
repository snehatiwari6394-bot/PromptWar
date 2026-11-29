import React, { useEffect, useState } from 'react';
import { sendEmailVerification } from 'firebase/auth';
import {
  Bell,
  CheckCircle2,
  LogOut,
  MailWarning,
  Menu,
  RefreshCw,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import { UserAccount } from '../types/offertrust';
import { StatusBadge } from './StatusBadge';
import { VerihireLogo } from './VerihireLogo';
import { useDemoMode } from '../lib/demoContext';
import {
  DemoPersonaPreset,
  fetchDemoAccounts,
} from '../lib/demoPersonas';
import { DEMO_ADMIN_ACCOUNT, resetDemoStore } from '../lib/demoStore';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

interface DashboardShellProps {
  portalTitle: string;
  account: UserAccount;
  navItems: NavItem[];
  activeTab: string;
  onTabChange: (id: string) => void;
  unreadNotifications: number;
  onOpenNotifications?: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export function DashboardShell({
  portalTitle,
  account,
  navItems,
  activeTab,
  onTabChange,
  unreadNotifications,
  onOpenNotifications,
  onLogout,
  children,
}: DashboardShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { canSwitchDemoPersonas, activeAccount, onSwitchAccount } = useDemoMode();
  const [demoChoices, setDemoChoices] = useState<DemoPersonaPreset[]>(() => fetchDemoAccounts());
  const [emailVerifiedState, setEmailVerifiedState] = useState<boolean>(() =>
    Boolean(auth.currentUser?.emailVerified),
  );
  const [verifMsg, setVerifMsg] = useState('');
  const [verifBusy, setVerifBusy] = useState(false);

  useEffect(() => {
    setEmailVerifiedState(Boolean(auth.currentUser?.emailVerified));
    setVerifMsg('');
  }, [account.uid]);

  useEffect(() => {
    if (!canSwitchDemoPersonas) return;
    setDemoChoices(fetchDemoAccounts());
  }, [canSwitchDemoPersonas, account.uid, activeTab]);

  async function handleResendVerification() {
    if (!auth.currentUser) return;
    setVerifBusy(true);
    setVerifMsg('');
    try {
      await sendEmailVerification(auth.currentUser);
      setVerifMsg(
        `Verification link sent to ${auth.currentUser.email || account.email}. Check your inbox and spam folder.`,
      );
    } catch (err) {
      setVerifMsg(
        err instanceof Error ? err.message : 'Unable to send verification email right now.',
      );
    } finally {
      setVerifBusy(false);
    }
  }

  async function handleRefreshVerification() {
    if (!auth.currentUser) return;
    setVerifBusy(true);
    setVerifMsg('');
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      const verified = Boolean(auth.currentUser.emailVerified);
      setEmailVerifiedState(verified);
      if (verified) {
        setVerifMsg('Email verified! Your account now has full verified-email access.');
      } else {
        setVerifMsg('Email is not verified yet. Open the link in your inbox, then click Refresh.');
      }
    } catch (err) {
      setVerifMsg(err instanceof Error ? err.message : 'Could not refresh verification status.');
    } finally {
      setVerifBusy(false);
    }
  }

  const activeNav = navItems.find((n) => n.id === activeTab);

  // Strict per-portal email visibility inside Demo switcher:
  // Candidate: own email only (no switcher dropdown)
  // HR: own HR email + Candidates
  // Company: own Company email + HRs belonging to this Company + Candidates
  // Admin: Admin active email first + all Demo portal accounts
  const filteredSwitcherChoices = demoChoices.filter((d) => {
    if (d.account.uid === account.uid) return false;
    if (account.role === 'candidate') return false;
    if (account.role === 'hr') return d.account.role === 'candidate';
    if (account.role === 'company') {
      if (d.account.role === 'candidate') return true;
      if (d.account.role === 'hr') {
        return !account.organizationId || d.account.organizationId === account.organizationId;
      }
      return false;
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-slate-900 text-slate-100 shrink-0 border-r border-slate-800">
        <div className="px-5 py-5 border-b border-slate-800">
          <VerihireLogo variant="light-text" size="sm" showTagline />
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="text-xs">
            <p className="font-semibold text-white truncate">{account.displayName}</p>
            <p className="text-slate-400 truncate font-mono text-[11px]">{account.email}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-200 bg-slate-800 rounded-lg hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-slate-900 text-slate-100 flex flex-col z-10">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <span className="font-bold text-white">{portalTitle}</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = item.id === activeTab;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onTabChange(item.id);
                      setMobileOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      active ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-800">
              <button
                type="button"
                onClick={onLogout}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-200 bg-slate-800 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">{portalTitle}</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-bold text-slate-900 truncate">
                {activeNav?.label || 'Dashboard'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <StatusBadge status={account.accountStatus} />
            {onOpenNotifications && (
              <button
                type="button"
                onClick={onOpenNotifications}
                className="relative inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Bell className="w-4 h-4" />
                <span className="hidden sm:inline">Notifications</span>
                {unreadNotifications > 0 && (
                  <span className="font-mono text-[11px] font-bold text-emerald-700">
                    ({unreadNotifications})
                  </span>
                )}
              </button>
            )}
          </div>
        </header>

        {!account.isDemoData && auth.currentUser && !emailVerifiedState && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2 text-xs text-amber-950">
              <MailWarning className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
              <div>
                <span className="font-semibold">Verify your email ({account.email}):</span>{' '}
                <span>
                  Click the verification link sent to your inbox so verified offer-matching and security checks unlock.
                </span>
                {verifMsg && (
                  <p className="text-[11px] font-medium text-amber-900 mt-1 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span>{verifMsg}</span>
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={verifBusy}
                onClick={handleResendVerification}
                className="px-3 py-1.5 text-xs font-semibold text-amber-950 bg-white border border-amber-300 rounded-lg hover:bg-amber-100 transition-colors cursor-pointer disabled:opacity-50"
              >
                Send Verification Email
              </button>
              <button
                type="button"
                disabled={verifBusy}
                onClick={handleRefreshVerification}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${verifBusy ? 'animate-spin' : ''}`} />
                <span>I&apos;ve Verified — Refresh</span>
              </button>
            </div>
          </div>
        )}

        {canSwitchDemoPersonas && (
          <div className="bg-emerald-950 text-emerald-50 border-b border-emerald-800 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="font-semibold text-emerald-200">
                Demo Mode · {account.role.toUpperCase()} Email:
              </span>
              <span className="font-mono font-semibold text-white">{account.email}</span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {filteredSwitcherChoices.length > 0 && (
                <>
                  <label htmlFor="demo-persona-select" className="text-[11px] text-emerald-200 font-medium">
                    {account.role === 'admin'
                      ? 'Switch Demo Portal:'
                      : account.role === 'company'
                        ? 'Company / HR / Candidates:'
                        : 'HR / Candidates:'}
                  </label>
                  <select
                    id="demo-persona-select"
                    value={activeAccount?.uid || account.uid}
                    onChange={(e) => {
                      const chosenUid = e.target.value;
                      if (chosenUid === account.uid) {
                        onSwitchAccount(account);
                        return;
                      }
                      const found = demoChoices.find((d) => d.account.uid === chosenUid);
                      if (found) onSwitchAccount(found.account);
                    }}
                    className="text-xs bg-emerald-900 text-white border border-emerald-700 rounded-md px-2.5 py-1 focus:outline-none focus:ring-1 focus:ring-emerald-400 cursor-pointer"
                  >
                    <option value={account.uid}>
                      {account.role.toUpperCase()} (Active) · {account.email}
                    </option>
                    {filteredSwitcherChoices.map((d) => (
                      <option key={d.account.uid} value={d.account.uid}>
                        {d.account.role.toUpperCase()} · {d.account.email} ({d.account.displayName})
                      </option>
                    ))}
                  </select>
                </>
              )}
              {account.role === 'admin' && account.isDemoData && (
                <button
                  type="button"
                  onClick={() => {
                    resetDemoStore();
                    setDemoChoices(fetchDemoAccounts());
                    onSwitchAccount(DEMO_ADMIN_ACCOUNT);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-100 bg-emerald-900 hover:bg-emerald-800 border border-emerald-700 rounded-md transition-colors cursor-pointer"
                  title="Reset local Demo database to fresh pre-seeded state"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Demo</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onSwitchAccount(null)}
                className="px-2.5 py-1 text-[11px] font-semibold text-emerald-100 bg-emerald-900 hover:bg-emerald-800 border border-emerald-700 rounded-md transition-colors cursor-pointer"
              >
                All Portals
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
