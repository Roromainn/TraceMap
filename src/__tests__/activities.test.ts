import {
  createActivity,
  createActivityFromGPX,
  deleteActivity,
  getActivities,
  getActivityWithPoints,
  getCurrentUser,
} from '../services/activities';
import { calls, queueResults, resetSupabaseMock, supabase } from './helpers/supabaseMock';
import { parsedActivity } from './helpers/fixtures';

const auth = supabase.auth;
const inserted = () => calls.filter((c) => c.method === 'insert').map((c) => c.args[0] as any);

beforeEach(() => {
  resetSupabaseMock();
  auth.getSession.mockResolvedValue({ data: { session: {} } });
  auth.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
});

describe('getCurrentUser', () => {
  it('returns the signed-in user', async () => {
    await expect(getCurrentUser()).resolves.toEqual({ id: 'u1' });
  });

  it('returns null without a session or when the call fails', async () => {
    auth.getSession.mockResolvedValueOnce({ data: { session: null } });
    await expect(getCurrentUser()).resolves.toBeNull();
    auth.getSession.mockRejectedValueOnce(new Error('offline'));
    await expect(getCurrentUser()).resolves.toBeNull();
  });
});

describe('createActivity', () => {
  it('saves the activity, then its points in batches of 1000', async () => {
    queueResults({ data: { id: 'a1' } });
    await expect(createActivity(parsedActivity(1001), 'recording')).resolves.toEqual({ id: 'a1' });
    const [activity, first, second] = inserted();
    expect(activity).toMatchObject({ user_id: 'u1', source: 'recording', type: 'run' });
    expect(first).toHaveLength(1000);
    expect(second[0]).toMatchObject({ activity_id: 'a1', seq: 1000 });
  });

  it('keeps the activity when the points fail to save', async () => {
    queueResults({ data: { id: 'a1' } }, { error: new Error('points') });
    await expect(createActivity(parsedActivity())).resolves.toEqual({ id: 'a1' });
  });

  it('refuses an anonymous user and reports a database error', async () => {
    auth.getUser.mockResolvedValueOnce({ data: { user: null } });
    await expect(createActivity(parsedActivity())).rejects.toThrow('not authenticated');
    queueResults({ error: new Error('denied') });
    await expect(createActivity(parsedActivity())).rejects.toThrow('denied');
  });
});

describe('createActivityFromGPX', () => {
  it('records the title, the file name and the points', async () => {
    queueResults({ data: { id: 'g1' } });
    await expect(
      createActivityFromGPX('u1', parsedActivity(), { title: 'Matin', fileName: 'matin.gpx' })
    ).resolves.toBe('g1');
    expect(inserted()[0]).toMatchObject({ title: 'Matin', raw_file_path: 'matin.gpx', source: 'gpx_import' });
    expect(inserted()[1]).toHaveLength(3);
  });

  it('reports errors', async () => {
    queueResults({ error: new Error('denied') });
    await expect(createActivityFromGPX('u1', parsedActivity())).rejects.toThrow('denied');
    queueResults({ data: null });
    await expect(createActivityFromGPX('u1', parsedActivity())).rejects.toThrow('Failed to create');
    queueResults({ data: { id: 'g1' } }, { error: new Error('points') });
    await expect(createActivityFromGPX('u1', parsedActivity())).resolves.toBe('g1');
  });
});

describe('getActivities', () => {
  it('attaches points to each activity and applies the filters', async () => {
    queueResults({ data: [{ id: 'a1' }] }, { data: [{ seq: 0 }] });
    const day = new Date(2026, 0, 1);
    await expect(getActivities({ type: 'run', startDate: day, endDate: day })).resolves.toEqual([
      { id: 'a1', activity_points: [{ seq: 0 }] },
    ]);
    expect(calls.map((c) => c.method)).toEqual(expect.arrayContaining(['gte', 'lte', 'eq']));
  });

  it('returns an empty list on error', async () => {
    queueResults({ error: new Error('denied') });
    await expect(getActivities()).resolves.toEqual([]);
    supabase.from.mockImplementationOnce(() => {
      throw new Error('boom');
    });
    await expect(getActivities()).resolves.toEqual([]);
  });
});

describe('getActivityWithPoints and deleteActivity', () => {
  it('returns the activity with its points', async () => {
    queueResults({ data: { id: 'a1' } }, { data: null, error: new Error('points') });
    await expect(getActivityWithPoints('a1')).resolves.toEqual({ activity: { id: 'a1' }, points: [] });
  });

  it('returns null when not found or on failure', async () => {
    queueResults({ data: null });
    await expect(getActivityWithPoints('x')).resolves.toBeNull();
    supabase.from.mockImplementationOnce(() => {
      throw new Error('boom');
    });
    await expect(getActivityWithPoints('x')).resolves.toBeNull();
  });

  it('tells whether the deletion worked', async () => {
    await expect(deleteActivity('a1')).resolves.toBe(true);
    queueResults({ error: new Error('denied') });
    await expect(deleteActivity('a1')).resolves.toBe(false);
    supabase.from.mockImplementationOnce(() => {
      throw new Error('boom');
    });
    await expect(deleteActivity('a1')).resolves.toBe(false);
  });
});
