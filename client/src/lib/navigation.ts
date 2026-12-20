import { Beaker, Bookmark, FlaskConical, House, Package, MapPin, Info } from 'lucide-react';

export const mainNavigation = [
  { to: '/', key: 'home', icon: House },
  { to: '/products', key: 'products', icon: Package },
  { to: '/where-to-buy', key: 'whereToBuy', icon: MapPin },
  { to: '/lab', key: 'lab', icon: FlaskConical },
  { to: '/experiments', key: 'experiments', icon: Beaker },
  { to: '/my-lab', key: 'myLab', icon: Bookmark },
  { to: '/about-progress', key: 'about', icon: Info }
] as const;

export type PageKey = (typeof mainNavigation)[number]['key'] | 'about' | 'login' | 'register' | 'profile' | 'verifyEmail';
