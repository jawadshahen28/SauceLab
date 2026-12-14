import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
export function VerifiedEmailBadge() { const { t } = useTranslation(); return <span className="verified-email-badge"><ShieldCheck size={14} aria-hidden="true" />{t('verification.verified')}</span>; }
