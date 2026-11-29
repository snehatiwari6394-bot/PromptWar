import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { ShieldCheck } from 'lucide-react';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, db, testConnection } from './lib/firebase';
import { isDemoSessionActive, setDemoSessionActive } from './lib/demoStore';
import { UserAccount, UserRole } from './types/offertrust';
import { DemoModeContext } from './lib/demoContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GatewayPage } from './components/GatewayPage';
import { PortalAuthScreen } from './components/PortalAuthScreen';
import { CandidateDashboard } from './portals/CandidateDashboard';
import { HrDashboard } from './portals/HrDashboard';
import { CompanyDashboard } from './portals/CompanyDashboard';
import { AdminDashboard } from './portals/AdminDashboard';

function OfferTrustRouter() {
  const [selectedPortal, setSelectedPortal] = useState<UserRole | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [realAdminAccount, setRealAdminAccount] = useState<UserAccount | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const authOperationInProgressRef = useRef(false);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      // Never override an active zero-auth Demo session
      if (isDemoSessionActive()) {
        setAuthReady(true);
        return;
      }

      if (!firebaseUser) {
        setAccount((prev) => (prev?.isDemoData ? prev : null));
        setRealAdminAccount(null);
        setAuthReady(true);
        return;
      }

      // If PortalAuthScreen is currently handling login/registration/verification gate, let it control navigation
      if (authOperationInProgressRef.current) {
        setAuthReady(true);
        return;
      }

      // Real Email/Password accounts must verify their email before auto-entering a dashboard
      if (!firebaseUser.emailVerified) {
        setAuthReady(true);
        return;
      }

      try {
        const snap = await getDoc(doc(db, 'users', firebaseUser.uid));
        if (snap.exists()) {
          const userDoc = snap.data() as UserAccount;
          if (userDoc.accountStatus !== 'suspended') {
            setAccount((prev) => (prev?.isDemoData ? prev : userDoc));
            if (
              userDoc.role === 'admin' ||
              (firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
                firebaseUser.emailVerified)
            ) {
              setRealAdminAccount(userDoc);
            }
          } else {
            await signOut(auth);
            setAccount(null);
            setRealAdminAccount(null);
          }
        } else {
          setAccount((prev) => (prev?.isDemoData ? prev : null));
        }
      } catch {
        setAccount((prev) => (prev?.isDemoData ? prev : null));
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  async function handleLogout() {
    setDemoSessionActive(false);
    if (auth.currentUser) {
      await signOut(auth).catch(() => undefined);
    }
    setAccount(null);
    setRealAdminAccount(null);
    setSelectedPortal(null);
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex items-center gap-3 text-slate-700 text-sm font-medium">
          <ShieldCheck className="w-5 h-5 text-emerald-600" />
          <span>Initializing VERIHIRE workspace...</span>
        </div>
      </div>
    );
  }

  if (account) {
    const canSwitchDemoPersonas = Boolean(account.isDemoData || isDemoSessionActive());
    return (
      <DemoModeContext.Provider
        value={{
          canSwitchDemoPersonas,
          realAdminAccount,
          activeAccount: account,
          onSwitchAccount: (nextAccount) => {
            if (!nextAccount) {
              setDemoSessionActive(false);
              setAccount(null);
              setSelectedPortal(null);
              return;
            }
            if (nextAccount.isDemoData) {
              setDemoSessionActive(true);
            }
            setAccount(nextAccount);
          },
        }}
      >
        {account.role === 'candidate' && (
          <CandidateDashboard key={account.uid} account={account} onLogout={handleLogout} />
        )}
        {account.role === 'hr' && (
          <HrDashboard key={account.uid} account={account} onLogout={handleLogout} />
        )}
        {account.role === 'company' && (
          <CompanyDashboard key={account.uid} account={account} onLogout={handleLogout} />
        )}
        {account.role === 'admin' && (
          <AdminDashboard key={account.uid} account={account} onLogout={handleLogout} />
        )}
      </DemoModeContext.Provider>
    );
  }

  if (selectedPortal) {
    return (
      <PortalAuthScreen
        portalRole={selectedPortal}
        onBack={() => setSelectedPortal(null)}
        onBeginDemoAuth={() => {
          authOperationInProgressRef.current = true;
        }}
        onEndDemoAuth={() => {
          authOperationInProgressRef.current = false;
        }}
        onAuthenticated={(acc, adminAcc) => {
          if (acc.isDemoData) {
            setDemoSessionActive(true);
          } else {
            setDemoSessionActive(false);
          }
          if (adminAcc) {
            setRealAdminAccount(adminAcc);
          } else if (acc.role === 'admin' && !acc.isDemoData) {
            setRealAdminAccount(acc);
          }
          setAccount(acc);
        }}
      />
    );
  }

  return <GatewayPage onSelectPortal={(role) => setSelectedPortal(role)} />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <OfferTrustRouter />
    </ErrorBoundary>
  );
}
