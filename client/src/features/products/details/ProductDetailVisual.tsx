import type {ReactNode} from 'react';
import {Link} from 'react-router';
import {ArrowLeft,FlaskConical,ChefHat,Leaf,TriangleAlert,ChartNoAxesColumnIncreasing,UtensilsCrossed,Palette,Layers,Tag,Lightbulb,Weight,Feather} from 'lucide-react';
import './product-detail.css';

export type DetailProps={
 dir:'ltr'|'rtl';name:string;secondaryName?:string|undefined;category:string;description:string;weight:string;bottle:ReactNode;kitchen:string;decoration:string[];
 pairing:string[];flavor:ReactNode;ingredients:ReactNode;allergens:ReactNode;nutrition:ReactNode;serving:ReactNode;texture:ReactNode;color:ReactNode;price:ReactNode;ph:ReactNode;usage:ReactNode;
 warning:string;pairingNote:string;provenance:string;decorationNote:string;informationTitle:string;backHref:string;labHref:string;
 labels:Record<'back'|'lab'|'weight'|'flavor'|'pairing'|'ingredients'|'nutrition'|'allergens'|'serving'|'texture'|'color'|'price'|'ph'|'usage',string>;
};
/** Adapted from the supplied product-detail-kit; data is provided by the catalog adapter. */
export function ProductDetailVisual(p:DetailProps){
 const l=p.labels;
 const panel=(area:string,title:string,icon:ReactNode,content:ReactNode,extra='')=><section className={`pd-panel pd-${area} ${extra}`} aria-labelledby={`pd-${area}-title`}><h2 id={`pd-${area}-title`}><span aria-hidden="true">{icon}</span>{title}</h2><div className="pd-panel-body" tabIndex={area==='ingredients'?0:undefined}>{content}</div></section>;
 const pairs=<div className="pd-pills">{p.pairing.map(x=><span key={x}><UtensilsCrossed size={15} aria-hidden="true"/>{x}</span>)}</div>;
 return <article className="pd-page" dir={p.dir} aria-labelledby="product-detail-title" style={{backgroundImage:`linear-gradient(${p.dir==='rtl'?'90':'270'}deg,#07130ee8,#07130e55 76%),linear-gradient(180deg,rgba(6,15,9,.36),#09130eea 88%),url("${p.kitchen}")`}}>
  <div className="pd-shell">
   <Link className="pd-back" to={p.backHref}><ArrowLeft size={16} aria-hidden="true"/>{l.back}</Link>
   <div className="pd-hero">
    <figure className="pd-stage"><div className="pd-platform" aria-hidden="true"/><div className="pd-decoration" aria-hidden="true">{p.decoration.map((src,i)=><img key={src} src={src} className={`pd-decoration-${i}`} alt=""/>)}</div><div className="pd-bottle">{p.bottle}</div><figcaption>{p.decorationNote}</figcaption></figure>
    <div className="pd-summary"><div className="pd-eyebrow"><b>PROGRESS</b><span>{p.category}</span></div><h1 id="product-detail-title">{p.name}</h1>{p.secondaryName&&<div className="pd-subtitle" lang="en" dir="ltr">{p.secondaryName}</div>}<p className="pd-description">{p.description}</p>
     <div className="pd-facts"><div><small><Weight size={17} aria-hidden="true"/>{l.weight}</small><strong>{p.weight}</strong></div><div className="pd-flavor"><small><Feather size={17} aria-hidden="true"/>{l.flavor}</small>{p.flavor}</div></div>
     {p.pairing.length>0&&<div className="pd-pair-line"><b><UtensilsCrossed size={18} aria-hidden="true"/>{l.pairing}</b>{pairs}</div>}<p className="pd-note pd-pairing-note">{p.pairingNote}</p>
     <div className="pd-actions"><Link className="pd-primary" to={p.labHref}><FlaskConical size={20} aria-hidden="true"/>{l.lab}</Link><Link className="pd-secondary" to={p.backHref}><ArrowLeft size={18} aria-hidden="true"/>{l.back}</Link></div>
    </div>
   </div>
   <section className="product-information pd-information" aria-label={p.informationTitle}><div className="pd-grid information-grid">
    {panel('ingredients',l.ingredients,<Leaf/>,p.ingredients)}
    {panel('nutrition',l.nutrition,<ChartNoAxesColumnIncreasing/>,p.nutrition,'pd-green')}
    {panel('allergens',l.allergens,<TriangleAlert/>,p.allergens)}
    {panel('serving',l.serving,<ChefHat/>,p.serving)}
    {panel('color',l.color,<Palette/>,p.color)}
    {panel('texture',l.texture,<Layers/>,p.texture)}
    {panel('pairing',l.pairing,<UtensilsCrossed/>,pairs,'pd-green')}
    {panel('usage',l.usage,<Lightbulb/>,p.usage,'pd-gold')}
    {panel('ph',l.ph,<FlaskConical/>,p.ph)}
    {panel('price',l.price,<Tag/>,p.price)}
   </div><p className="pd-provenance">{p.provenance}</p></section>
   <aside className="pd-warning"><TriangleAlert size={18} aria-hidden="true"/><p>{p.warning}</p></aside>
  </div>
 </article>;
}
