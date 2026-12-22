/** Faux client Supabase : chaque requête renvoie le prochain résultat en file. */
type Result = { data?: unknown; error?: unknown };

const queue: Result[] = [];
export const calls: Array<{ method: string; args: unknown[] }> = [];

export function queueResults(...results: Result[]) {
  queue.push(...results);
}

export function resetSupabaseMock() {
  queue.length = 0;
  calls.length = 0;
}

function query() {
  const builder: any = {};
  for (const method of ['select', 'insert', 'delete', 'order', 'limit', 'range', 'update', 'eq', 'gte', 'lte', 'single']) {
    builder[method] = (...args: unknown[]) => {
      calls.push({ method, args });
      return builder;
    };
  }
  builder.then = (resolve: (r: Result) => unknown, reject: (e: unknown) => unknown) =>
    Promise.resolve(queue.shift() ?? { data: null, error: null }).then(resolve, reject);
  return builder;
}

export const supabase = {
  from: jest.fn((table: string) => {
    calls.push({ method: 'from', args: [table] });
    return query();
  }),
  auth: {
    getSession: jest.fn(),
    getUser: jest.fn(),
    signInWithPassword: jest.fn(),
    signUp: jest.fn(),
    signOut: jest.fn(),
    onAuthStateChange: jest.fn(),
  },
};
