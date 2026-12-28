# MTGA Artisan

Sito ufficiale MTGA Artisan realizzato con Astro.

## Comandi principali

- `npm install` — installa le dipendenze
- `npm run dev` — avvia il server locale
- `npm run build` — genera la build di produzione
- `npm test` — test unitari

`npm run preview` non è supportato dall'adapter Vercel: per provare il sito usa `npm run dev` o un deploy `Preview`.

## Pagine dei deck

- `/decks` e `/decks/<formato>` sono statiche; l'elenco si aggiorna nel browser.
- `/decks/deck/<id>` è generata su richiesta (funzione Vercel), quindi i deck nuovi sono subito visibili. La risposta resta in cache 5 minuti: una modifica dall'admin può impiegare qualche minuto a comparire.
- Immagini, tipi e costi di mana arrivano da Scryfall, usando la stampa indicata nell'export di Arena (set e numero) o, se manca, quella predefinita per nome.

## Deploy (Vercel)

- Branch di sviluppo: `Development` → deploy `Preview`
- Branch live: `master` (o `main`, se rinominato) → deploy `Production`

## Pannello admin (`admin/`)

App separata (Vite + React) per gestire eventi e deck, pubblicata su `admin.mtgaartisan.com`. Ha il proprio `package.json`: non influisce sul build del sito.

- `cd admin && npm install`
- Copia `admin/.env.example` in `admin/.env` e compila `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (solo chiave pubblica: la `service_role` non va mai usata qui).
- `npm run dev` — server locale · `npm run build` — build · `npm test` — test unitari
- **Permessi**: esegui `supabase/admin-permissions.sql` nel SQL Editor di Supabase (dopo `create-events-table.sql` e `create-decks-table.sql`; si può rieseguire). Tutti gli utenti autenticati possono scrivere su `events` e `decks`, quindi in Supabase (Authentication → Sign In / Providers) le registrazioni pubbliche e gli accessi anonimi devono restare **disattivati**.
- **Deck incolori**: se la tabella `decks` è stata creata prima del loro supporto, esegui anche `supabase/allow-colorless-decks.sql`.
- **Date e orari**: ogni admin inserisce e vede gli orari degli eventi nel fuso del proprio browser (salvati in UTC). La data dei deck è invece un giorno senza orario (salvato a mezzogiorno UTC), uguale per tutti.
- **Deck**: si inseriscono incollando l'export di Arena (salvato com'è; le carte sono ricavate da lì). I colori sono calcolati con l'API di Scryfall dalle carte non terra di mainboard e companion, e si possono correggere a mano.
- **Aggiungere un admin**: Authentication → Users → Add user → Create new user (con *Auto Confirm User*). **Rimuoverlo**: Delete user.
- **Vercel**: progetto separato con *Root Directory* `admin`, variabili d'ambiente `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.

## Deploy Test

Questa modifica al README è stata fatta per testare la pipeline Git → Vercel.

Data test: 2026-03-08
