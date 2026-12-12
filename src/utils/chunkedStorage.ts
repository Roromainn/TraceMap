/** SecureStore limite chaque valeur à 2048 octets ; une session Supabase la dépasse. */
export const CHUNK_SIZE = 1800;
const MARKER = 'chunks:';

export interface KeyValueStore {
  getItemAsync: (key: string) => Promise<string | null>;
  setItemAsync: (key: string, value: string) => Promise<void>;
  deleteItemAsync: (key: string) => Promise<void>;
}

/** Stocke les grandes valeurs en plusieurs morceaux chiffrés. */
export function chunkedStorage(store: KeyValueStore) {
  const chunkCount = (head: string | null) =>
    head?.startsWith(MARKER) ? Number(head.slice(MARKER.length)) : 0;

  const removeItem = async (key: string) => {
    const count = chunkCount(await store.getItemAsync(key));
    for (let i = 0; i < count; i++) await store.deleteItemAsync(`${key}.${i}`);
    await store.deleteItemAsync(key);
  };

  return {
    removeItem,
    getItem: async (key: string) => {
      const head = await store.getItemAsync(key);
      const count = chunkCount(head);
      if (!count) return head;
      let value = '';
      for (let i = 0; i < count; i++) {
        const part = await store.getItemAsync(`${key}.${i}`);
        if (part === null) return null;
        value += part;
      }
      return value;
    },
    setItem: async (key: string, value: string) => {
      await removeItem(key);
      if (value.length <= CHUNK_SIZE) return store.setItemAsync(key, value);
      const count = Math.ceil(value.length / CHUNK_SIZE);
      for (let i = 0; i < count; i++) {
        await store.setItemAsync(`${key}.${i}`, value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE));
      }
      await store.setItemAsync(key, MARKER + count);
    },
  };
}
