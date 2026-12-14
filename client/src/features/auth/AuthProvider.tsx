import { startTransition, useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import type { AuthSession, PendingVerification, LoginResult, RegisterInput, LoginInput, ProfileInput, PasswordInput } from '@saucelab/shared';
import { AuthContext } from './authContext';
import * as api from '../../services/auth';
import { ApiError } from '../../services/api';
import i18n from '../../lib/i18n';

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [pending, setPending] = useState<PendingVerification | null>(null);
  const [signInVersion, setSignInVersion] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api.restoreSession(controller.signal).then((value) => {
      if (!controller.signal.aborted) { if ('user' in value) { setSession(value); setPending(null); } else { setPending(value); setSession(null); } setStatus('ready'); }
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      if (error instanceof ApiError && (error.status === 401 || error.serverCode === 'EMAIL_ALREADY_VERIFIED')) { setSession(null); setPending(null); setStatus('ready'); }
      else setStatus('error');
    });
    return () => controller.abort();
  }, [attempt]);
  async function authenticate(request: Promise<LoginResult>) { const value = await request; setStatus('ready'); if ('user' in value) { setSignInVersion((version)=>version+1); setSession(value); setPending(null); await i18n.changeLanguage(value.user.preferredLanguage); return true; } setSession(null); setPending(value); return false; }
  async function refreshPending() { try { setPending(await api.getPendingVerification()); } catch (error) { if (error instanceof ApiError && [401,409].includes(error.status ?? 0)) setPending(null); throw error; } }
  async function protectedAction<T>(action: (csrf: string) => Promise<T>) {
    if (!session) throw new ApiError('HTTP_ERROR', 401, 'UNAUTHENTICATED');
    try { return await action(session.csrfToken); } catch (error) {
      if (error instanceof ApiError && error.serverCode === 'UNAUTHENTICATED') { setSession(null); setStatus('ready'); }
      throw error;
    }
  }
  return <AuthContext.Provider value={{ user: session?.user ?? null, pending, status, signInVersion,
    retry() { setStatus('loading'); setAttempt((value) => value + 1); },
    login(input: LoginInput) { return authenticate(api.loginAccount(input)); },
    register(input: RegisterInput) { return authenticate(api.registerAccount(input)); },
    async logout() { await protectedAction(api.logoutAccount); startTransition(() => { setSession(null); setStatus('ready'); navigate('/', { replace: true }); }); },
    async updateProfile(input: ProfileInput) { await authenticate(protectedAction((csrf) => api.saveProfile(input, csrf))); },
    async verify(code: string) { if (!pending) throw new ApiError('HTTP_ERROR', 401, 'PENDING_SESSION_INVALID'); await authenticate(api.verifyEmail(code, pending.csrfToken)); },
    async resend() { if (!pending) throw new ApiError('HTTP_ERROR', 401, 'PENDING_SESSION_INVALID'); try { setPending(await api.resendVerification(pending.csrfToken)); } catch (error) { await refreshPending().catch(() => undefined); throw error; } },
    refreshPending,
    async cancelPending() { if (pending) { try { await api.cancelVerification(pending.csrfToken); } catch (error) { if (!(error instanceof ApiError && [401,409].includes(error.status ?? 0))) throw error; } } setPending(null); },
    async changePassword(input: PasswordInput) { await protectedAction((csrf) => api.savePassword(input, csrf)); startTransition(() => { setSession(null); setStatus('ready'); navigate('/login?notice=password-changed', { replace: true }); }); }
  }}>{children}</AuthContext.Provider>;
}
