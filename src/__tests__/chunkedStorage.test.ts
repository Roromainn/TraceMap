import { CHUNK_SIZE, chunkedStorage } from '../utils/chunkedStorage';

function memoryStore() {
  const data = new Map<string, string>();
  return {
    data,
    getItemAsync: async (k: string) => data.get(k) ?? null,
    setItemAsync: async (k: string, v: string) => void data.set(k, v),
    deleteItemAsync: async (k: string) => void data.delete(k),
  };
}

describe('chunkedStorage', () => {
  it('splits a large value and reads it back', async () => {
    const store = memoryStore();
    const storage = chunkedStorage(store);
    const value = 'a'.repeat(CHUNK_SIZE) + 'b'.repeat(CHUNK_SIZE) + 'c';
    await storage.setItem('session', value);
    expect(Math.max(...[...store.data.values()].map((v) => v.length))).toBe(CHUNK_SIZE);
    expect(await storage.getItem('session')).toBe(value);
  });

  it('leaves no chunk behind', async () => {
    const store = memoryStore();
    const storage = chunkedStorage(store);
    await storage.setItem('session', 'x'.repeat(CHUNK_SIZE * 3));
    await storage.setItem('session', 'short');
    expect([...store.data.keys()]).toEqual(['session']);
    await storage.removeItem('session');
    expect(store.data.size).toBe(0);
  });

  it('still reads a value saved before chunking', async () => {
    const store = memoryStore();
    store.data.set('session', 'legacy');
    expect(await chunkedStorage(store).getItem('session')).toBe('legacy');
  });
});
