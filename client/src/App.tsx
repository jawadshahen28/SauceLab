import { MotionConfig } from 'motion/react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { AppLayout } from './layouts/AppLayout';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { AuthProvider } from './features/auth/AuthProvider';
import { ProtectedRoute } from './features/auth/ProtectedRoute';

const ExperimentsPage=lazy(()=>import('./pages/ExperimentsPage').then(p=>({default:p.ExperimentsPage})));
const WhereToBuyPage=lazy(()=>import('./pages/WhereToBuyPage').then(p=>({default:p.WhereToBuyPage})));
const AdminStoresPage=lazy(()=>import('./pages/AdminStoresPage').then(p=>({default:p.AdminStoresPage})));
const AdminExperimentsPage=lazy(()=>import('./pages/AdminExperimentsPage').then(p=>({default:p.AdminExperimentsPage})));
const MyLabPage = lazy(() => import('./pages/MyLabPage').then(page => ({default:page.MyLabPage})));
const ProductsPage = lazy(() => import('./pages/ProductsPage').then((page) => ({ default: page.ProductsPage })));
const ProductDetailsPage = lazy(() => import('./pages/ProductDetailsPage').then((page) => ({ default: page.ProductDetailsPage })));
const AboutProgressPage = lazy(() => import('./pages/AboutProgressPage').then((page) => ({ default: page.AboutProgressPage })));
const InteractiveLabPage = lazy(() => import('./pages/InteractiveLabPage').then((page) => ({ default: page.InteractiveLabPage })));
const LoginPage = lazy(() => import('./pages/LoginPage').then((page) => ({ default: page.LoginPage })));
const RegisterPage = lazy(() => import('./pages/RegisterPage').then((page) => ({ default: page.RegisterPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((page) => ({ default: page.ProfilePage })));
const VerifyEmailPage = lazy(() => import('./pages/VerifyEmailPage').then((page) => ({ default: page.VerifyEmailPage })));

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AuthProvider>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<HomePage />} />
            <Route path="products" element={<ProductsPage />} />
            <Route path="products/:productId" element={<ProductDetailsPage />} />
            <Route path="my-lab" element={<MyLabPage />} />
            <Route path="lab" element={<InteractiveLabPage />} />
            <Route path="recipes" element={<Navigate to="/lab?assistant=chat" replace />} />
            <Route path="experiments" element={<ExperimentsPage />} />
            <Route path="where-to-buy" element={<WhereToBuyPage />} />
            <Route path="about-progress" element={<AboutProgressPage />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
            <Route path="verify-email" element={<VerifyEmailPage />} />
            <Route element={<ProtectedRoute />}>
              <Route path="admin/experiments" element={<AdminExperimentsPage />} />
              <Route path="admin/stores" element={<AdminStoresPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="settings" element={<ProfilePage />} />
              
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
        </AuthProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}
import { lazy } from 'react';
