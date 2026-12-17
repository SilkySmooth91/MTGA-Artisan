import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { friendlyError } from '../lib/errors.js';
import { Button, TextField } from '../components/ui.jsx';

export default function LoginPage() {
  const { session, loading, expired, signIn } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!loading && session) {
    return <Navigate to={location.state?.from ?? '/'} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setError('');
    const { error: signInError } = await signIn(email.trim(), password);
    setSubmitting(false);

    if (signInError) {
      // Credential failures get one generic message so the form doesn't reveal which accounts exist.
      setError(
        signInError.status === 400 || signInError.status === 422
          ? 'Incorrect email or password.'
          : friendlyError(signInError),
      );
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-lg border border-white/10 bg-white/5 p-6"
      >
        <div className="mb-6 flex items-center gap-3">
          <img src="/fire_hammer_logo.png" alt="" className="size-10" />
          <h1 className="font-heading text-2xl tracking-wide">MTGA Artisan Admin</h1>
        </div>

        {expired && !error && (
          <p role="status" className="mb-4 rounded-md border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-sm text-amber-200">
            Your session expired after 1 hour. Please sign in again.
          </p>
        )}

        <TextField
          id="email"
          label="Email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <TextField
          id="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          className="mt-4"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />

        {error && (
          <p role="alert" className="mt-4 text-sm text-red-400">
            {error}
          </p>
        )}

        <Button type="submit" className="mt-6 w-full" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </div>
  );
}
