import { supabaseConfig } from '../utils/supabaseConfig';

jest.unmock('../services/supabase');

const mockCreateClient = jest.fn((..._args: any[]) => ({}));
jest.mock('@supabase/supabase-js', () => ({ createClient: (...args: any[]) => mockCreateClient(...args) }));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => 'token'),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
// Les variables d'environnement sont figées à la compilation : on remplace leur lecture.
jest.mock('../utils/supabaseConfig', () => {
  const actual = jest.requireActual('../utils/supabaseConfig');
  return { ...actual, supabaseConfig: jest.fn(actual.supabaseConfig) };
});

describe('supabaseConfig', () => {
  it('trims the values', () => {
    expect(supabaseConfig(' http://x ', ' key ')).toEqual({ url: 'http://x', anonKey: 'key' });
  });

  it('refuses to start without configuration', () => {
    expect(() => supabaseConfig('', 'key')).toThrow('Configuration Supabase manquante');
    expect(() => supabaseConfig('http://x', undefined)).toThrow('Configuration Supabase manquante');
  });
});

describe('supabase client', () => {
  it('stores the session in SecureStore on a phone', async () => {
    (supabaseConfig as jest.Mock).mockReturnValueOnce({ url: 'http://localhost:54321', anonKey: 'anon' });
    require('../services/supabase');
    const [url, key, options] = mockCreateClient.mock.calls[0] as any;
    expect([url, key]).toEqual(['http://localhost:54321', 'anon']);
    await expect(options.auth.storage.getItem('session')).resolves.toBe('token');
  });
});
