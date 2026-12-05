'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Code2, ShieldCheck } from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import '../../login/auth.css';

type SetupData = { id: string; qrCode: string; secret: string };

export default function TotpSetupPage() {
  const [setup, setSetup] = useState<SetupData | null>(null);
  const [hasPendingFactor, setHasPendingFactor] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const enrollmentStarted = useRef(false);

  async function beginEnrollment(restart = false) {
    setBusy(true);
    setError('');
    try {
      const supabase = createClient();
      const { data: listed, error: listError } = await supabase.auth.mfa.listFactors();
      if (listError) throw listError;
      const verified = listed.totp.some((factor) => factor.status === 'verified');
      if (verified) {
        window.location.assign('/mfa/verify');
        return;
      }
      if (restart) {
        for (const factor of listed.all.filter((item) => item.factor_type === 'totp' && item.status === 'unverified')) {
          const { error: removeError } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
          if (removeError) throw removeError;
        }
      } else if (listed.all.some((factor) => factor.factor_type === 'totp' && factor.status === 'unverified')) {
        setHasPendingFactor(true);
        return;
      }

      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'DevRecall authenticator',
      });
      if (enrollError) throw enrollError;
      setSetup({ id: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret });
      setHasPendingFactor(false);
    } catch {
      setError('We could not start authenticator setup. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (enrollmentStarted.current) return;
    enrollmentStarted.current = true;
    void beginEnrollment();
  }, []);

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!setup || !/^\d{6,8}$/.test(code)) return;
    setBusy(true);
    setError('');
    try {
      const supabase = createClient();
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: setup.id });
      if (challengeError) throw challengeError;
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: setup.id,
        challengeId: challenge.id,
        code,
      });
      if (verifyError) throw verifyError;
      window.location.assign('/');
    } catch {
      setError('That code could not be verified. Check the authenticator app and try the current code.');
      setCode('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-screen">
      <section className="auth-card mfa-card">
        <div className="auth-brand"><span className="brand-mark"><Code2 size={19}/></span><span>devrecall<span className="brand-dot">.</span></span></div>
        <div className="auth-eyebrow"><ShieldCheck size={14}/> REQUIRED ACCOUNT SECURITY</div>
        <h1>Set up your authenticator</h1>
        <p className="auth-description">Use an authenticator app such as Google Authenticator, Microsoft Authenticator, 1Password, or Authy. DevRecall requires this second step before opening project data.</p>
        {setup ? (
          <>
            <div className="totp-qr"><img src={setup.qrCode} alt="Authenticator setup QR code"/></div>
            <p className="totp-caption">Scan this QR code in your authenticator app. If scanning is unavailable, enter this setup key manually:</p>
            <code className="totp-secret">{setup.secret}</code>
            <form className="auth-form" onSubmit={verify}>
              <label>6-digit authenticator code<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,8}" maxLength={8} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))} required /></label>
              {error && <p className="auth-error" role="alert">{error}</p>}
              <button className="auth-submit" disabled={busy || code.length < 6}>{busy ? 'Verifying…' : 'Verify and secure account'}</button>
            </form>
          </>
        ) : hasPendingFactor ? (
          <div className="mfa-state">
            <p className="auth-message">There is an unfinished authenticator setup for this account. Restarting removes only that unverified setup and creates a new QR code.</p>
            <button className="auth-submit" disabled={busy} onClick={() => void beginEnrollment(true)}>{busy ? 'Preparing…' : 'Restart authenticator setup'}</button>
          </div>
        ) : (
          <div className="mfa-state">
            {error && <p className="auth-error" role="alert">{error}</p>}
            {!error && <p className="auth-message">Preparing a private QR code for this account…</p>}
            {error && <button className="auth-submit" disabled={busy} onClick={() => void beginEnrollment()}>{busy ? 'Please wait…' : 'Try again'}</button>}
          </div>
        )}
        <div className="auth-assurance"><ShieldCheck size={14}/><span>Keep the setup key private. Anyone with it can generate your codes.</span></div>
      </section>
    </main>
  );
}
