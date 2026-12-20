import type { ReactNode } from 'react';
import './login-v2.css';

type Props = { children: ReactNode; brand: ReactNode; tagline: string };

/** The approved kit's presentation frame; authentication stays in LoginPage. */
export function LoginFrame({ children, brand, tagline }: Props) {
  return <div className="sl-login-v2">
    <div className="sl-login-v2__ribbon" aria-hidden="true" />
    <div className="sl-login-v2__layout">
      <section className="sl-login-v2__showcase" aria-label={tagline}>
        <div className="sl-login-v2__brand">{brand}</div>
        <p>{tagline}</p>
        <div className="sl-login-v2__gold" aria-hidden="true" />
        <div className="sl-login-v2__bottles" aria-hidden="true">
          <img src="/assets/products-redesign/bottles/hot-chili.webp" width="450" height="575" alt="" fetchPriority="high" />
          <img className="sl-login-v2__center" src="/assets/products-redesign/bottles/thousand-island.webp" width="450" height="610" alt="" fetchPriority="high" />
          <img src="/assets/products-redesign/bottles/sweet-chili.webp" width="450" height="599" alt="" fetchPriority="high" />
        </div>
      </section>
      <section className="sl-login-v2__card">{children}</section>
    </div>
  </div>;
}
