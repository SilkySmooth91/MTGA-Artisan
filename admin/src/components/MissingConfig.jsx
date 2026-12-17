export default function MissingConfig() {
  return (
    <div className="flex min-h-screen items-center justify-center p-6 text-center">
      <div className="max-w-md">
        <h1 className="font-heading text-3xl text-primary">Missing configuration</h1>
        <p className="mt-3 text-sm text-muted">
          Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> (see{' '}
          <code>.env.example</code>) and restart the app.
        </p>
      </div>
    </div>
  );
}
