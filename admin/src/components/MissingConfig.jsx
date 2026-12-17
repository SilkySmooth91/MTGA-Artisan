export default function MissingConfig() {
  return (
    <div className="flex min-h-screen items-center justify-center p-6 text-center">
      <div className="max-w-md">
        <h1 className="font-heading text-3xl text-primary">Configurazione mancante</h1>
        <p className="mt-3 text-sm text-muted">
          Imposta <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> (vedi{' '}
          <code>.env.example</code>) e riavvia l'applicazione.
        </p>
      </div>
    </div>
  );
}
