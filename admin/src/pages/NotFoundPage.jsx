import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="py-20 text-center">
      <h1 className="font-heading text-5xl text-primary">404</h1>
      <p className="mt-3 text-muted">Pagina non trovata.</p>
      <Link to="/" className="mt-6 inline-block text-primary hover:underline">
        Torna alla dashboard
      </Link>
    </div>
  );
}
