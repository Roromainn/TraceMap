/** Message affichable pour une erreur de connexion ou d'inscription. */
export function errorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return /network request failed|failed to fetch/i.test(message)
    ? 'Cannot reach the server. Check your connection and try again.'
    : message;
}
