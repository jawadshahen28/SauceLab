import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ArrowUpRight, Compass, Flag, MapPinned, ShieldCheck, Truck } from 'lucide-react';
import '../features/about-progress/about-progress.css';

// Canonical photographs from the existing Products cards.
const bottles = ['hot-chili', 'thousand-island', 'sweet-chili', 'regular-ketchup', 'real-mayonnaise'] as const;

export function AboutProgressPage() {
  const { t, i18n } = useTranslation();
  const cards = [{ key: 'vision', icon: Compass }, { key: 'mission', icon: Flag }, { key: 'quality', icon: ShieldCheck }] as const;
  return <div className="ap-page" dir={i18n.dir()}>
    <div className="ap-container">
      <section className="ap-hero" aria-labelledby="ap-title">
        <div className="ap-hero-copy">
          <span className="ap-kicker">{t('aboutV2.origin')}</span>
          <img className="ap-logo" src="/assets/logos/progress-logo.png" alt={t('progressLogo')} width="160" height="90" />
          <h1 id="ap-title">{t('aboutV2.title')}</h1>
          <p className="ap-subtitle">{t('aboutV2.subtitle')}</p>
          <p className="ap-intro">{t('aboutV2.intro')}</p>
        </div>
        <div className="ap-hero-art" aria-label={t('aboutV2.productVisual')} role="img">
          <span className="ap-year">2005</span>
          <div className="ap-hero-bottles" aria-hidden="true">{bottles.map(slug => <img key={slug} src={`/assets/products-redesign/bottles/${slug}.webp`} alt="" loading="eager" />)}</div>
          <span className="ap-art-caption">{t('aboutV2.productCaption')}</span>
        </div>
      </section>

      <section className="ap-values" aria-label={t('aboutV2.valuesLabel')}>
        {cards.map(({ key, icon: Icon }) => <article className="ap-value" key={key}>
          <div className="ap-value-heading"><Icon aria-hidden="true" size={27} strokeWidth={1.7} /><h2>{t(`aboutV2.${key}`)}</h2></div>
          <p>{t(`aboutV2.${key}Text`)}</p>
        </article>)}
      </section>

      <section className="ap-story" aria-label={t('aboutV2.nextChapter')}>
        <article className="ap-distribution">
          <div className="ap-value-heading"><Truck aria-hidden="true" size={27} strokeWidth={1.7} /><h2>{t('aboutV2.distribution')}</h2></div>
          <p>{t('aboutV2.distributionText')}</p>
          <Link to="/products" className="ap-link">{t('aboutV2.explore')}<ArrowUpRight aria-hidden="true" size={18} /></Link>
        </article>
        <article className="ap-turkey" aria-labelledby="ap-turkey-title">
          <img src="/assets/backgrounds/istanbul.webp" alt="" loading="lazy" />
          <div className="ap-turkey-content">
            <span className="ap-planned">{t('aboutV2.planned')}</span>
            <div className="ap-route-label"><MapPinned aria-hidden="true" size={22} /><span>{t('aboutV2.route')}</span></div>
            <h2 id="ap-turkey-title">{t('aboutV2.turkey')}</h2>
            <p>{t('aboutV2.turkeyText')}</p>
          </div>
        </article>
      </section>

      <section className="ap-proposals" aria-label={t('aboutV2.proposalsLabel')}>
        <article><h2>{t('aboutV2.sauceLab')}</h2><p>{t('aboutV2.sauceLabText')}</p><Link to="/lab" className="ap-link">{t('aboutV2.visitLab')}<ArrowUpRight aria-hidden="true" size={18} /></Link></article>
        <article><h2>{t('aboutV2.mobile')}</h2><p>{t('aboutV2.mobileText')}</p></article>
      </section>
    </div><div className="ap-ribbon" aria-hidden="true" />
  </div>;
}
