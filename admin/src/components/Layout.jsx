import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Button } from './ui.jsx';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/events', label: 'Eventi' },
];

function navLinkClass({ isActive }) {
  return `block rounded-md px-3 py-2 text-sm font-medium transition ${
    isActive ? 'bg-primary text-white' : 'text-muted hover:bg-white/10 hover:text-text'
  }`;
}

export default function Layout() {
  const { user, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen md:flex">
      <aside
        className={`${
          menuOpen ? 'block' : 'hidden'
        } border-b border-white/10 bg-black/20 p-4 md:block md:min-h-screen md:w-60 md:shrink-0 md:border-r md:border-b-0`}
      >
        <div className="mb-6 hidden items-center gap-3 md:flex">
          <img src="/fire_hammer_logo.png" alt="" className="size-9" />
          <span className="font-heading text-xl tracking-wide">Artisan Admin</span>
        </div>
        <nav aria-label="Navigazione principale" className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={navLinkClass}
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </NavLink>
          ))}
          <span
            aria-disabled="true"
            className="flex cursor-not-allowed items-center justify-between rounded-md px-3 py-2 text-sm text-muted/50"
          >
            Deck
            <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] uppercase">in arrivo</span>
          </span>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 md:px-8">
          <button
            type="button"
            aria-label="Apri o chiudi il menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            className="rounded-md border border-white/20 px-3 py-1.5 text-sm md:hidden"
          >
            Menu
          </button>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden max-w-60 truncate text-sm text-muted sm:inline">{user?.email}</span>
            <Button variant="secondary" onClick={signOut}>
              Esci
            </Button>
          </div>
        </header>
        <main className="flex-1 px-4 py-6 md:px-8 md:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
