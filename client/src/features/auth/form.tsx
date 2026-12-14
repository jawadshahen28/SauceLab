import { useId, useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { RegisterInput } from '@saucelab/shared';
import type { FormErrors } from './formHelpers';
export function Field({ label, error, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: boolean | undefined }) {
  const id = useId(); const { t } = useTranslation();
  return <div className="auth-field"><label htmlFor={id}>{label}</label><input {...props} id={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} />{error && <span id={`${id}-error`} className="field-error">{t('auth.invalidField')}</span>}</div>;
}
export function PasswordField({ label, error, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: boolean | undefined }) {
  const [visible, setVisible] = useState(false); const id = useId(); const { t } = useTranslation();
  return <div className="auth-field"><label htmlFor={id}>{label}</label><div className="password-input"><input {...props} id={id} type={visible ? 'text' : 'password'} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} /><button type="button" aria-label={t(visible ? 'auth.hidePassword' : 'auth.showPassword', { field: label })} aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>{error && <span id={`${id}-error`} className="field-error">{t('auth.invalidPassword')}</span>}</div>;
}
export function RestaurantFields({ value, onChange, errors }: { value: NonNullable<RegisterInput['restaurant']>; onChange: (value: NonNullable<RegisterInput['restaurant']>) => void; errors: FormErrors }) {
  const { t } = useTranslation();
  return <fieldset className="business-fields"><legend>{t('auth.businessDetails')}</legend>{(['businessName', 'businessType', 'country', 'city'] as const).map((field) => <Field key={field} label={t(`auth.${field}`)} name={field} value={value[field] ?? ''} maxLength={field === 'businessName' ? 200 : 120} required={field !== 'city'} error={errors[`restaurant.${field}`] || errors.restaurant} autoComplete={field === 'businessName' ? 'organization' : field === 'country' ? 'country-name' : field === 'city' ? 'address-level2' : 'off'} onChange={(event) => onChange({ ...value, [field]: event.target.value })} />)}</fieldset>;
}
