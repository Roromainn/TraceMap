import { create } from 'zustand';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '../services/supabase';

interface SessionState {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  setSession: (data: { user: User | null; session: Session | null }) => void;
  signIn: (email: string, password: string) => Promise<void>;
  /** Renvoie false quand l'adresse doit être confirmée avant de pouvoir se connecter. */
  signUp: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
}

export const useSessionStore = create<SessionState>((set) => ({
  user: null,
  session: null,
  isLoading: true,
  setSession: ({ user, session }) => set({ user, session, isLoading: false }),
  signIn: async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
    set({ user: data.user, session: data.session, isLoading: false });
  },
  signUp: async (email, password) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    });
    if (error) throw error;
    // Sans session, l'e-mail doit d'abord être confirmé : on reste déconnecté.
    if (!data.session) return false;
    set({ user: data.user, session: data.session, isLoading: false });
    return true;
  },
  signOut: async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    set({ user: null, session: null, isLoading: false });
  },
}));
