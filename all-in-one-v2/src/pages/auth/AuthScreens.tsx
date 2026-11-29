import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Boxes, Check, ChevronLeft, Eye, EyeOff, Fingerprint, Lock, Mail, ScanFace, Store } from 'lucide-react';
import { toast } from 'sonner';
import { BiometricPromptSheet } from '@/src/components/BiometricPromptSheet';
import { MobileFrame } from '@/src/components/layout/MobileFrame';
import { BrandMark, Field, Select, TextInput } from '@/src/components/ui-kit';
import { useAppStore } from '@/src/store/AppStore';
import { WorkspaceChannel } from '@/src/types/store';

export function LoginScreen() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    state,
    workspaceChannel,
    setWorkspaceChannel,
    authenticateLocalUser,
    syncBackendOwnerSession,
    signIn,
    accountsList,
    hasRegisteredAccount,
    updatePrefs,
  } = useAppStore();
  const modeParam = searchParams.get('mode');
  const [selectedChannel, setSelectedChannel] = useState<WorkspaceChannel>(
    modeParam === 'wholesale' ? 'wholesale' : modeParam === 'retail' ? 'retail' : workspaceChannel
  );
  const [identifier, setIdentifier] = useState(state.session.email || '');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [biometricOpen, setBiometricOpen] = useState(false);

  useEffect(() => {
    if (modeParam === 'wholesale' || modeParam === 'retail') {
      setSelectedChannel(modeParam);
      setWorkspaceChannel(modeParam);
    }
  }, [modeParam]);

  const selectChannel = (ch: WorkspaceChannel) => {
    setSelectedChannel(ch);
    setWorkspaceChannel(ch);
  };

  const canUseBiometrics =
    state.prefs.biometricEnabled &&
    Boolean(state.prefs.biometricCredential) &&
    (state.prefs.biometricRequireOn?.appUnlock ?? true);
  const isFace = state.prefs.biometricCredential?.method === 'faceid';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanIdentifier = identifier.trim();
    if (!cleanIdentifier) {
      setError('Enter your email or phone number');
      return;
    }
    if (!password) {
      setError('Enter your password');
      return;
    }

    setLoading(true);
    setError('');
    try {
      // Frontend-only: try local accounts first, then demo fallback
      const localRes = authenticateLocalUser(cleanIdentifier, password);
      if (localRes.ok) {
        setWorkspaceChannel(selectedChannel);
        toast.success(`Signed in to ${selectedChannel === 'wholesale' ? 'Wholesale' : 'Retail'} Workspace`);
        navigate('/mobile/app/dashboard');
        return;
      }
      // Demo fallback: allow any login with password "demo" or "1234"
      if (password === 'demo' || password === '1234' || password === '0000') {
        signIn(cleanIdentifier, cleanIdentifier.split('@')[0] || 'Demo User');
        setWorkspaceChannel(selectedChannel);
        toast.success(`Demo mode: Signed in to ${selectedChannel === 'wholesale' ? 'Wholesale' : 'Retail'} Workspace`);
        navigate('/mobile/app/dashboard');
        return;
      }
      setError('Invalid email/phone or password. Use password "demo" for demo mode.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <MobileFrame className="px-5 pt-10 pb-6 justify-between">
      <div className="space-y-5 anim-rise">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Back"
          className="w-9 h-9 rounded-full border border-border bg-card flex items-center justify-center shadow-sm press"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <BrandMark withText size="md" />

        <div>
          <h1 className="font-heading text-[24px] font-extrabold tracking-tight text-foreground">
            Choose Workspace & Sign In
          </h1>
          <p className="text-[13px] text-muted-foreground mt-1">
            Select Retail or Wholesale before signing in so each channel stays completely separate.
          </p>
        </div>

        {/* Two-Way Retail vs Wholesale Selector */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => selectChannel('retail')}
            className={`rounded-2xl border-2 p-3.5 text-left transition-all press ${
              selectedChannel === 'retail'
                ? 'border-primary bg-primary/[0.06] shadow-xs'
                : 'border-border bg-card hover:border-primary/40'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  selectedChannel === 'retail' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                }`}
              >
                <Store className="w-4.5 h-4.5" />
              </div>
              {selectedChannel === 'retail' && (
                <span className="w-5 h-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                  <Check className="w-3 h-3" />
                </span>
              )}
            </div>
            <div className="font-heading text-[13.5px] font-extrabold text-foreground">Retail</div>
            <div className="text-[11px] text-muted-foreground leading-snug mt-0.5">
              Tafaariiq · Unit POS & counter sales
            </div>
          </button>

          <button
            type="button"
            onClick={() => selectChannel('wholesale')}
            className={`rounded-2xl border-2 p-3.5 text-left transition-all press ${
              selectedChannel === 'wholesale'
                ? 'border-amber-600 bg-amber-500/[0.07] shadow-xs'
                : 'border-border bg-card hover:border-amber-500/40'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  selectedChannel === 'wholesale' ? 'bg-amber-600 text-white' : 'bg-muted text-muted-foreground'
                }`}
              >
                <Boxes className="w-4.5 h-4.5" />
              </div>
              {selectedChannel === 'wholesale' && (
                <span className="w-5 h-5 rounded-full bg-amber-600 text-white flex items-center justify-center">
                  <Check className="w-3 h-3" />
                </span>
              )}
            </div>
            <div className="font-heading text-[13.5px] font-extrabold text-foreground">Wholesale</div>
            <div className="text-[11px] text-muted-foreground leading-snug mt-0.5">
              Jumlo · Cartons, packs & bulk trade
            </div>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Email or phone number" error={error}>
            <TextInput
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                setError('');
              }}
              leftIcon={<Mail className="w-4 h-4" />}
              placeholder="you@business.com"
            />
          </Field>

          <Field label="Password">
            <TextInput
              type={showPass ? 'text' : 'password'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError('');
              }}
              placeholder="Enter password"
              leftIcon={<Lock className="w-4 h-4" />}
              rightIcon={
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
            />
          </Field>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setRemember(!remember)}
              className="inline-flex items-center gap-2 text-[12.5px] font-medium text-muted-foreground"
            >
              <span
                className={`w-4.5 h-4.5 rounded-md flex items-center justify-center border ${
                  remember ? 'bg-primary border-primary text-primary-foreground' : 'border-input bg-card'
                }`}
              >
                {remember && <Check className="w-3 h-3" />}
              </span>
              Remember me
            </button>
            <Link to="/mobile/auth/forgot-password" className="text-[12.5px] font-bold text-primary hover:underline">
              Forgot Password
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground font-heading text-[14px] font-bold shadow-float press disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>

          {canUseBiometrics && (
            <button
              type="button"
              onClick={() => setBiometricOpen(true)}
              className="w-full py-3 rounded-2xl border border-border bg-card text-foreground font-heading text-[13.5px] font-bold flex items-center justify-center gap-2 press"
            >
              {isFace ? <ScanFace className="w-4.5 h-4.5 text-primary" /> : <Fingerprint className="w-4.5 h-4.5 text-primary" />}
              Sign in with {isFace ? 'Face ID' : 'Fingerprint'}
            </button>
          )}
        </form>

        {!hasRegisteredAccount && (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 px-4 py-3 text-center text-[11.5px] text-muted-foreground">
            Sign in with your <Link to="/register" className="text-primary font-bold hover:underline">Owner Account (/register)</Link> or tap <Link to="/mobile/auth/register" className="text-primary font-bold hover:underline">Create Account</Link>.
          </div>
        )}
      </div>

      <div className="text-center text-[12.5px] text-muted-foreground pt-6 space-y-1.5">
        <div>
          New to GanacsiPro?{' '}
          <Link to="/register" className="text-primary font-bold hover:underline">
            Create Account
          </Link>
        </div>
        <div className="text-[11.5px]">
          <Link to="/register" className="text-muted-foreground hover:text-primary underline">
            Open Full Business Registration (/register)
          </Link>
        </div>
      </div>

      <BiometricPromptSheet
        open={biometricOpen}
        onOpenChange={setBiometricOpen}
        mode="verify"
        title={`Sign in with ${isFace ? 'Face ID' : 'Fingerprint'}`}
        subtitle="Verify your identity to unlock your GanacsiPro workspace"
        userId={state.session.email || accountsList[0]?.email || 'owner-1'}
        userName={state.session.email || accountsList[0]?.email || ''}
        userDisplayName={state.session.name || accountsList[0]?.name || 'Owner'}
        credential={state.prefs.biometricCredential}
        onSuccess={({ verifiedAt, method }) => {
          if (state.prefs.biometricCredential) {
            updatePrefs({
              biometricCredential: {
                ...state.prefs.biometricCredential,
                lastVerifiedAt: verifiedAt,
              },
            });
          }
          const target = identifier.trim() || state.session.email || accountsList[0]?.email || '';
          const matched = accountsList.find(
            (a) => a.email.toLowerCase() === target.toLowerCase() || a.phone === target
          );
          signIn(target, matched?.name || state.session.name, matched?.role || state.session.role);
          setWorkspaceChannel(selectedChannel);
          toast.success(`Signed in to ${selectedChannel === 'wholesale' ? 'Wholesale' : 'Retail'} with ${method === 'faceid' ? 'Face ID' : 'Fingerprint'}`);
          navigate('/mobile/app/dashboard');
        }}
      />
    </MobileFrame>
  );
}

export function RegisterScreen() {
  const navigate = useNavigate();
  const { registerLocalUser, signIn } = useAppStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('Somaliland');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !phone.trim()) {
      toast.error('Please fill in all required fields');
      return;
    }
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    if (password !== confirm) {
      toast.error('Passwords do not match');
      return;
    }
    if (!agreed) {
      toast.error('Please accept the Terms of Service');
      return;
    }

    setLoading(true);
    try {
      // Frontend-only: register locally
      registerLocalUser({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        role: 'owner',
      });
      signIn(email.trim(), name.trim(), 'owner');
      toast.success('Account created successfully!');
      navigate('/mobile/setup/business');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not create account');
    } finally {
      setLoading(false);
    }
  };

  return (
    <MobileFrame className="px-5 pt-10 pb-6 justify-between">
      <div className="space-y-4 anim-rise">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Back"
          className="w-9 h-9 rounded-full border border-border bg-card flex items-center justify-center shadow-sm press"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <BrandMark withText size="md" />

        <div>
          <h1 className="font-heading text-[22px] font-extrabold tracking-tight text-foreground">
            Create your account
          </h1>
          <p className="text-[12.5px] text-muted-foreground mt-0.5">
            Set up your business workspace in a few minutes.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <Field label="Full Name" required>
            <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Owner full name" />
          </Field>
          <Field label="Email" required>
            <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@business.com" />
          </Field>
          <Field label="Phone" required>
            <TextInput value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+252 63 000 0000" />
          </Field>
          <Field label="Country">
            <Select value={country} onChange={(e) => setCountry(e.target.value)}>
              <option value="Somaliland">Somaliland</option>
              <option value="Somalia">Somalia</option>
              <option value="Djibouti">Djibouti</option>
              <option value="Kenya">Kenya</option>
              <option value="Ethiopia">Ethiopia</option>
            </Select>
          </Field>
          <Field label="Password" required hint="At least 8 characters">
            <TextInput type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
          </Field>
          <Field label="Confirm password" required>
            <TextInput type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="••••••••" />
          </Field>

          <button
            type="button"
            onClick={() => setAgreed(!agreed)}
            className="flex items-center gap-2.5 text-[12px] text-muted-foreground pt-1 text-left"
          >
            <span
              className={`w-4.5 h-4.5 rounded-md border flex items-center justify-center shrink-0 ${
                agreed ? 'bg-primary border-primary text-primary-foreground' : 'border-input bg-card'
              }`}
            >
              {agreed && <Check className="w-3 h-3" />}
            </span>
            <span>I agree to the Terms of Service and Privacy Policy.</span>
          </button>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground font-heading text-[14px] font-bold shadow-float press mt-2 disabled:opacity-60"
          >
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>
      </div>

      <div className="text-center text-[12.5px] text-muted-foreground pt-4">
        Already have an account?{' '}
        <Link to="/mobile/auth/login" className="text-primary font-bold hover:underline">
          Sign In
        </Link>
      </div>
    </MobileFrame>
  );
}

export function ForgotPasswordScreen() {
  const navigate = useNavigate();
  const { state, accountsList } = useAppStore();
  const [email, setEmail] = useState(state.session.email || '');
  const [sent, setSent] = useState(false);

  return (
    <MobileFrame className="px-5 pt-10 pb-6">
      <div className="space-y-5 anim-rise">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Back"
          className="w-9 h-9 rounded-full border border-border bg-card flex items-center justify-center shadow-sm press"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <BrandMark withText size="md" />
        <div>
          <h1 className="font-heading text-[22px] font-extrabold text-foreground">Reset password</h1>
          <p className="text-[12.5px] text-muted-foreground mt-1">
            Enter your registered workspace email to reset your password.
          </p>
        </div>

        {sent ? (
          <div className="rounded-2xl bg-success/10 border border-success/20 p-4 space-y-3">
            <div className="text-[13.5px] font-bold text-success">Account verified</div>
            <p className="text-[12px] text-muted-foreground">
              Continue below to choose a new password for <span className="font-semibold text-foreground">{email}</span>.
            </p>
            <button
              type="button"
              onClick={() => navigate(`/mobile/auth/reset-password?email=${encodeURIComponent(email.trim())}`)}
              className="w-full py-3 rounded-xl bg-primary text-primary-foreground text-[13px] font-bold press"
            >
              Continue to Reset Password
            </button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = email.trim().toLowerCase();
              if (!clean) {
                toast.error('Enter your email address');
                return;
              }
              const exists = accountsList.some((a) => a.email.toLowerCase() === clean);
              if (!exists) {
                toast.error('No registered account found with that email');
                return;
              }
              setSent(true);
              toast.success('Verification ready');
            }}
            className="space-y-4"
          >
            <Field label="Email address" required>
              <TextInput
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@business.com"
                leftIcon={<Mail className="w-4 h-4" />}
              />
            </Field>
            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground font-heading text-[14px] font-bold shadow-float press"
            >
              Find Account
            </button>
          </form>
        )}
      </div>
    </MobileFrame>
  );
}

export function ResetPasswordScreen() {
  const navigate = useNavigate();
  const { resetLocalPassword, state } = useAppStore();
  const params = new URLSearchParams(window.location.search);
  const [identifier, setIdentifier] = useState(params.get('email') || state.session.email || '');
  const [pass, setPass] = useState('');
  const [confirm, setConfirm] = useState('');

  return (
    <MobileFrame className="px-5 pt-10 pb-6">
      <div className="space-y-5 anim-rise">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Back"
          className="w-9 h-9 rounded-full border border-border bg-card flex items-center justify-center shadow-sm press"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <BrandMark withText size="md" />
        <div>
          <h1 className="font-heading text-[22px] font-extrabold text-foreground">Create new password</h1>
          <p className="text-[12.5px] text-muted-foreground mt-1">Choose a strong password for your account.</p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!identifier.trim()) {
              toast.error('Enter your account email or phone');
              return;
            }
            if (pass.length < 6 || pass !== confirm) {
              toast.error('Passwords must match and be at least 6 characters');
              return;
            }
            const res = resetLocalPassword(identifier.trim(), pass);
            if (!res.ok) {
              toast.error(res.error || 'Could not reset password');
              return;
            }
            toast.success('Password updated');
            navigate('/mobile/auth/login');
          }}
          className="space-y-4"
        >
          <Field label="Account email" required>
            <TextInput type="email" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="you@business.com" />
          </Field>
          <Field label="New password" required>
            <TextInput type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="••••••••" />
          </Field>
          <Field label="Confirm password" required>
            <TextInput type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="••••••••" />
          </Field>
          <button
            type="submit"
            className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground font-heading text-[14px] font-bold shadow-float press"
          >
            Update password
          </button>
        </form>
      </div>
    </MobileFrame>
  );
}


