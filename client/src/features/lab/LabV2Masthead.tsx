import { FlaskConical } from 'lucide-react';
import { Trans, useTranslation } from 'react-i18next';
import { useCatalog } from '../products/catalogContext';
import { CanonicalProductImage } from '../products/CanonicalProductImage';

// Masthead adapted from the supplied LabV2Shell. The existing working Lab DOM
// remains the shell's functional content; no stage/controller is re-created.
export function LabV2Masthead() {
  const { t } = useTranslation();
  const { products } = useCatalog();
  const bottles = ['hot-chili', 'thousand-island', 'sweet-chili'].flatMap(id => products.filter(p => p.id === id));
  return <header className="sl-lab-v2__masthead">
    <div className="sl-lab-v2__hero-products" aria-hidden="true">
      <img className="sl-lab-v2__hero-chilies" src="/assets/lab-v2/decor/red-chilies.webp" alt="" />
      {bottles.map((product, index) => <CanonicalProductImage key={product.id} product={product} decorative loading="eager" className={`sl-lab-v2__hero-bottle sl-lab-v2__hero-bottle--${index}`} />)}
      <img className="sl-lab-v2__hero-garnish" src="/assets/lab-v2/decor/hero-garnish.webp" alt="" />
    </div>
    <div className="sl-lab-v2__title"><h1 id="lab-title"><FlaskConical aria-hidden="true" /><Trans i18nKey="lab.title" components={{ em: <em /> }} /></h1><p>{t('lab.intro')}</p><div className="sl-lab-v2__gold-curve" aria-hidden="true" /></div>
  </header>;
}
