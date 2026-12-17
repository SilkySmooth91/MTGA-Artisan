/** Converts a Supabase/network error into a message an admin can act on. */
export function friendlyError(error) {
  if (!error) return '';

  const message = String(error.message ?? error);
  const lower = message.toLowerCase();
  const code = error.code ?? '';

  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('network request failed')) {
    return 'Connessione assente o server non raggiungibile. Riprova tra poco.';
  }
  if (lower.includes('jwt expired') || lower.includes('invalid jwt') || code === 'PGRST301') {
    return 'Sessione scaduta. Effettua di nuovo il login.';
  }
  if (code === '42501' || lower.includes('row-level security') || lower.includes('permission denied')) {
    return 'Operazione non consentita per questo account.';
  }
  if (code === '23514') {
    return 'Il database ha rifiutato i dati: controlla lunghezza dei campi e formato dell\'URL.';
  }
  if (code === '23505') {
    return 'Esiste già un elemento con questi dati.';
  }
  return `Errore imprevisto: ${message}`;
}
