import React, { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ArrowLeft,
  Building2,
  GraduationCap,
  ShieldAlert,
  UserCheck,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Sparkles,
  PlusCircle,
  Mail,
  RefreshCw,
  LogOut,
} from 'lucide-react';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  FIREBASE_PROJECT_ID,
  googleProvider,
  apiFetch,
} from '../lib/firebase';
import { Organization, UserAccount, UserRole } from '../types/offertrust';
import { makeId, sendNotification, writeAuditLog } from '../lib/audit';
import {
  DemoPersonaPreset,
  createCustomDemoAccount,
  fetchDemoAccounts,
} from '../lib/demoPersonas';
import { getDemoDoc, getDemoDocs, setDemoSessionActive } from '../lib/demoStore';
import { VerihireLogo } from './VerihireLogo';

interface PortalAuthScreenProps {
  portalRole: UserRole;
  onBack: () => void;
  onAuthenticated: (account: UserAccount, realAdmin?: UserAccount) => void;
  onBeginDemoAuth?: () => void;
  onEndDemoAuth?: () => void;
}

const PORTAL_META: Record<
  UserRole,
  { title: string; subtitle: string; icon: React.ComponentType<{ className?: string }> }
> = {
  candidate: {
    title: 'Candidate Portal',
    subtitle: 'Access your verified offers, upload documents, and manage HR consent.',
    icon: GraduationCap,
  },
  hr: {
    title: 'HR Portal',
    subtitle: 'Verify candidates, review offer letters with AI, and request compensation consent.',
    icon: UserCheck,
  },
  company: {
    title: 'Company Portal',
    subtitle: 'Issue authentic offer letters, verify candidates, and approve HR employees.',
    icon: Building2,
  },
  admin: {
    title: 'Admin Portal',
    subtitle: 'Approve newly registered companies, oversee governance, and investigate fraud.',
    icon: ShieldAlert,
  },
};

export function PortalAuthScreen({
  portalRole,
  onBack,
  onAuthenticated,
  onBeginDemoAuth,
  onEndDemoAuth,
}: PortalAuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [setupSecret, setSetupSecret] = useState('');

  // Candidate registration fields
  const [fullName, setFullName] = useState('');
  const [college, setCollege] = useState('');
  const [department, setDepartment] = useState('');
  const [graduationYear, setGraduationYear] = useState('2026');
  const [phone, setPhone] = useState('');

  // HR registration fields
  const [hrSelectedOrgId, setHrSelectedOrgId] = useState('');
  const [hrCompanyName, setHrCompanyName] = useState('');
  const [designation, setDesignation] = useState('');
  const [workContact, setWorkContact] = useState('');
  const [realVerifiedOrgs, setRealVerifiedOrgs] = useState<Organization[]>([]);

  // Company registration fields
  const [companyName, setCompanyName] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [website, setWebsite] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [industry, setIndustry] = useState('');

  // Email Verification Gate for Real Firebase Auth users
  const [awaitingEmailVerification, setAwaitingEmailVerification] = useState<{
    uid: string;
    email: string;
    displayName: string;
  } | null>(null);

  // Demo email testing state (Zero Firebase Auth)
  const [demoPresets, setDemoPresets] = useState<DemoPersonaPreset[]>(() =>
    fetchDemoAccounts(portalRole),
  );
  const [demoOrgs, setDemoOrgs] = useState<Organization[]>(() =>
    getDemoDocs<Organization>('organizations'),
  );
  const [showCustomDemoForm, setShowCustomDemoForm] = useState(false);
  const [customDemoEmail, setCustomDemoEmail] = useState('');
  const [customDemoName, setCustomDemoName] = useState('');
  const [customDemoOrgId, setCustomDemoOrgId] = useState('');
  const [customDemoOrg, setCustomDemoOrg] = useState('');
  const [customDemoSub, setCustomDemoSub] = useState('');
  const [customDemoStartPending, setCustomDemoStartPending] = useState(
    portalRole === 'company' || portalRole === 'hr',
  );

  const [showDemoShowcase, setShowDemoShowcase] = useState(true);
  const [needsGoogleOnboarding, setNeedsGoogleOnboarding] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [emailProviderDisabled, setEmailProviderDisabled] = useState(false);
  const [infoMsg, setInfoMsg] = useState('');

  const meta = PORTAL_META[portalRole];
  const Icon = meta.icon;

  useEffect(() => {
    setDemoPresets(fetchDemoAccounts(portalRole));
    setDemoOrgs(getDemoDocs<Organization>('organizations'));
    setCustomDemoStartPending(portalRole === 'company' || portalRole === 'hr');
    setAwaitingEmailVerification(null);
    setNeedsGoogleOnboarding(false);
    setError('');
    setInfoMsg('');
  }, [portalRole]);

  useEffect(() => {
    if (needsGoogleOnboarding && portalRole === 'hr' && auth.currentUser) {
      getDocs(query(collection(db, 'organizations'), where('verificationStatus', '==', 'Verified')))
        .then((snap) => setRealVerifiedOrgs(snap.docs.map((d) => d.data() as Organization)))
        .catch(() => undefined);
    }
  }, [needsGoogleOnboarding, portalRole]);

  // 1-Click Demo Login — ZERO Firebase Auth / ZERO Google popup
  function handleDemoPersonaLogin(preset: DemoPersonaPreset) {
    setError('');
    setInfoMsg('');
    setDemoSessionActive(true);
    const liveDemoAcc = getDemoDoc<UserAccount>('users', preset.account.uid) || preset.account;
    onAuthenticated(liveDemoAcc);
  }

  async function handleCreateCustomDemo(e: React.FormEvent) {
    e.preventDefault();
    if (portalRole === 'admin') return;
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      const created = await createCustomDemoAccount({
        role: portalRole,
        email: customDemoEmail,
        displayName: customDemoName,
        orgOrCollege: customDemoOrg,
        designationOrDept: customDemoSub,
        organizationId: customDemoOrgId || undefined,
        autoApprove: portalRole === 'candidate' ? true : !customDemoStartPending,
      });
      setDemoPresets(fetchDemoAccounts(portalRole));
      setDemoOrgs(getDemoDocs<Organization>('organizations'));
      onAuthenticated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create custom demo email.');
    } finally {
      setLoading(false);
    }
  }

  async function finalizeUserSession(
    uid: string,
    userEmail: string,
    userName: string,
    emailVerified: boolean,
  ) {
    // Enforce Email Verification for Real Firebase Accounts before granting portal access
    if (!emailVerified) {
      setAwaitingEmailVerification({
        uid,
        email: userEmail,
        displayName: userName || 'VERIHIRE User',
      });
      setInfoMsg(
        `Verification link sent to ${userEmail}. Please verify your email inbox to activate real account access.`,
      );
      return;
    }

    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);

    // Special Admin Portal protection: Bootstrapped Admin Email must NEVER be trapped in a Candidate role
    if (portalRole === 'admin') {
      const isDesignated =
        userEmail.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() && emailVerified;
      let secretAuthorized = false;
      if (!isDesignated && setupSecret.trim()) {
        const res = await apiFetch('/api/admin/verify-setup-secret', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ setupSecret: setupSecret.trim() }),
        });
        if (res.ok) secretAuthorized = true;
      }

      const existingAdminSnap = await getDoc(doc(db, 'admins', uid)).catch(() => null);
      if (!isDesignated && !secretAuthorized && !existingAdminSnap?.exists()) {
        await signOut(auth);
        throw new Error(
          'Admin accounts cannot be created via public registration. Sign in with the designated administrator email or enter a valid INITIAL_ADMIN_SETUP_SECRET.',
        );
      }

      if (!existingAdminSnap?.exists()) {
        await setDoc(doc(db, 'admins', uid), {
          uid,
          email: userEmail,
          displayName: userName || 'Platform Administrator',
          createdAt: serverTimestamp(),
        });
      }

      let adminAccount: UserAccount;
      if (!snap.exists()) {
        adminAccount = {
          uid,
          email: userEmail,
          displayName: userName || 'Platform Administrator',
          role: 'admin',
          accountStatus: 'active',
        };
        await setDoc(userRef, {
          ...adminAccount,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const existingUser = snap.data() as UserAccount;
        if (existingUser.role !== 'admin') {
          await updateDoc(userRef, {
            role: 'admin',
            accountStatus: 'active',
            updatedAt: serverTimestamp(),
          });
        }
        adminAccount = { ...existingUser, role: 'admin', accountStatus: 'active' };
      }
      setDemoSessionActive(false);
      onAuthenticated(adminAccount, adminAccount);
      return;
    }

    if (snap.exists()) {
      const account = snap.data() as UserAccount;
      if (account.role !== portalRole) {
        await signOut(auth);
        throw new Error(
          `Role mismatch: This real Firebase account is registered as "${account.role.toUpperCase()}" and cannot sign in to the ${meta.title}. Use a different email or switch to the ${account.role.toUpperCase()} portal.`,
        );
      }
      if (account.accountStatus === 'suspended') {
        await signOut(auth);
        throw new Error(
          'This account has been suspended by an administrator. Contact platform support or submit an appeal.',
        );
      }
      setDemoSessionActive(false);
      onAuthenticated(account);
      return;
    }

    if (mode === 'login' && !needsGoogleOnboarding) {
      setNeedsGoogleOnboarding(true);
      setEmail(userEmail);
      if (!fullName && userName) setFullName(userName);
      setInfoMsg('Complete your portal profile details below to finish creating your real account.');
      return;
    }

    await createRoleProfileDocuments(uid, userEmail, userName, emailVerified);
  }

  async function createRoleProfileDocuments(
    uid: string,
    userEmail: string,
    fallbackName: string,
    emailVerified: boolean,
  ) {
    if (portalRole === 'candidate') {
      const name = fullName.trim() || fallbackName || 'Candidate';
      if (!college.trim() || !department.trim()) {
        throw new Error('College/University and Course/Department are required.');
      }
      const gradYear = Number(graduationYear) || 2026;
      const account: UserAccount = {
        uid,
        email: userEmail,
        displayName: name,
        role: 'candidate',
        accountStatus: 'active',
        ...(phone.trim() ? { phone: phone.trim() } : {}),
      };
      await setDoc(doc(db, 'users', uid), {
        ...account,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'candidateProfiles', uid), {
        uid,
        fullName: name,
        email: userEmail,
        college: college.trim(),
        department: department.trim(),
        graduationYear: gradYear,
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        allowHrSearch: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const [localPart, domainPart] = userEmail.split('@');
      const maskedEmail = domainPart ? `${localPart.slice(0, 2)}***@${domainPart}` : '';
      await setDoc(doc(db, 'candidateDirectory', uid), {
        uid,
        fullName: name,
        college: college.trim(),
        department: department.trim(),
        graduationYear: gradYear,
        allowHrSearch: true,
        maskedEmail,
        hasVerifiedOffers: false,
        offerCount: 0,
        verificationStatus: 'Pending',
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog({
        actorUid: uid,
        actorRole: 'candidate',
        actorEmail: userEmail,
        action: 'REGISTER_CANDIDATE',
        targetCollection: 'users',
        targetId: uid,
        newStatus: 'active',
      });
      if (!emailVerified) {
        setAwaitingEmailVerification({ uid, email: userEmail, displayName: name });
        return;
      }
      setDemoSessionActive(false);
      onAuthenticated(account);
      return;
    }

    if (portalRole === 'hr') {
      const name = fullName.trim() || fallbackName || 'HR Professional';
      if (!hrCompanyName.trim() || !designation.trim()) {
        throw new Error('Company name and designation are required for HR registration.');
      }

      // Link HR employee to verified Company organization so Company Portal receives the approval request
      let matchedOrg: Organization | undefined = realVerifiedOrgs.find(
        (o) => o.orgId === hrSelectedOrgId,
      );
      if (!matchedOrg) {
        try {
          const orgSnap = await getDocs(
            query(collection(db, 'organizations'), where('verificationStatus', '==', 'Verified')),
          );
          const allVerified = orgSnap.docs.map((d) => d.data() as Organization);
          const cleanInput = hrCompanyName.trim().toLowerCase();
          matchedOrg = allVerified.find(
            (o) =>
              o.orgId === hrSelectedOrgId ||
              o.name.trim().toLowerCase() === cleanInput ||
              o.name.trim().toLowerCase().includes(cleanInput),
          );
        } catch {
          // Proceed with text name if query fails
        }
      }

      const resolvedCompanyName = matchedOrg?.name || hrCompanyName.trim();
      const account: UserAccount = {
        uid,
        email: userEmail,
        displayName: name,
        role: 'hr',
        accountStatus: 'pending',
        ...(matchedOrg ? { organizationId: matchedOrg.orgId } : {}),
        organizationName: resolvedCompanyName,
        designation: designation.trim(),
        ...(workContact.trim() ? { phone: workContact.trim() } : {}),
      };
      await setDoc(doc(db, 'users', uid), {
        ...account,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'hrApplications', uid), {
        uid,
        fullName: name,
        workEmail: userEmail,
        companyName: resolvedCompanyName,
        ...(matchedOrg
          ? { organizationId: matchedOrg.orgId, companyOwnerUid: matchedOrg.ownerUid }
          : {}),
        designation: designation.trim(),
        ...(workContact.trim() ? { workContact: workContact.trim() } : {}),
        verificationStatus: 'Pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'hrDirectory', uid), {
        uid,
        fullName: name,
        companyName: resolvedCompanyName,
        ...(matchedOrg
          ? { organizationId: matchedOrg.orgId, companyOwnerUid: matchedOrg.ownerUid }
          : {}),
        designation: designation.trim(),
        verificationStatus: 'Pending',
        updatedAt: serverTimestamp(),
      });
      if (matchedOrg?.ownerUid) {
        await sendNotification({
          recipientUid: matchedOrg.ownerUid,
          recipientRole: 'company',
          title: 'New HR Employee Pending Approval',
          message: `${name} (${designation.trim()}) registered to join ${resolvedCompanyName}.`,
          type: 'hr_application_submitted',
          relatedEntityType: 'hr',
          relatedEntityId: uid,
        }).catch(() => undefined);
      }
      await writeAuditLog({
        actorUid: uid,
        actorRole: 'hr',
        actorEmail: userEmail,
        action: 'REGISTER_HR_PENDING',
        targetCollection: 'hrApplications',
        targetId: uid,
        newStatus: 'Pending',
      });
      if (!emailVerified) {
        setAwaitingEmailVerification({ uid, email: userEmail, displayName: name });
        return;
      }
      setDemoSessionActive(false);
      onAuthenticated(account);
      return;
    }

    if (portalRole === 'company') {
      if (!companyName.trim() || !registrationNumber.trim() || !contactPerson.trim() || !industry.trim()) {
        throw new Error('Company name, registration ID, contact person, and industry are required.');
      }
      const orgId = makeId('ORG');
      const account: UserAccount = {
        uid,
        email: userEmail,
        displayName: companyName.trim(),
        role: 'company',
        accountStatus: 'pending',
        organizationId: orgId,
        organizationName: companyName.trim(),
      };
      await setDoc(doc(db, 'users', uid), {
        ...account,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'organizations', orgId), {
        orgId,
        ownerUid: uid,
        name: companyName.trim(),
        officialEmail: userEmail,
        registrationNumber: registrationNumber.trim(),
        ...(website.trim() ? { website: website.trim() } : {}),
        contactPerson: contactPerson.trim(),
        industry: industry.trim(),
        verificationStatus: 'Pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog({
        actorUid: uid,
        actorRole: 'company',
        actorEmail: userEmail,
        action: 'REGISTER_COMPANY_PENDING',
        targetCollection: 'organizations',
        targetId: orgId,
        newStatus: 'Pending',
      });
      if (!emailVerified) {
        setAwaitingEmailVerification({ uid, email: userEmail, displayName: companyName.trim() });
        return;
      }
      setDemoSessionActive(false);
      onAuthenticated(account);
    }
  }

  async function handleResendEmailVerification() {
    if (!auth.currentUser) return;
    setLoading(true);
    setError('');
    setInfoMsg('');
    try {
      await sendEmailVerification(auth.currentUser);
      setInfoMsg(`Verification link re-sent to ${auth.currentUser.email}. Check your inbox and spam folder.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send verification email.');
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmEmailVerified() {
    if (!auth.currentUser) return;
    setLoading(true);
    setError('');
    setInfoMsg('');
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      if (!auth.currentUser.emailVerified) {
        setError('Your email is still not verified. Click the link in your inbox, then click Refresh again.');
        return;
      }
      setAwaitingEmailVerification(null);
      await finalizeUserSession(
        auth.currentUser.uid,
        auth.currentUser.email || '',
        auth.currentUser.displayName || '',
        true,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification check failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setEmailProviderDisabled(false);
    setLoading(true);
    onBeginDemoAuth?.();
    try {
      if (needsGoogleOnboarding && auth.currentUser) {
        await createRoleProfileDocuments(
          auth.currentUser.uid,
          auth.currentUser.email || email.trim(),
          auth.currentUser.displayName || fullName.trim(),
          auth.currentUser.emailVerified,
        );
        return;
      }

      if (mode === 'forgot') {
        if (!email.trim()) throw new Error('Enter your registered email address.');
        await sendPasswordResetEmail(auth, email.trim());
        setInfoMsg('Password reset email sent. Check your inbox.');
        return;
      }

      if (mode === 'register') {
        if (portalRole === 'admin') {
          throw new Error('Public registration is disabled for Administrator accounts.');
        }
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const displayName =
          portalRole === 'company' ? companyName.trim() : fullName.trim();
        if (displayName) {
          await updateProfile(cred.user, { displayName });
        }
        await sendEmailVerification(cred.user).catch(() => undefined);
        await createRoleProfileDocuments(
          cred.user.uid,
          cred.user.email || email.trim(),
          displayName,
          cred.user.emailVerified,
        );
        return;
      }

      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      await finalizeUserSession(
        cred.user.uid,
        cred.user.email || email.trim(),
        cred.user.displayName || '',
        cred.user.emailVerified,
      );
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setEmailProviderDisabled(true);
        setError(
          'Email/Password login is not enabled in Firebase Console yet. Enable Email/Password under Authentication -> Sign-in method to receive & sign in with real emails, or use Continue with Google below.',
        );
      } else {
        setError(err instanceof Error ? err.message : 'Authentication failed.');
      }
    } finally {
      onEndDemoAuth?.();
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setError('');
    setInfoMsg('');
    setLoading(true);
    onBeginDemoAuth?.();
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await finalizeUserSession(
        cred.user.uid,
        cred.user.email || '',
        cred.user.displayName || '',
        cred.user.emailVerified,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      onEndDemoAuth?.();
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4">
      <div className={`${needsGoogleOnboarding || awaitingEmailVerification ? 'max-w-xl' : 'max-w-5xl'} w-full mx-auto`}>
        <div className="flex items-center justify-between gap-4 mb-6">
          <button
            type="button"
            onClick={() => {
              if (needsGoogleOnboarding || awaitingEmailVerification) {
                signOut(auth).catch(() => undefined);
                setNeedsGoogleOnboarding(false);
                setAwaitingEmailVerification(null);
              }
              onBack();
            }}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to VERIHIRE Gateways</span>
          </button>
          <VerihireLogo size="sm" />
        </div>

        {awaitingEmailVerification ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <Mail className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">Verify Your Real Email Address</h1>
                <p className="text-xs text-slate-600 mt-1">
                  Real accounts require Firebase email verification before entering the portal. Demo accounts on the portal screen require no email verification.
                </p>
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{error}</span>
              </div>
            )}
            {infoMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                <span>{infoMsg}</span>
              </div>
            )}

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 space-y-1">
              <p>
                Signed in as <span className="font-mono font-semibold text-slate-900">{awaitingEmailVerification.email}</span>
              </p>
              <p>Click the verification link sent to your inbox, then press Continue below.</p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={loading}
                onClick={handleConfirmEmailVerified}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                <span>I&apos;ve Verified — Continue</span>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleResendEmailVerification}
                className="px-4 py-2.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-50"
              >
                Resend Verification Email
              </button>
              <button
                type="button"
                onClick={async () => {
                  await signOut(auth).catch(() => undefined);
                  setAwaitingEmailVerification(null);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Cancel &amp; Sign Out</span>
              </button>
            </div>
          </div>
        ) : (
          <div className={needsGoogleOnboarding ? '' : 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'}>
            <div className={`${needsGoogleOnboarding ? '' : 'lg:col-span-7'} bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-sm`}>
              <p className="text-[11px] font-semibold text-emerald-700 mb-3">
                Real Account Authentication · Firebase Auth &amp; Email Verification
              </p>
              <div className="flex items-start gap-3 mb-6">
                <div className="w-11 h-11 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-slate-900">{meta.title}</h1>
                  <p className="text-xs text-slate-600 mt-1">{meta.subtitle}</p>
                </div>
              </div>

              {portalRole !== 'admin' && !needsGoogleOnboarding && (
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-6">
                  <button
                    type="button"
                    onClick={() => { setMode('login'); setError(''); setInfoMsg(''); }}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => { setMode('register'); setError(''); setInfoMsg(''); }}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Register Account
                  </button>
                </div>
              )}

              {error && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                    <span>{error}</span>
                  </div>
                  {emailProviderDisabled && (
                    <a
                      href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/providers`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-red-900 underline"
                    >
                      <span>Enable Email/Password in Firebase Console</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}

              {infoMsg && (
                <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                  <span>{infoMsg}</span>
                </div>
              )}

              <form onSubmit={handleEmailSubmit} className="space-y-4">
                {!needsGoogleOnboarding && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {portalRole === 'hr' ? 'Official Work Email' : portalRole === 'company' ? 'Official Company Email' : 'Email Address'}
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@organization.com"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>

                    {mode !== 'forgot' && (
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-xs font-semibold text-slate-700">Password</label>
                          {mode === 'login' && (
                            <button
                              type="button"
                              onClick={() => { setMode('forgot'); setError(''); setInfoMsg(''); }}
                              className="text-xs text-emerald-700 hover:underline cursor-pointer"
                            >
                              Forgot password?
                            </button>
                          )}
                        </div>
                        <input
                          type="password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                    )}
                  </>
                )}

                {portalRole === 'admin' && mode === 'login' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Admin Bootstrap Secret (Optional — only for non-designated initial setup)
                    </label>
                    <input
                      type="password"
                      value={setupSecret}
                      onChange={(e) => setSetupSecret(e.target.value)}
                      placeholder="Leave blank if using designated admin email"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                )}

                {(mode === 'register' || needsGoogleOnboarding) && portalRole === 'candidate' && (
                  <div className="space-y-3 pt-2 border-t border-slate-200">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">College / University</label>
                        <input
                          type="text"
                          required
                          value={college}
                          onChange={(e) => setCollege(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Course / Department</label>
                        <input
                          type="text"
                          required
                          value={department}
                          onChange={(e) => setDepartment(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Graduation Year</label>
                        <input
                          type="number"
                          required
                          min={1990}
                          max={2035}
                          value={graduationYear}
                          onChange={(e) => setGraduationYear(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Phone (Optional)</label>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {(mode === 'register' || needsGoogleOnboarding) && portalRole === 'hr' && (
                  <div className="space-y-3 pt-2 border-t border-slate-200">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                      />
                    </div>
                    {realVerifiedOrgs.length > 0 && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Select Verified Employer Company
                        </label>
                        <select
                          value={hrSelectedOrgId}
                          onChange={(e) => {
                            const id = e.target.value;
                            setHrSelectedOrgId(id);
                            const found = realVerifiedOrgs.find((o) => o.orgId === id);
                            if (found) setHrCompanyName(found.name);
                          }}
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                        >
                          <option value="">-- Enter Exact Registered Company Name Below --</option>
                          {realVerifiedOrgs.map((o) => (
                            <option key={o.orgId} value={o.orgId}>
                              {o.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name</label>
                        <input
                          type="text"
                          required
                          value={hrCompanyName}
                          onChange={(e) => setHrCompanyName(e.target.value)}
                          placeholder="Exact registered company name"
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Designation</label>
                        <input
                          type="text"
                          required
                          value={designation}
                          onChange={(e) => setDesignation(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Work Contact Details</label>
                      <input
                        type="text"
                        value={workContact}
                        onChange={(e) => setWorkContact(e.target.value)}
                        placeholder="Direct phone or extension"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                      />
                    </div>
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                      New HR employees remain Pending until accepted or rejected by their Company.
                    </p>
                  </div>
                )}

                {(mode === 'register' || needsGoogleOnboarding) && portalRole === 'company' && (
                  <div className="space-y-3 pt-2 border-t border-slate-200">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name</label>
                        <input
                          type="text"
                          required
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Registration / CIN / EIN</label>
                        <input
                          type="text"
                          required
                          value={registrationNumber}
                          onChange={(e) => setRegistrationNumber(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Person</label>
                        <input
                          type="text"
                          required
                          value={contactPerson}
                          onChange={(e) => setContactPerson(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Industry</label>
                        <input
                          type="text"
                          required
                          value={industry}
                          onChange={(e) => setIndustry(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Official Website</label>
                      <input
                        type="url"
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                        placeholder="https://company.com"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                      />
                    </div>
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                      New Companies remain Pending until accepted or rejected by a VERIHIRE Administrator.
                    </p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {loading
                    ? 'Processing...'
                    : needsGoogleOnboarding
                      ? 'Complete Profile & Enter Portal'
                      : mode === 'forgot'
                        ? 'Send Password Reset Email'
                        : mode === 'register'
                          ? `Register ${meta.title.replace(' Portal', '')} Account`
                          : `Sign In to ${meta.title}`}
                </button>

                {mode === 'forgot' && (
                  <button
                    type="button"
                    onClick={() => setMode('login')}
                    className="w-full text-xs text-slate-600 hover:text-slate-900 py-1 cursor-pointer"
                  >
                    Return to Sign In
                  </button>
                )}
              </form>

              {!needsGoogleOnboarding && mode !== 'forgot' && (
                <>
                  <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
                    <div className="flex-1 h-px bg-slate-200" />
                    <span>or</span>
                    <div className="flex-1 h-px bg-slate-200" />
                  </div>
                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={loading}
                    className="w-full py-2.5 px-4 text-sm font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Continue with Google
                  </button>
                </>
              )}
            </div>

            {/* Instant Zero-Auth Demo Accounts Panel */}
            {!needsGoogleOnboarding && (
              <div className="lg:col-span-5 bg-white border border-emerald-200 rounded-xl shadow-sm overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowDemoShowcase((v) => !v)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left bg-emerald-50/60 hover:bg-emerald-50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center shrink-0">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900">
                        Demo Accounts (No Auth Needed)
                      </p>
                      <p className="text-[11px] text-slate-600">
                        Instant 1-click access for judges — zero login or verification required
                      </p>
                    </div>
                  </div>
                  {showDemoShowcase ? (
                    <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                </button>

                {showDemoShowcase && (
                  <div className="px-5 pb-5 pt-3 border-t border-emerald-100 space-y-3">
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      Click any demo account below to launch the {meta.title} immediately in prototype mode. Real accounts require Firebase authentication &amp; email verification on the left.
                    </p>

                    <div className="space-y-2">
                      {demoPresets.map((preset) => (
                        <button
                          key={preset.account.uid}
                          type="button"
                          onClick={() => handleDemoPersonaLogin(preset)}
                          className="w-full flex items-center justify-between gap-3 p-3 bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 rounded-lg text-left transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-slate-900">
                                {preset.account.displayName}
                              </span>
                              <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                {preset.badgeText}
                              </span>
                            </div>
                            <p className="text-xs font-mono text-emerald-700 truncate mt-0.5 flex items-center gap-1">
                              <Mail className="w-3 h-3 shrink-0" />
                              <span>{preset.account.email}</span>
                            </p>
                            <p className="text-[11px] text-slate-500 truncate mt-0.5">{preset.subtitle}</p>
                          </div>
                          <span className="px-2.5 py-1 text-xs font-semibold text-white bg-slate-900 rounded-md shrink-0">
                            Enter Demo
                          </span>
                        </button>
                      ))}
                    </div>

                    {portalRole !== 'admin' && (
                      <>
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => setShowCustomDemoForm((v) => !v)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-900 cursor-pointer"
                          >
                            <PlusCircle className="w-3.5 h-3.5" />
                            <span>
                              {showCustomDemoForm
                                ? 'Hide custom demo registration form'
                                : 'Register a new .demo account (Test Approvals)'}
                            </span>
                          </button>
                        </div>

                        {showCustomDemoForm && (
                          <form
                            onSubmit={handleCreateCustomDemo}
                            className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5"
                          >
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                  Demo Email
                                </label>
                                <input
                                  type="email"
                                  required
                                  value={customDemoEmail}
                                  onChange={(e) => setCustomDemoEmail(e.target.value)}
                                  placeholder={
                                    portalRole === 'candidate'
                                      ? 'neha.verma@vit.demo'
                                      : portalRole === 'hr'
                                        ? 'siddharth@apexcloud.demo'
                                        : 'jobs@novatech.demo'
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                  {portalRole === 'company' ? 'Company Name' : 'Full Name'}
                                </label>
                                <input
                                  type="text"
                                  required
                                  value={customDemoName}
                                  onChange={(e) => setCustomDemoName(e.target.value)}
                                  placeholder={
                                    portalRole === 'company' ? 'NovaTech Solutions' : 'Neha Verma'
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
                                />
                              </div>
                            </div>

                            {portalRole === 'hr' && (
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                  Select Employer Company
                                </label>
                                <select
                                  value={customDemoOrgId}
                                  onChange={(e) => {
                                    const id = e.target.value;
                                    setCustomDemoOrgId(id);
                                    const found = demoOrgs.find((o) => o.orgId === id);
                                    if (found) setCustomDemoOrg(found.name);
                                  }}
                                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
                                >
                                  <option value="">-- Choose Registered Demo Company --</option>
                                  {demoOrgs.map((o) => (
                                    <option key={o.orgId} value={o.orgId}>
                                      {o.name} ({o.verificationStatus})
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                  {portalRole === 'candidate'
                                    ? 'College / University'
                                    : portalRole === 'hr'
                                      ? 'Company Name'
                                      : 'Industry'}
                                </label>
                                <input
                                  type="text"
                                  value={customDemoOrg}
                                  onChange={(e) => setCustomDemoOrg(e.target.value)}
                                  placeholder={
                                    portalRole === 'candidate'
                                      ? 'VIT Vellore'
                                      : portalRole === 'hr'
                                        ? 'Apex Cloud Systems Pvt Ltd'
                                        : 'Enterprise SaaS'
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                  {portalRole === 'candidate'
                                    ? 'Department'
                                    : portalRole === 'hr'
                                      ? 'Designation'
                                      : 'Contact Person'}
                                </label>
                                <input
                                  type="text"
                                  value={customDemoSub}
                                  onChange={(e) => setCustomDemoSub(e.target.value)}
                                  placeholder={
                                    portalRole === 'candidate'
                                      ? 'Computer Science'
                                      : portalRole === 'hr'
                                        ? 'Technical Recruiter'
                                        : 'Ritu Sen'
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
                                />
                              </div>
                            </div>

                            {(portalRole === 'company' || portalRole === 'hr') && (
                              <label className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={customDemoStartPending}
                                  onChange={(e) => setCustomDemoStartPending(e.target.checked)}
                                  className="rounded border-slate-300"
                                />
                                <span>
                                  {portalRole === 'company'
                                    ? 'Start Pending (Admin accepts/rejects)'
                                    : 'Start Pending (Company accepts/rejects)'}
                                </span>
                              </label>
                            )}

                            <button
                              type="submit"
                              disabled={loading}
                              className="w-full py-2 px-3 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {loading ? 'Creating Demo Persona...' : 'Create & Enter Demo Portal'}
                            </button>
                          </form>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
