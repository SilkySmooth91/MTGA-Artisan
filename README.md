# MTGA Artisan

Sito ufficiale MTGA Artisan realizzato con Astro.

## Comandi principali

- `npm install` — installa le dipendenze
- `npm run dev` — avvia il server locale
- `npm run build` — genera la build di produzione
- `npm run preview` — anteprima locale della build

## Deploy (Vercel)

- Branch di sviluppo: `Development` → deploy `Preview`
- Branch live: `master` (o `main`, se rinominato) → deploy `Production`

## Pannello admin (`admin/`)

App separata (Vite + React) per gestire gli eventi, pubblicata su `admin.mtgaartisan.com`. Ha il proprio `package.json`: non influisce sul build del sito.

- `cd admin && npm install`
- Copia `admin/.env.example` in `admin/.env` e compila `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (solo chiave pubblica: la `service_role` non va mai usata qui).
- `npm run dev` — server locale · `npm run build` — build · `npm test` — test unitari
- **Permessi**: esegui una volta `supabase/admin-permissions.sql` nel SQL Editor di Supabase (dopo `create-events-table.sql`). Tutti gli utenti autenticati possono scrivere su `events`, quindi in Supabase (Authentication → Sign In / Providers) le registrazioni pubbliche e gli accessi anonimi devono restare **disattivati**.
- **Aggiungere un admin**: Authentication → Users → Add user → Create new user (con *Auto Confirm User*). **Rimuoverlo**: Delete user.
- **Vercel**: progetto separato con *Root Directory* `admin`, variabili d'ambiente `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.

## Deploy Test

Questa modifica al README è stata fatta per testare la pipeline Git → Vercel.

Data test: 2026-03-08
