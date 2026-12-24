import { useSettingsStore } from '../stores/settingsStore';
import { en } from './en';
import { fr } from './fr';

export type Language = 'en' | 'fr';
export type LanguageChoice = 'auto' | Language;

/** Chaque langue se nomme elle-même, pour qu'on la retrouve depuis l'autre. */
export const LANGUAGE_NAMES: Record<Language, string> = { en: 'English', fr: 'Français' };

// L'anglais britannique écrit les dates en jour/mois/année, comme la saisie du filtre.
const BUNDLES = { en: { t: en, locale: 'en-GB' }, fr: { t: fr, locale: 'fr-FR' } };

export const deviceLanguage = (): Language =>
  Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().startsWith('fr') ? 'fr' : 'en';

const bundle = (choice: LanguageChoice) => BUNDLES[choice === 'auto' ? deviceLanguage() : choice];

/** Textes et format de date ; le composant se redessine quand la langue change. */
export const useI18n = () => bundle(useSettingsStore((state) => state.language));

/** La même chose hors d'un composant : erreurs, notification. */
export const getI18n = () => bundle(useSettingsStore.getState().language);
