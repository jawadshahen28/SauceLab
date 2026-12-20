import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { loginInputSchema } from '@saucelab/shared';
import { useAuth } from '../features/auth/authContext';
import { Field, PasswordField } from '../features/auth/form';
import { safeReturnDestination, authErrorKey, validateForm, type FormErrors } from '../features/auth/formHelpers';
import { Brand } from '../components/Brand';
import { PageLoader } from '../components/PageLoader';
import { LoginFrame } from '../features/auth/LoginFrame';

export function LoginPage() {
  const { t } = useTranslation(); const auth = useAuth(); const navigate = useNavigate(); const [query] = useSearchParams();
  const destination = safeReturnDestination(query.get('returnTo'));
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [errors, setErrors] = useState<FormErrors>({});
  const [error, setError] = useState<unknown>(null); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) { event.preventDefault(); const value = validateForm(loginInputSchema, { email, password }, setErrors); if (!value) return; setBusy(true); setError(null); try { const verified = await auth.login(value); navigate(verified ? destination : `/verify-email?returnTo=${encodeURIComponent(destination)}`, { replace: true }); } catch (failure) { setError(failure); } finally { setBusy(false); } }
  if (auth.status === 'loading') return <PageLoader />;
  if (auth.user) return <Navigate to={destination} replace />;
  return <LoginFrame brand={<Brand />} tagline={t('auth.loginShowcase')}>
    <div className="auth-card">
      <Brand />
      <h1>{t('auth.loginTitle')}</h1>
      <p className="auth-intro">{t('auth.loginIntro')}</p>
      {query.get('notice') === 'password-changed' && <p role="status" className="form-success">{t('auth.passwordChanged')}</p>}
      <form noValidate onSubmit={(event) => void submit(event)} aria-busy={busy}>
        <Field label={t('auth.email')} name="email" type="email" autoComplete="username" required maxLength={254} value={email} error={errors.email} onChange={(event) => setEmail(event.target.value)} />
        <PasswordField label={t('auth.password')} name="password" autoComplete="current-password" required maxLength={128} value={password} error={errors.password} onChange={(event) => setPassword(event.target.value)} />
        {error != null && <p role="alert" className="form-error">{t(authErrorKey(error))}</p>}
        <button className="button button-primary auth-submit" disabled={busy}>{t(busy ? 'auth.signingIn' : 'auth.signIn')}</button>
      </form>
      <p className="auth-switch">{t('auth.noAccount')} <Link to={`/register?returnTo=${encodeURIComponent(destination)}`}>{t('auth.createAccount')}</Link></p>
      <Link className="guest-link" to="/">{t('auth.continueGuest')}</Link>
    </div>
  </LoginFrame>;
}
