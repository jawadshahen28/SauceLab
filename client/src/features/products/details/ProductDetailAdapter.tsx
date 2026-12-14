import {useTranslation} from 'react-i18next';
import {localized,type Product} from '../catalog';
import {CanonicalProductImage} from '../CanonicalProductImage';
import {productLabPath} from '../labSelection';
import {ProductDetailVisual} from './ProductDetailVisual';
import {useProductDetailData} from './useProductDetailData';

const decorations:Record<Product['category'],string[]>={spicy:['chili_flakes','paprika','fresh_garlic'],ketchup:['paprika','fresh_garlic','dried_oregano'],barbecue:['black_pepper','honey','fresh_garlic'],creamy:['olive_oil','fresh_garlic','dried_oregano'],mustard:['vinegar','black_pepper','dried_oregano'],signature:['lemon_juice','fresh_garlic','dried_oregano']};
export function ProductDetailAdapter({product}:{product:Product}){
 const {t,i18n}=useTranslation(),data=useProductDetailData(product),dir=i18n.dir()==='rtl'?'rtl':'ltr';
 const unknown=(key:'ingredients'|'nutrition'|'price'|'ph'|'color'|'texture')=>t(`catalog.information.${key}Unavailable`);
 const pairing=product.pairings.map(p=>t(`catalog.pairings.${p}`));
 return <ProductDetailVisual dir={dir} name={localized(product.names,i18n.resolvedLanguage)} secondaryName={i18n.resolvedLanguage==='en'?undefined:product.names.en} category={t(`catalog.categories.${product.category}`)} description={localized(product.descriptions,i18n.resolvedLanguage)}
  weight={t('catalog.details.weightValue',{amount:new Intl.NumberFormat(i18n.resolvedLanguage).format(product.netWeightGrams)})}
  bottle={<CanonicalProductImage product={product} loading="eager" fetchPriority="high"/>}
  kitchen="/assets/experiments/kitchen.webp" decoration={decorations[product.category].map(name=>`/assets/product-details/ingredients/${name}.webp`)}
  pairing={pairing} flavor={<><span className="pd-flavor-tag">{t(`catalog.categories.${product.category}`)}</span><div className="pd-sensory-data">{data.sensory??t('catalog.information.sensoryUnavailable')}{product.sensoryProfile&&<small>{product.sensoryProfile.source}</small>}</div></>}
  ingredients={data.ingredients??unknown('ingredients')} nutrition={data.nutrition??unknown('nutrition')} allergens={data.allergens}
  serving={<><p>{pairing.join(' · ')||t('catalog.details.noPairings')}</p><small>{t('catalog.suggestionNotice')}</small></>}
  texture={data.texture??unknown('texture')} color={data.color??unknown('color')} price={data.price??unknown('price')} ph={data.ph??unknown('ph')} usage={localized(product.suggestedUses,i18n.resolvedLanguage)}
  warning={t('catalog.information.allergenNotice')} pairingNote={t('catalog.suggestionNotice')} provenance={t('catalog.information.provenance')} decorationNote={t('catalog.details.decoration')} informationTitle={t('catalog.information.title')} backHref="/products" labHref={productLabPath(product)}
  labels={{back:t('catalog.backToCatalog'),lab:t('catalog.useInLab'),weight:t('catalog.details.weight'),flavor:t('catalog.details.flavor'),pairing:t('catalog.suggestedPairings'),ingredients:t('catalog.information.ingredients'),nutrition:t('catalog.information.nutrition'),allergens:t('catalog.information.allergens'),serving:t('catalog.details.serving'),texture:t('catalog.information.texture'),color:t('catalog.information.color'),price:t('catalog.information.price'),ph:t('catalog.information.ph'),usage:t('catalog.suggestedUses')}}/>;
}
