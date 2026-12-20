import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { registerInputSchema, type RegisterInput } from '@saucelab/shared';
import { UserRound, Utensils } from 'lucide-react';
import { useAuth } from '../features/auth/authContext';
import { Field, PasswordField, RestaurantFields } from '../features/auth/form';
import { safeReturnDestination, emptyRestaurant, authErrorKey, validateForm, type FormErrors } from '../features/auth/formHelpers';
import { Brand } from '../components/Brand';
import { PageLoader } from '../components/PageLoader';
import { LoginFrame } from '../features/auth/LoginFrame';
import '../features/auth/register-v2.css';

export function RegisterPage() {
  const { t, i18n } = useTranslation(); const auth = useAuth(); const navigate = useNavigate(); const [query] = useSearchParams(); const destination = safeReturnDestination(query.get('returnTo'));
  const [accountType, setAccountType] = useState<'personal' | 'restaurant'>('personal'); const [business, setBusiness] = useState(emptyRestaurant);
  const [fields, setFields] = useState({ name: '', email: '', password: '', confirmPassword: '' }); const [errors, setErrors] = useState<FormErrors>({}); const [error, setError] = useState<unknown>(null); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) { event.preventDefault(); const input = { ...fields, accountType, restaurant: accountType === 'restaurant' ? business : null, preferredLanguage: i18n.resolvedLanguage as RegisterInput['preferredLanguage'] }; const value = validateForm(registerInputSchema, input, setErrors); if (!value) return; setBusy(true); setError(null); try { const verified = await auth.register(value); navigate(verified ? destination : `/verify-email?returnTo=${encodeURIComponent(destination)}`, { replace: true }); } catch (failure) { setError(failure); } finally { setBusy(false); } }
  if (auth.status === 'loading') return <PageLoader />;
  if (auth.user) return <Navigate to={destination} replace />;
  if (auth.pending) return <Navigate to={`/verify-email?returnTo=${encodeURIComponent(destination)}`} replace />;
  return <div className="sl-register-v2"><LoginFrame brand={<Brand />} tagline={t('auth.loginShowcase')}><div className="auth-card auth-card-wide"><Brand /><h1>{t('auth.registerTitle')}</h1><p className="auth-intro">{t('auth.registerIntro')}</p><form noValidate onSubmit={(event) => void submit(event)} aria-busy={busy}><fieldset className="account-types"><legend>{t('auth.accountType')}</legend>{(['personal', 'restaurant'] as const).map((type) => <label key={type} className={accountType === type ? 'selected' : ''}><input type="radio" name="accountType" value={type} checked={accountType === type} onChange={() => { setAccountType(type); setErrors({}); }} />{type === 'personal' ? <UserRound size={21} /> : <Utensils size={21} />}<span><strong>{t(`auth.${type}`)}</strong><small>{t(`auth.${type}Description`)}</small></span></label>)}</fieldset><div className="auth-form-grid">{(['name', 'email'] as const).map((field) => <Field key={field} label={t(`auth.${field}`)} name={field} type={field === 'email' ? 'email' : 'text'} autoComplete={field === 'email' ? 'username' : 'name'} required maxLength={field === 'email' ? 254 : 120} value={fields[field]} error={errors[field]} onChange={(event) => setFields({ ...fields, [field]: event.target.value })} />)}{(['password', 'confirmPassword'] as const).map((field) => <PasswordField key={field} label={t(`auth.${field}`)} name={field} autoComplete="new-password" required maxLength={128} value={fields[field]} error={errors[field]} onChange={(event) => setFields({ ...fields, [field]: event.target.value })} />)}</div><p className="form-hint">{t('auth.passwordHint')}</p>{accountType === 'restaurant' && <RestaurantFields value={business} onChange={setBusiness} errors={errors} />}{error != null && <p role="alert" className="form-error">{t(authErrorKey(error))}</p>}<button className="button button-primary auth-submit" disabled={busy}>{t(busy ? 'auth.creatingAccount' : 'auth.createAccount')}</button></form><p className="auth-switch">{t('auth.haveAccount')} <Link to={`/login?returnTo=${encodeURIComponent(destination)}`}>{t('auth.signIn')}</Link></p><Link className="guest-link" to="/">{t('auth.continueGuest')}</Link></div></LoginFrame></div>;
}
