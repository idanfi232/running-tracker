import { useState } from 'react';
import { btnGhost, btnPrimary } from '../components/ui';
import { useI18n } from '../i18n';
import { authErrorKey, useAuth } from './AuthProvider';

const input = 'w-full rounded-lg bg-slate-800 px-3 py-3 text-base';

export default function AuthScreen({ onDone, canSkip }: { onDone: () => void; canSkip: boolean }) {
  const { t, lang, setLang } = useI18n();
  const { signIn, signUp, google, resetPassword } = useAuth();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await fn();
      onDone();
    } catch (e) {
      setError(t(authErrorKey(e)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-6">
      <div className="flex justify-end">
        <button className="text-sm font-bold text-amber-300" onClick={() => setLang(lang === 'he' ? 'en' : 'he')}>
          {t('switchLang')}
        </button>
      </div>
      <h1 className="text-3xl font-extrabold">{mode === 'in' ? t('auth.title') : t('auth.signup')}</h1>

      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => (mode === 'in' ? signIn(email.trim(), password) : signUp(email.trim(), password)));
        }}
      >
        <input
          className={input}
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder={t('auth.email')}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          dir="ltr"
          required
        />
        <input
          className={input}
          type="password"
          autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
          placeholder={mode === 'up' ? `${t('auth.password')} (${t('auth.passwordHint')})` : t('auth.password')}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          dir="ltr"
          minLength={mode === 'up' ? 6 : undefined}
          required
        />
        {error && <div className="rounded-lg bg-rose-500/15 p-3 text-sm text-rose-200">{error}</div>}
        {info && <div className="rounded-lg bg-emerald-500/15 p-3 text-sm text-emerald-200">{info}</div>}
        <button className={`${btnPrimary} w-full`} type="submit" disabled={busy}>
          {mode === 'in' ? t('auth.signinBtn') : t('auth.signupBtn')}
        </button>
      </form>

      {mode === 'in' && (
        <button
          className="text-start text-sm text-slate-400 underline"
          disabled={busy}
          onClick={async () => {
            setError(null);
            setInfo(null);
            if (!email.trim()) return setError(t('auth.needEmail'));
            try {
              await resetPassword(email.trim());
              setInfo(t('auth.resetSent'));
            } catch (e) {
              setError(t(authErrorKey(e)));
            }
          }}
        >
          {t('auth.reset')}
        </button>
      )}

      <div className="flex items-center gap-3 text-sm text-slate-500">
        <div className="h-px flex-1 bg-slate-800" />
        {t('auth.or')}
        <div className="h-px flex-1 bg-slate-800" />
      </div>

      <button className={`${btnGhost} w-full`} disabled={busy} onClick={() => void run(google)}>
        {t('auth.google')}
      </button>

      <button className="text-sm text-slate-300 underline" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
        {mode === 'in' ? t('auth.switchToSignup') : t('auth.switchToSignin')}
      </button>

      {canSkip && (
        <div className="mt-2 space-y-1 border-t border-slate-800 pt-4 text-center">
          <button className="font-semibold text-slate-200 underline" onClick={onDone}>
            {t('auth.skip')}
          </button>
          <div className="text-xs text-slate-500">{t('auth.skipNote')}</div>
        </div>
      )}
    </div>
  );
}
