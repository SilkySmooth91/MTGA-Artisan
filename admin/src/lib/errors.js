/** Converts a Supabase/network error into a message an admin can act on. */
export function friendlyError(error) {
  if (!error) return '';

  const message = String(error.message ?? error);
  const lower = message.toLowerCase();
  const code = error.code ?? '';

  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('network request failed')) {
    return 'No connection or the server is unreachable. Please try again shortly.';
  }
  if (lower.includes('jwt expired') || lower.includes('invalid jwt') || code === 'PGRST301') {
    return 'Your session has expired. Please sign in again.';
  }
  if (code === '42501' || lower.includes('row-level security') || lower.includes('permission denied')) {
    return 'This account is not allowed to perform this operation.';
  }
  if (code === '23514') {
    return 'The database rejected the data: check the field lengths and the URL format.';
  }
  if (code === '23505') {
    return 'An item with this data already exists.';
  }
  return `Unexpected error: ${message}`;
}
