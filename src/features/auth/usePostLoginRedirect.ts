import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { authService } from '@/services/authService';
import { authDebug } from '@/services/authDebug';
import { roleHome } from '@/config/routes';

export type RedirectResult = { ok: true } | { ok: false; reason: 'unresolved' | 'blocked' };

/**
 * The ONLY post-login routing path in the app. After a successful sign-in each
 * login page calls this: it re-reads the user's role + status from the server
 * and navigates strictly by role (admin→admin, driver→driver, customer→customer).
 * Non-active accounts are signed out and blocked. Login pages no longer choose a
 * destination themselves, so a driver can never land on the admin dashboard and
 * vice-versa.
 */
export function usePostLoginRedirect() {
  const navigate = useNavigate();
  const { signOut } = useAuth();

  return async function redirectByRole(): Promise<RedirectResult> {
    const user = await authService.resolveCurrentUser();

    if (!user) {
      authDebug('postLogin.unresolved', {});
      return { ok: false, reason: 'unresolved' };
    }

    if (user.status !== 'active') {
      authDebug('postLogin.blocked', { userId: user.id, status: user.status });
      await signOut();
      return { ok: false, reason: 'blocked' };
    }

    const destination = roleHome(user.role);
    authDebug('postLogin.redirect', {
      userId: user.id,
      email: user.email,
      role: user.role,
      status: user.status,
      destination,
    });
    navigate(destination, { replace: true });
    return { ok: true };
  };
}
