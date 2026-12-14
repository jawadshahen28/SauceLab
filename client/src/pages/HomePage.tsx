import { ArrowRight, Beaker, Bookmark, BrainCircuit, ChefHat, CircleCheck, FlaskConical, Leaf, PlayCircle, Scale, SlidersHorizontal, Sparkles, UtensilsCrossed } from 'lucide-react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Reveal } from '../components/Reveal';
import { HomeHeroComposition } from '../features/home/HomeHeroComposition';
import '../features/home/home-polish.css';

const features = [
  { key: 'lab', to: '/lab', icon: FlaskConical },
  { key: 'ai', to: '/lab?assistant=chat', icon: BrainCircuit },
  { key: 'experiments', to: '/experiments', icon: Beaker }
] as const;
const steps = [
  { key: 'choose', icon: UtensilsCrossed },
  { key: 'mix', icon: SlidersHorizontal },
  { key: 'insights', icon: Sparkles },
  { key: 'refine', icon: Bookmark }
] as const;
const audiences = [
  { key: 'restaurants', icon: ChefHat },
  { key: 'foodLovers', icon: Leaf }
] as const;

function StepVisual({ step }: { step: typeof steps[number]['key'] }) {
  return <div className={`step-visual step-visual-${step}`} aria-hidden="true">
    {step === 'choose' && <img src="/assets/home/home-hero-bottles.webp" alt="" loading="lazy" />}
    {step === 'mix' && <svg viewBox="0 0 180 140" fill="none"><path d="M30 109C54 79 113 124 146 96M37 122C75 102 106 137 144 114" stroke="#b6582c" strokeWidth="8" strokeLinecap="round" opacity=".65" /><g transform="rotate(35 95 65)" stroke="#edc781" strokeWidth="2"><rect x="87" y="8" width="14" height="51" rx="7" fill="#443120" /><path d="M87 55C48 105 67 133 94 127C121 133 140 105 101 55M91 55C69 105 78 128 94 127C110 128 119 105 97 55M94 57V126" /></g></svg>}
    {step === 'insights' && <BrainCircuit strokeWidth={1.15} />}
    {step === 'refine' && <img src="/assets/my-lab/generic-sauce.webp" alt="" loading="lazy" />}
  </div>;
}

export function HomePage() {
  const { t, i18n } = useTranslation();
  const format = new Intl.NumberFormat(i18n.resolvedLanguage);
  return (
    <div className="home-page">
      <div className="home-first-screen">
      <section className="hero-section" aria-labelledby="hero-title">
        <div className="hero-background" aria-hidden="true" />
        <div className="site-container hero-grid">
          <Reveal className="hero-copy">
            <span className="hero-sparkle" aria-hidden="true"><Sparkles size={27} strokeWidth={1.3} /></span>
            <h1 id="hero-title"><span>{t('landing.hero.headline')}</span>{' '}<em>{t('landing.hero.innovate')}</em></h1>
            <p className="hero-description">{t('landing.hero.description')}</p>
            <div className="hero-actions">
              <Link to="/products" className="button button-primary"><FlaskConical size={20} aria-hidden="true" />{t('landing.hero.start')}<ArrowRight className="directional-icon" size={19} aria-hidden="true" /></Link>
              <Link to="/lab" className="button button-secondary"><PlayCircle size={19} aria-hidden="true" />{t('landing.hero.explore')}</Link>
            </div>
            <div className="hero-values">
              <span><ChefHat aria-hidden="true" size={27} />{t('landing.hero.value1')}</span>
              <span><Scale aria-hidden="true" size={27} />{t('landing.hero.value2')}</span>
              <span><Sparkles aria-hidden="true" size={27} />{t('landing.hero.value3')}</span>
            </div>
          </Reveal>
          <Reveal className="hero-visual"><HomeHeroComposition /></Reveal>
        </div>
      </section>

      <section className="site-container feature-section" aria-label={t('landing.features.label')}>
        <div className="feature-grid">
          {features.map(({ key, to, icon: Icon }) => (
            <Reveal key={key}>
              <Link to={to} className={`feature-card feature-${key}`}>
                <span className="feature-icon"><Icon size={50} strokeWidth={1.35} aria-hidden="true" /></span>
                <div className="feature-content"><h2>{t(`landing.features.${key}.title`)}</h2><p>{t(`landing.features.${key}.description`)}</p></div>
                <span className="feature-arrow" aria-hidden="true"><ArrowRight size={18} /></span>
                <span className="planned-label">{t('planned')}</span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="site-container home-promo-section" aria-label={t('landing.features.label')}>
        <Reveal className="home-promo-grid">
          <article className="home-product-promo">
            <img className="home-promo-bottles" src="/assets/home/home-promo-bottles.webp" width="1536" height="1024" alt="" aria-hidden="true" loading="lazy" decoding="async" />
            <div className="home-product-promo-copy">
              <p className="eyebrow">{t('landing.homePromo.eyebrow')}</p>
              <h2>{t('landing.homePromo.title')}</h2>
              <p>{t('landing.homePromo.description')}</p>
              <Link to="/products" className="button button-promo"><span>{t('landing.homePromo.cta')}</span><ArrowRight className="directional-icon" size={17} aria-hidden="true" /></Link>
            </div>
          </article>
          <article className="home-turkey-promo">
            <img src="/assets/home/istanbul-sunset.webp" width="1365" height="768" alt={t('landing.market.imageAlt')} loading="lazy" decoding="async" />
            <div className="home-turkey-overlay" aria-hidden="true" />
            <div className="home-turkey-copy">
              <p className="eyebrow"><span className="turkey-emblem" aria-hidden="true">☾</span>{t('landing.market.eyebrow')}</p>
              <h2>{t('landing.market.title')}</h2>
              <p>{t('landing.market.description')}</p>
              <Link to="/where-to-buy" className="button button-promo"><span>{t('stores.homeCta')}</span><ArrowRight className="directional-icon" size={17} aria-hidden="true" /></Link>
            </div>
          </article>
        </Reveal>
      </section>
      </div>


      <div className="home-lower">
      <section className="process-section section-space" aria-labelledby="process-title">
        <div className="site-container">
          <Reveal className="center-heading"><p className="eyebrow">{t('landing.process.eyebrow')}</p><h2 id="process-title">{t('landing.process.title')}</h2><p>{t('landing.process.description')}</p></Reveal>
          <div className="steps-grid">
            {steps.map(({ key, icon: Icon }, index) => <Reveal className="process-step" key={key}><span className="step-number">{format.format(index + 1).padStart(i18n.resolvedLanguage === 'ar' ? 1 : 2, '0')}</span><StepVisual step={key} /><Icon size={28} strokeWidth={1.4} aria-hidden="true" /><h3>{t(`landing.process.${key}.title`)}</h3><p>{t(`landing.process.${key}.description`)}</p></Reveal>)}
          </div>
        </div>
      </section>

      <section className="site-container section-space audience-section" aria-labelledby="audience-title">
        <Reveal className="section-heading"><div><p className="eyebrow">{t('landing.audience.eyebrow')}</p><h2 id="audience-title">{t('landing.audience.title')}</h2></div></Reveal>
        <div className="audience-grid">
          {audiences.map(({ key, icon: Icon }) => <Reveal key={key}><article className={`audience-card audience-${key}`}><img className="audience-photo" src={key === 'restaurants' ? '/assets/backgrounds/kitchen.webp' : '/assets/my-lab/generic-sauce.webp'} alt="" aria-hidden="true" loading="lazy" /><div className="audience-card-content"><Icon size={32} strokeWidth={1.4} className="text-gold" aria-hidden="true" /><h3>{t(`landing.audience.${key}.title`)}</h3><p>{t(`landing.audience.${key}.description`)}</p><ul>{(['one', 'two', 'three', 'four'] as const).map((item) => <li key={item}><CircleCheck size={16} aria-hidden="true" />{t(`landing.audience.${key}.${item}`)}</li>)}</ul><Link to="/lab" className="button button-primary">{t('landing.audience.explore')}<ArrowRight className="directional-icon" size={17} aria-hidden="true" /></Link></div></article></Reveal>)}
        </div>
        <p className="guest-note">{t('landing.audience.guest')}</p>
      </section>

      <section className="site-container final-cta section-space" aria-labelledby="cta-title">
        <Reveal><span className="cta-icon"><FlaskConical size={30} strokeWidth={1.4} aria-hidden="true" /></span><p className="eyebrow">{t('landing.cta.eyebrow')}</p><h2 id="cta-title">{t('landing.cta.title')}</h2><p>{t('landing.cta.description')}</p><Link to="/lab" className="button button-primary">{t('landing.cta.button')}<ArrowRight className="directional-icon" size={18} aria-hidden="true" /></Link></Reveal>
      </section>
      </div>
    </div>
  );
}
