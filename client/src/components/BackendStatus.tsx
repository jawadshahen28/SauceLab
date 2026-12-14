import { CircleCheck, CircleOff, LoaderCircle, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useBackendStatus } from '../hooks/useBackendStatus';

export function BackendStatus() {
  const { t } = useTranslation();
  const { status, retry } = useBackendStatus();
  const Icon = status === 'connected' ? CircleCheck : status === 'checking' ? LoaderCircle : CircleOff;

  return (
    <section aria-label={t('statusLabel')} className="mt-10 rounded-2xl border border-white/10 bg-black/15 p-5 text-start sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-stone-400">{t('statusLabel')}</p>
          <p role="status" aria-live="polite" className="flex items-center gap-2 text-sm text-stone-100">
            <Icon aria-hidden="true" size={17} className={status === 'checking' ? 'animate-spin text-amber-200 motion-reduce:animate-none' : status === 'connected' ? 'text-emerald-400' : 'text-amber-200'} />
            {t(`status.${status}`)}
          </p>
        </div>
        <button type="button" onClick={retry} disabled={status === 'checking'} className="flex items-center gap-2 rounded-lg border border-white/15 px-4 py-2 text-xs font-medium text-stone-200 transition-colors hover:bg-white/10 disabled:cursor-wait disabled:opacity-50">
          <RefreshCw size={13} aria-hidden="true" />
          {t('retry')}
        </button>
      </div>
      {status === 'unavailable' && <p className="mt-4 max-w-lg text-sm leading-relaxed text-stone-400">{t('status.hint')}</p>}
    </section>
  );
}
