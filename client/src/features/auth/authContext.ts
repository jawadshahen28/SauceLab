import { createContext, useContext } from 'react';
import type { AuthUser, PendingVerification, RegisterInput, LoginInput, ProfileInput, PasswordInput } from '@saucelab/shared';
export interface AuthContextValue {
  user: AuthUser | null; status: 'loading' | 'ready' | 'error'; retry: () => void;
  pending: PendingVerification | null;
  signInVersion: number;
  login: (input: LoginInput) => Promise<boolean>; register: (input: RegisterInput) => Promise<boolean>;
  logout: () => Promise<void>; updateProfile: (input: ProfileInput) => Promise<void>; changePassword: (input: PasswordInput) => Promise<void>;
  verify: (code: string) => Promise<void>; resend: () => Promise<void>; refreshPending: () => Promise<void>; cancelPending: () => Promise<void>;
}
export const AuthContext = createContext<AuthContextValue | null>(null);
export function useAuth() { const value = useContext(AuthContext); if (!value) throw new Error('Missing AuthProvider'); return value; }
