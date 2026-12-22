import { deleteActivity, getActivity, listActivities, saveActivity, updateActivity } from '../services/activities';
import { calls, queueResults, resetSupabaseMock, supabase } from './helpers/supabaseMock';
import { parsedActivity } from './helpers/fixtures';

const auth = supabase.auth;
const inserted = () => calls.filter((c) => c.method === 'insert').map((c) => c.args[0] as any);
const row = { id: 'a1', title: 'Matin', started_at: '2026-06-15T10:00:00Z', distance_m: 1000, type: 'run' };

beforeEach(() => {
  resetSupabaseMock();
  auth.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
});

describe('saveActivity', () => {
  it('saves the activity, then its points in batches of 1000', async () => {
    queueResults({ data: row });
    await expect(saveActivity(parsedActivity(1001), 'Matin', 'recording')).resolves.toMatchObject({ id: 'a1' });
    const [activity, first, second] = inserted();
    expect(activity).toMatchObject({ user_id: 'u1', title: 'Matin', source: 'recording', type: 'run', raw_file_path: null });
    expect(first).toHaveLength(1000);
    expect(second[0]).toMatchObject({ activity_id: 'a1', seq: 1000 });
  });

  it('records the file name of an import and falls back to a default title', async () => {
    queueResults({ data: row }, { data: row });
    await saveActivity(parsedActivity(0), 'sortie', 'gpx_import');
    await saveActivity(parsedActivity(0), '', 'recording');
    expect(inserted()[0]).toMatchObject({ raw_file_path: 'sortie.gpx' });
    expect(inserted()[1].title).toMatch(/^run - /);
  });

  it('removes the activity when its points cannot be saved', async () => {
    queueResults({ data: row }, { error: new Error('points') });
    await expect(saveActivity(parsedActivity(), 'x', 'recording')).rejects.toThrow('points');
    expect(calls.map((c) => c.method)).toContain('delete');
  });

  it('refuses an anonymous user and reports database errors', async () => {
    auth.getUser.mockResolvedValueOnce({ data: { user: null } });
    await expect(saveActivity(parsedActivity(), 'x', 'recording')).rejects.toThrow('not authenticated');
    queueResults({ error: new Error('denied') });
    await expect(saveActivity(parsedActivity(), 'x', 'recording')).rejects.toThrow('denied');
    queueResults({ data: null });
    await expect(saveActivity(parsedActivity(), 'x', 'recording')).rejects.toThrow('Failed to create');
  });
});

describe('listActivities', () => {
  it('returns summaries without fetching any point', async () => {
    queueResults({ data: [row] });
    const [summary] = await listActivities();
    expect(summary).toMatchObject({ id: 'a1', title: 'Matin', stats: { distance_m: 1000, elevation_m: 0 } });
    expect(summary.stats.started_at).toEqual(new Date(row.started_at));
    expect(calls.filter((c) => c.method === 'from')).toHaveLength(1);
  });

  it('treats a row without type as "other"', async () => {
    queueResults({ data: [{ ...row, type: null }] });
    await expect(listActivities()).resolves.toMatchObject([{ stats: { type: 'other' } }]);
  });

  it('handles no data and reports errors', async () => {
    queueResults({ data: null });
    await expect(listActivities()).resolves.toEqual([]);
    queueResults({ error: new Error('denied') });
    await expect(listActivities()).rejects.toThrow('denied');
  });
});

describe('pagination and changes', () => {
  const rows = (n: number) => Array.from({ length: n }, () => row);

  it('reads every activity and every point, 1000 at a time', async () => {
    queueResults({ data: rows(1000) }, { data: rows(3) });
    await expect(listActivities()).resolves.toHaveLength(1003);
    expect(calls.filter((c) => c.method === 'range').map((c) => c.args)).toEqual([[0, 999], [1000, 1999]]);

    queueResults({ data: row }, { data: Array(1000).fill({ timestamp: row.started_at }) }, { data: [{ timestamp: row.started_at }] });
    await expect(getActivity('a1')).resolves.toMatchObject({ points: { length: 1001 } });
  });

  it('stores a light preview of the track', async () => {
    queueResults({ data: row });
    await saveActivity(parsedActivity(1000), 'x', 'recording');
    expect(inserted()[0].preview).toHaveLength(200);
    expect(inserted()[0].preview[0]).toEqual([4, 45]);
  });

  it('updates and deletes, reporting errors', async () => {
    await updateActivity('a1', { title: 'Soir', type: 'ride' });
    await deleteActivity('a1');
    expect(calls.map((c) => c.method)).toEqual(expect.arrayContaining(['update', 'delete']));
    queueResults({ error: new Error('u') }, { error: new Error('d') });
    await expect(updateActivity('a1', { title: 'x', type: 'run' })).rejects.toThrow('u');
    await expect(deleteActivity('a1')).rejects.toThrow('d');
  });
});

describe('getActivity', () => {
  it('returns the activity with its points', async () => {
    const point = { lat: 45, lng: 4, altitude_m: null, speed_ms: null, heart_rate: null, timestamp: row.started_at };
    queueResults({ data: row }, { data: [point] });
    await expect(getActivity('a1')).resolves.toMatchObject({
      id: 'a1',
      points: [{ lat: 45, altitude_m: 0, speed_ms: 0, heart_rate: null, timestamp: new Date(row.started_at) }],
    });
  });

  it('keeps the activity when only its points cannot be read', async () => {
    queueResults({ data: row }, { data: null, error: new Error('points') });
    await expect(getActivity('a1')).resolves.toMatchObject({ points: [] });
  });

  it('returns null when not found or on failure', async () => {
    queueResults({ data: null });
    await expect(getActivity('x')).resolves.toBeNull();
    supabase.from.mockImplementationOnce(() => {
      throw new Error('boom');
    });
    await expect(getActivity('x')).resolves.toBeNull();
  });
});
