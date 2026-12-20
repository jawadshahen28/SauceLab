import { useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft, ArrowRight, ChefHat, ChevronLeft, ChevronRight, Flame, FlaskConical,
  UtensilsCrossed, type LucideIcon,
} from 'lucide-react';
import { localized, productDetailsPath, type Product } from '../catalog';
import { CanonicalProductImage } from '../CanonicalProductImage';
import { productLabPath } from '../labSelection';
import './product-detail.css';

type Tab = { label: string; icon: LucideIcon; body: ReactNode };
type DetailProps = {
  product: Product;
  name: string;
  category: string;
  description: string;
  dir: 'ltr' | 'rtl';
  related: Product[];
  tabs: Tab[];
  additional: ReactNode;
};

function InformationTabs({ tabs, dir }: Pick<DetailProps, 'tabs' | 'dir'>) {
  const { t } = useTranslation();
  const [current, setTab] = useState(0);
  const uid = useId();
  const delta = dir === 'rtl' ? -1 : 1;
  return <>
    <div className="pdv-tabs" role="tablist" aria-label={t('catalog.information.title')}>
      {tabs.map(({ label, icon: Icon }, i) =>
        <button type="button" key={i} role="tab" id={uid + 't' + i} aria-controls={uid + 'p' + i}
          aria-selected={current === i} tabIndex={current === i ? 0 : -1} onClick={() => setTab(i)}
          onKeyDown={event => {
            const targets: Record<string, number> = {
              ArrowLeft: i - delta, ArrowRight: i + delta, Home: 0, End: tabs.length - 1,
            };
            const target = targets[event.key];
            if (target === undefined) return;
            event.preventDefault();
            const next = (target + tabs.length) % tabs.length;
            setTab(next);
            document.getElementById(uid + 't' + next)?.focus();
          }}>
          <Icon size={17} aria-hidden="true" />{label}
        </button>)}
    </div>
    {tabs.map(({ body }, i) =>
      <div key={i} role="tabpanel" hidden={current !== i} aria-labelledby={uid + 't' + i} id={uid + 'p' + i} tabIndex={0}>
        <div className={i === 0 ? 'pdv-panel pdv-about' : 'pdv-panel'}>{body}</div>
      </div>)}
  </>;
}

function RelatedProducts({ related }: Pick<DetailProps, 'related'>) {
  const { t, i18n } = useTranslation();
  const [first, setFirst] = useState(0);
  if (!related.length) return null;
  const shift = (step: number) => setFirst((first + step + related.length) % related.length);
  const cards = [...related.slice(first), ...related.slice(0, first)].slice(0, 4);
  return <section className="pdv-related">
    <header>
      <h2><Flame size={19} aria-hidden="true" />{t('catalog.details.related')}</h2>
      <Link to="/products">{t('products.exploreAll')}<ArrowRight className="directional-icon" size={15} aria-hidden="true" /></Link>
    </header>
    <div className="pdv-carousel">
      {related.length > 2 && <button type="button" onClick={() => shift(-1)} aria-label={t('catalog.details.previousProducts')}><ChevronLeft className="directional-icon" /></button>}
      <div className="pdv-row" aria-live="polite">
        {cards.map(other => <Link key={other.id} to={productDetailsPath(other)}>
          <CanonicalProductImage product={other} decorative />
          {localized(other.names, i18n.resolvedLanguage)}
        </Link>)}
      </div>
      {related.length > 2 && <button type="button" onClick={() => shift(1)} aria-label={t('catalog.details.nextProducts')}><ChevronRight className="directional-icon" /></button>}
    </div>
  </section>;
}

export function ProductDetailVisual(p: DetailProps) {
  const { t, i18n } = useTranslation();
  const { product, dir } = p;
  return <article className="pdv" dir={dir} aria-labelledby="product-detail-title">
    <div className="pdv-wrap">
      <div className="pdv-hero" dir="ltr">
        <div className="pdv-copy" dir={dir}>
          <span className="pdv-kicker"><ChefHat size={15} aria-hidden="true" />{t('progress')}</span>
          <h1 id="product-detail-title">{p.name}</h1>
          <div className="pdv-subtitle">{p.category}
            {i18n.resolvedLanguage !== 'en' && <> · <bdi lang="en">{product.names.en}</bdi></>}
          </div>
          <p className="pd-description">{p.description}</p>
          {!!product.pairings.length && <div className="pd-pairing">
            <strong><ChefHat size={19} aria-hidden="true" />{t('catalog.suggestedPairings')}</strong>
            {product.pairings.map(pair =>
              <span key={pair}><UtensilsCrossed size={21} aria-hidden="true" />{t(`catalog.pairings.${pair}`)}</span>)}
          </div>}
          <div className="pdv-actions">
            <Link className="pd-back" to="/products"><ArrowLeft className="directional-icon" size={17} aria-hidden="true" />{t('catalog.backToCatalog')}</Link>
            <Link className="pd-primary" to={productLabPath(product)}><FlaskConical size={19} aria-hidden="true" />{t('catalog.useInLab')}</Link>
          </div>
        </div>
        <div className="pdv-scene">
          <div className="pd-bottle" data-product={product.id}>
            <span className="pdv-stone" aria-hidden="true" />
            <CanonicalProductImage product={product} loading="eager" fetchPriority="high" />
          </div>
        </div>
      </div>
      <section className="product-information" aria-label={t('catalog.information.title')}>
        <InformationTabs tabs={p.tabs} dir={dir} />
        <RelatedProducts related={p.related} />
        {p.additional}
      </section>
    </div>
  </article>;
}
