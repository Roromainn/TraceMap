/** Vérifie la configuration Supabase lue dans .env. */
export function supabaseConfig(url: string | undefined, anonKey: string | undefined) {
  if (!url?.trim() || !anonKey?.trim()) {
    throw new Error(
      'Configuration Supabase manquante : copiez .env.example vers .env et renseignez les valeurs.'
    );
  }
  return { url: url.trim(), anonKey: anonKey.trim() };
}
