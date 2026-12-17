import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabaseClient.js';
import { clearSignedIn, isSessionExpired, markSignedIn } from '../lib/sessionLimit.js';

const AuthContext = createContext(null);

const EXPIRY_CHECK_INTERVAL_MS = 15 * 1000;

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expired, setExpired] = useState(false);

  // Ends only this browser's session; other devices keep their own one-hour window.
  const expireSession = useCallback(async () => {
    clearSignedIn();
    setExpired(true);
    await supabase.auth.signOut({ scope: 'local' });
  }, []);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      if (data.session && isSessionExpired()) {
        await expireSession();
      } else {
        setSession(data.session);
      }
      if (active) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'SIGNED_OUT') clearSignedIn();
      setSession(nextSession);
      setLoading(false);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [expireSession]);

  const hasSession = Boolean(session);

  // Timers are throttled in background tabs and while the computer sleeps, so also re-check on focus.
  useEffect(() => {
    if (!hasSession) return undefined;

    const check = () => {
      if (isSessionExpired()) expireSession();
    };
    const interval = setInterval(check, EXPIRY_CHECK_INTERVAL_MS);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, [hasSession, expireSession]);

  const signIn = useCallback(async (email, password) => {
    setExpired(false);
    // Recorded before the request: the auth state change fires while it is still pending.
    markSignedIn();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) clearSignedIn();
    return { error };
  }, []);

  const signOut = useCallback(() => {
    setExpired(false);
    return supabase.auth.signOut();
  }, []);

  const value = useMemo(
    () => ({ session, user: session?.user ?? null, loading, expired, signIn, signOut }),
    [session, loading, expired, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
