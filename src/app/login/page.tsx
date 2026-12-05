'use client';

import { FormEvent, useState } from 'react';
import { Code2, ShieldCheck } from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import './auth.css';

function authErrorMessage(error: unknown, mode: 'signin' | 'signup') {
  const authError = error as { code?: string; message?: string; status?: number };
  const code = authError?.code ?? '';
  const detail = authError?.message?.toLowerCase() ?? '';

  if (code === 'signup_disabled' || detail.includes('signups not allowed')) return 'New account creation is disabled in the Supabase project. Enable signups under Authentication settings.';
  if (code === 'user_already_exists' || code === 'email_exists') return 'An account may already exist for this email. Try signing in instead.';
  if (code === 'email_not_confirmed') return 'Confirm your email using the message Supabase sent, then sign in.';
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit') return 'Too many attempts were made. Wait a few minutes and try again.';
  if (code === 'weak_password') return 'Choose a stronger password with at least 12 characters.';
  if (code === 'email_address_invalid' || code === 'validation_failed') return 'Check that your email address and password meet the requirements.';
  if (code === 'redirect_to_not_allowed' || detail.includes('redirect')) return `Supabase rejected this app's email callback. Add ${window.location.origin}/auth/callback to Authentication URL Configuration.`;
  if (mode === 'signin') return 'Sign-in failed. Check your email and password, and confirm your email address if required.';
  return 'Account creation failed. Check the details and Supabase Auth settings, then try again.';
}

export default function LoginPage() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setError('');
    const supabase = createClient();
    try {
      if (mode === 'signup') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin + '/auth/callback?next=/mfa/setup' },
        });
        if (signUpError) {
          setError(authErrorMessage(signUpError, 'signup'));
          return;
        }
        if (!data.session) {
          setMessage('Check your email to confirm your account, then return here to sign in.');
          return;
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (signInError) {
          setError(authErrorMessage(signInError, 'signin'));
          return;
        }
      }

      // Authentication succeeded. Keep MFA/session errors distinct from account
      // creation errors so users don't accidentally retry sign-up.
      try {
      const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assuranceError) throw assuranceError;
      if (assurance.currentLevel === 'aal2') {
        window.location.assign('/');
        return;
      }
      const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
      if (factorsError) throw factorsError;
      window.location.assign(factors.totp.some((factor) => factor.status === 'verified') ? '/mfa/verify' : '/mfa/setup');
      } catch {
        setError('Your account is authenticated, but we could not check its authenticator setup. Refresh the page and sign in again.');
      }
    } catch (authFailure) {
      setError(authErrorMessage(authFailure, mode));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-screen">
      <section className="auth-card">
        <div className="auth-brand"><span className="brand-mark"><Code2 size={19}/></span><span>devrecall<span className="brand-dot">.</span></span></div>
        <div className="auth-eyebrow"><ShieldCheck size={14}/> PRIVATE PROJECT MEMORY</div>
        <h1>{mode === 'signin' ? 'Welcome back' : 'Create your account'}</h1>
        <p className="auth-description">Sign in to your workspace. DevRecall requires an authenticator code before opening project data.</p>
        <form className="auth-form" onSubmit={submit}>
          <label>Email address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          <label>Password<input type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} minLength={mode === 'signup' ? 12 : undefined} value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          {message && <p className="auth-message" role="status">{message}</p>}
          <button className="auth-submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'signin' ? 'Continue securely' : 'Create account'}</button>
        </form>
        <div className="auth-switch">
          <span>{mode === 'signin' ? 'New to DevRecall?' : 'Already have an account?'}</span>
          <button type="button" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(''); setMessage(''); }}>
            {mode === 'signin' ? 'Create account' : 'Sign in'}
          </button>
        </div>
        <div className="auth-assurance"><ShieldCheck size={14}/><span>Authenticator app verification is required for every account.</span></div>
      </section>
    </main>
  );
}
