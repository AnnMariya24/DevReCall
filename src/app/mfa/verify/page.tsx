'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Code2, ShieldCheck } from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import '../../login/auth.css';

type TotpFactor = { id: string; friendly_name?: string | null };

export default function TotpVerifyPage() {
  const [factors, setFactors] = useState<TotpFactor[]>([]);
  const [factorId, setFactorId] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    void (async () => {
      const supabase = createClient();
      const { data, error: listError } = await supabase.auth.mfa.listFactors();
      if (!active) return;
      if (listError) {
        setError('Could not load your authenticator. Refresh the page and try again.');
        return;
      }
      const verified = data.totp.filter((factor) => factor.status === 'verified');
      if (!verified.length) {
        window.location.replace('/mfa/setup');
        return;
      }
      setFactors(verified);
      setFactorId(verified[0].id);
    })();
    return () => { active = false; };
  }, []);

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!factorId || !/^\d{6,8}$/.test(code)) return;
    setBusy(true);
    setError('');
    try {
      const supabase = createClient();
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId });
      if (challengeError) throw challengeError;
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challenge.id,
        code,
      });
      if (verifyError) throw verifyError;
      window.location.assign('/');
    } catch {
      setError('That code was not accepted. Check the authenticator app and try its current code.');
      setCode('');
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    await createClient().auth.signOut();
    window.location.assign('/login');
  }

  return (
    <main className="auth-screen">
      <section className="auth-card">
        <div className="auth-brand"><span className="brand-mark"><Code2 size={19}/></span><span>devrecall<span className="brand-dot">.</span></span></div>
        <div className="auth-eyebrow"><ShieldCheck size={14}/> TWO-STEP VERIFICATION</div>
        <h1>Check your authenticator</h1>
        <p className="auth-description">Enter the current one-time code from your authenticator app to continue to your projects.</p>
        <form className="auth-form" onSubmit={verify}>
          {factors.length > 1 && (
            <label>Authenticator device
              <select value={factorId} onChange={(event) => setFactorId(event.target.value)}>
                {factors.map((factor) => <option key={factor.id} value={factor.id}>{factor.friendly_name || 'Authenticator app'}</option>)}
              </select>
            </label>
          )}
          <label>6-digit code<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,8}" maxLength={8} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))} required /></label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" disabled={busy || code.length < 6 || !factorId}>{busy ? 'Verifying…' : 'Verify and continue'}</button>
        </form>
        <div className="auth-switch"><span>Lost access to your authenticator?</span><button type="button" disabled={busy} onClick={() => void signOut()}>Sign out</button></div>
        <div className="auth-assurance"><ShieldCheck size={14}/><span>Codes refresh about every 30 seconds.</span></div>
      </section>
    </main>
  );
}
