import { getI18n } from '../i18n';

/** Message affichable pour une erreur de connexion ou d'inscription. */
export function errorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const { errors } = getI18n().t;
  if (/network request failed|failed to fetch/i.test(message)) return errors.network;
  // Les réponses du serveur d'authentification arrivent en anglais.
  if (/invalid login credentials/i.test(message)) return errors.credentials;
  if (/user already registered/i.test(message)) return errors.registered;
  return message;
}
