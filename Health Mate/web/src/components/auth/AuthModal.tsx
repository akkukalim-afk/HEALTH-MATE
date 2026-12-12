import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  GoogleAuthProvider,
  RecaptchaVerifier,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  type ConfirmationResult,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { Loader2, Mail, Phone, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { auth, db } from '@/lib/firebase';
import { normalizePhoneNumber } from '@/utils/phone';
import type { ConsentRecord } from '@/types/user';
 
type AuthModalMode = 'login' | 'signup';
type AuthTab = 'email' | 'google' | 'phone';
 
interface AuthModalProps {
  mode: AuthModalMode;
  onClose: () => void;
  onSwitchMode: (mode: AuthModalMode) => void;
}
 
const USING_EMULATORS = import.meta.env.VITE_USE_EMULATORS === 'true';
 
function getFriendlyAuthError(err: unknown, method: AuthTab = 'email'): string {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      // Firebase returns the same code for "wrong password" and "no such account".
      return USING_EMULATORS
        ? 'No account matches this email and password in the local Auth emulator. Emulator accounts only exist after you sign up or run `npm run seed` in this emulator session (they are wiped if the emulators were started without saved data). Create a new account or re-run the seed.'
        : 'Invalid email or password, or no account exists for this email yet. Check for typos or create a new account.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact the Health Mate admin.';
    case 'auth/network-request-failed':
      return USING_EMULATORS
        ? 'Could not reach the Firebase Auth emulator at 127.0.0.1:9099. Make sure `npm run dev` (or `npm run emulators`) is running.'
        : 'Network error while contacting Firebase. Check your connection and try again.';
    case 'auth/api-key-not-valid':
    case 'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
    case 'auth/invalid-api-key':
      return `Firebase is not configured for this build (${code}). Set the VITE_FIREBASE_* values in web/.env.local, or set VITE_USE_EMULATORS=true for local development.`;
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try logging in instead.';
    case 'auth/weak-password':
      return 'Please choose a password with at least 6 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/invalid-phone-number':
      return 'Please enter a valid phone number with country code (e.g. +919876543210).';
    case 'auth/too-many-requests':
      return 'Too many OTP requests right now. Please wait a minute and try again.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing.';
    case 'auth/invalid-verification-code':
      return 'The OTP code entered is incorrect. Please check and try again.';
    case 'auth/code-expired':
      return 'This OTP has expired. Click Resend OTP to get a new code.';
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      if (method === 'email') {
        return `Email/Password sign-in is not enabled in Firebase (${code}). Enable it under Firebase Console -> Authentication -> Sign-in method -> Email/Password.`;
      }
      if (method === 'google') {
        return `Google sign-in is not enabled in Firebase (${code}). Enable it under Firebase Console -> Authentication -> Sign-in method -> Google.`;
      }
      return `Phone sign-in is disabled or incomplete in Firebase Console (${code}). Enable Phone under Authentication -> Sign-in method -> Save.`;
    case 'auth/billing-not-enabled':
      return `Live SMS OTP requires upgrading Firebase to the Blaze plan (${code}). On the Spark plan, add a test phone number in Firebase Console -> Authentication -> Phone -> Phone numbers for testing.`;
    case 'auth/captcha-check-failed':
    case 'auth/invalid-app-credential':
    case 'auth/missing-client-identifier':
      return `reCAPTCHA check failed (${code}). If you are using Brave/ad-blocker, lower Shields for this site or click "Use checkbox verification" below.`;
    case 'auth/app-not-authorized':
      return `This app or domain is not authorized for Phone Auth (${code}). Check Authorized Domains in Firebase Authentication Settings.`;
    case 'auth/quota-exceeded':
      return `Daily Firebase SMS quota exceeded (${code}). Please try again later or upgrade quota in Google Cloud.`;
    case 'auth/unauthorized-domain':
      return 'This domain is not yet authorized in Firebase Authentication settings.';
    default:
      return (err as Error)?.message || 'Authentication failed. Please try again.';
  }
}
 
export function AuthModal({ mode, onClose, onSwitchMode }: AuthModalProps) {
  const { i18n } = useTranslation();
  const navigate = useNavigate();
 
  const [authTab, setAuthTab] = useState<AuthTab>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('+91');
  const [normalizedSentPhone, setNormalizedSentPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [consentChecked, setConsentChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [useVisibleCaptcha, setUseVisibleCaptcha] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
 
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
 
  const resetRecaptcha = () => {
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch {
        // ignore
      }
      recaptchaRef.current = null;
    }
    if (recaptchaContainerRef.current) {
      recaptchaContainerRef.current.innerHTML = '';
    }
  };
 
  useEffect(() => {
    setError(null);
    setInfoMsg(null);
    setConfirmation(null);
    setOtp('');
    resetRecaptcha();
  }, [mode, authTab]);
 
  useEffect(() => {
    return () => {
      resetRecaptcha();
    };
  }, []);
 
  const routeAfterAuth = async (uid: string, createdWithConsent = false) => {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);
 
    if (createdWithConsent) {
      const consent: ConsentRecord = {
        accepted: true,
        acceptedAt: new Date().toISOString(),
        aiDisclosureAccepted: true,
        voiceProcessingAccepted: true,
        version: 'dpdp-2023-v1',
      };
      await setDoc(
        userRef,
        {
          uid,
          role: 'patient',
          preferredLanguage: i18n.language || 'en',
          ...(auth.currentUser?.phoneNumber ? { phone: auth.currentUser.phoneNumber } : {}),
          consent,
          onboardingCompleted: snap.exists() ? Boolean(snap.data()?.onboardingCompleted) : false,
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      );
    }
 
    onClose();
    if (snap.exists() && snap.data()?.onboardingCompleted) {
      navigate('/home');
    } else {
      navigate('/onboarding');
    }
  };
 
  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
 
    if (mode === 'signup' && !consentChecked) {
      setError('Please accept the data use, voice processing, and AI disclosure consent to continue.');
      return;
    }
 
    setSubmitting(true);
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await routeAfterAuth(cred.user.uid, true);
      } else {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        await routeAfterAuth(cred.user.uid, false);
      }
    } catch (err) {
      setError(getFriendlyAuthError(err, 'email'));
    } finally {
      setSubmitting(false);
    }
  };
 
  const handleForgotPassword = async () => {
    setError(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setError('Enter your email address above first, then click Forgot password.');
      return;
    }
    setSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfoMsg('Password reset link sent to your email address.');
    } catch (err) {
      setError(getFriendlyAuthError(err, 'email'));
    } finally {
      setSubmitting(false);
    }
  };
 
  const handleGoogleSignIn = async () => {
    setError(null);
    setInfoMsg(null);
    if (mode === 'signup' && !consentChecked) {
      setError('Please accept the consent notice before creating your account.');
      return;
    }
    setSubmitting(true);
    try {
      const provider = new GoogleAuthProvider();
      const cred = await signInWithPopup(auth, provider);
      await routeAfterAuth(cred.user.uid, mode === 'signup');
    } catch (err) {
      setError(getFriendlyAuthError(err, 'google'));
    } finally {
      setSubmitting(false);
    }
  };
 
  const sendOtpToPhone = async () => {
    setError(null);
    setInfoMsg(null);
    if (mode === 'signup' && !consentChecked) {
      setError('Please accept the consent notice before continuing.');
      return;
    }
 
    const formatted = normalizePhoneNumber(phone);
    if (!/^\+[1-9]\d{7,14}$/.test(formatted)) {
      setError('Enter a valid 10-digit mobile number (or include country code like +919876543210).');
      return;
    }
 
    setSubmitting(true);
    try {
      resetRecaptcha();
      const mountNode = document.createElement('div');
      recaptchaContainerRef.current?.appendChild(mountNode);
      const verifier = new RecaptchaVerifier(auth, mountNode, {
        size: useVisibleCaptcha ? 'normal' : 'invisible',
        'expired-callback': () => {
          resetRecaptcha();
        },
      });
      recaptchaRef.current = verifier;
      auth.languageCode = i18n.language || 'en';
      const result = await signInWithPhoneNumber(auth, formatted, verifier);
      setConfirmation(result);
      setNormalizedSentPhone(formatted);
      setInfoMsg(`OTP sent to ${formatted}.`);
    } catch (err) {
      resetRecaptcha();
      const code = (err as { code?: string })?.code ?? '';
      if (
        code === 'auth/captcha-check-failed' ||
        code === 'auth/invalid-app-credential' ||
        code === 'auth/missing-client-identifier'
      ) {
        setUseVisibleCaptcha(true);
      }
      setError(getFriendlyAuthError(err, 'phone'));
    } finally {
      setSubmitting(false);
    }
  };
 
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendOtpToPhone();
  };
 
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmation) return;
    setError(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      const cred = await confirmation.confirm(otp.trim());
      await routeAfterAuth(cred.user.uid, mode === 'signup');
    } catch (err) {
      setError(getFriendlyAuthError(err, 'phone'));
    } finally {
      setSubmitting(false);
    }
  };
 
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'login' ? 'Login to Health Mate' : 'Create Health Mate Account'}
    >
      <div className="w-full max-w-md rounded-card-lg bg-white p-6 sm:p-7 shadow-2xl space-y-5 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 rounded-full p-2 text-slate-400 hover:bg-lavender-50 hover:text-slate-700"
        >
          <X className="h-5 w-5" />
        </button>
 
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold text-primary-dark">
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </h2>
          <p className="text-sm text-slate-500">
            {mode === 'login'
              ? 'Sign in with Email, Google, or Phone OTP to continue with AIRA.'
              : 'Join Health Mate to book doctors and track your hospital journey.'}
          </p>
        </div>
 
        <div className="grid grid-cols-3 gap-1.5 rounded-full bg-lavender-100 p-1">
          {(['email', 'google', 'phone'] as AuthTab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setAuthTab(tab)}
              className={`rounded-full py-2 text-xs font-semibold capitalize transition ${
                authTab === tab
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-primary-dark hover:bg-white/60'
              }`}
            >
              {tab === 'phone' ? 'Phone OTP' : tab}
            </button>
          ))}
        </div>
 
        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"
          >
            {error}
          </div>
        )}
 
        {infoMsg && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700">
            {infoMsg}
          </div>
        )}
 
        {mode === 'signup' && (
          <label className="flex items-start gap-3 rounded-2xl border border-lavender-200 bg-lavender-50/75 p-3.5 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-lavender-300 text-primary focus:ring-primary"
            />
            <span>
              <strong className="text-primary-dark">AI & DPDP Consent:</strong> You are talking to
              an AI assistant (AIRA), not a doctor. I consent to Health Mate processing my profile
              and voice transcripts to coordinate hospital appointments.
            </span>
          </label>
        )}
 
        {authTab === 'email' && (
          <form onSubmit={handleEmailSubmit} className="space-y-3">
            <div className="relative">
              <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                aria-label="Email address"
                className="w-full rounded-2xl border border-lavender-300 pl-10 pr-4 py-3 text-sm focus:border-primary focus:outline-none"
              />
            </div>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 characters)"
              aria-label="Password"
              className="w-full rounded-2xl border border-lavender-300 px-4 py-3 text-sm focus:border-primary focus:outline-none"
            />
            {mode === 'login' && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleForgotPassword()}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-primary to-primary-light py-3.5 text-sm font-semibold text-white shadow-md hover:opacity-95 disabled:opacity-60 transition"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{mode === 'login' ? 'Sign In' : 'Create Account'}</span>
            </button>
          </form>
        )}
 
        {authTab === 'google' && (
          <div className="space-y-3">
            <div className="rounded-2xl border border-lavender-200 bg-lavender-50/70 p-4 text-center text-xs text-slate-600 flex items-center justify-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <span>Instant sign-in powered by Firebase Google Authentication.</span>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogleSignIn}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-primary to-primary-light py-3.5 text-sm font-semibold text-white shadow-md hover:opacity-95 disabled:opacity-60 transition"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Continue with Google</span>
            </button>
          </div>
        )}
 
        {authTab === 'phone' && !confirmation && (
          <form onSubmit={handleSendOtp} className="space-y-3">
            <div className="relative">
              <Phone className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                aria-label="Phone number"
                className="w-full rounded-2xl border border-lavender-300 pl-10 pr-4 py-3 text-sm focus:border-primary focus:outline-none"
              />
            </div>
            <p className="text-[11px] text-slate-500">
              Enter your 10-digit mobile number (we automatically add +91) or full country code.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-primary to-primary-light py-3.5 text-sm font-semibold text-white shadow-md hover:opacity-95 disabled:opacity-60 transition"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Send OTP</span>
            </button>
            <div className="text-center">
              <button
                type="button"
                onClick={() => {
                  resetRecaptcha();
                  setUseVisibleCaptcha((v) => !v);
                }}
                className="text-[11px] font-medium text-primary hover:underline"
              >
                {useVisibleCaptcha
                  ? 'Use invisible verification'
                  : 'Using Brave / privacy blocker? Use checkbox verification'}
              </button>
            </div>
          </form>
        )}
 
        {authTab === 'phone' && confirmation && (
          <form onSubmit={handleVerifyOtp} className="space-y-3">
            <div className="text-xs text-slate-600 text-center">
              Enter the 6-digit OTP sent to <strong>{normalizedSentPhone}</strong>
            </div>
            <input
              type="text"
              required
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="Enter 6-digit OTP"
              aria-label="Verification OTP"
              className="w-full rounded-2xl border border-lavender-300 px-4 py-3 text-sm tracking-widest text-center focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-primary to-primary-light py-3.5 text-sm font-semibold text-white shadow-md hover:opacity-95 disabled:opacity-60 transition"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Verify OTP & Continue</span>
            </button>
 
            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={() => {
                  setConfirmation(null);
                  setOtp('');
                  setInfoMsg(null);
                }}
                className="text-slate-500 hover:text-primary-dark"
              >
                Change phone number
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void sendOtpToPhone()}
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Resend OTP</span>
              </button>
            </div>
          </form>
        )}
 
        <div
          id="hm-recaptcha-container"
          ref={recaptchaContainerRef}
          className="flex justify-center"
        />
 
        <div className="text-center text-xs text-slate-500">
          {mode === 'login' ? (
            <>
              New to Health Mate?{' '}
              <button
                type="button"
                onClick={() => onSwitchMode('signup')}
                className="font-semibold text-primary hover:underline"
              >
                Create New Account
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => onSwitchMode('login')}
                className="font-semibold text-primary hover:underline"
              >
                Login
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
 