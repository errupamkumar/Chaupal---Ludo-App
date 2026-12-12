import { createMemoryStore } from '../storage/kvStore';
import {
  CRASH_QUEUE_KEY,
  installGlobalErrorHandler,
  MAX_QUEUED,
  parseNativeReports,
  queueCrashes,
  queuedCrashes,
  reportFor,
  uploadCrashReports,
  type CrashReport,
} from './crashReports';

const info = { appVersion: '1.0.0', osVersion: '8.0.0', device: 'Generic x86' };

function report(message: string): CrashReport {
  return reportFor(new Error(message), 'js', false, info, 1_790_000_000_000);
}

function response(status: number): Response {
  return { ok: status >= 200 && status < 300, status } as Response;
}

describe('NFR-Reliability crash reporting', () => {
  it('builds a bounded report from any thrown value', () => {
    const r = reportFor('plain string', 'render', true, info, 5);
    expect(r).toMatchObject({
      kind: 'render',
      fatal: true,
      occurredAt: 5,
      message: 'Error: plain string',
    });
    const long = reportFor(new Error('x'.repeat(2000)), 'js', false, { ...info, device: '' }, 1);
    expect(long.message.length).toBeLessThanOrEqual(500);
    expect(long.device).toBe('unknown');
  });

  it('keeps only the newest reports in the queue', () => {
    const storage = createMemoryStore();
    for (let i = 0; i < MAX_QUEUED + 3; i++) {
      queueCrashes(storage, [report(`e${i}`)]);
    }
    const queue = queuedCrashes(storage);
    expect(queue).toHaveLength(MAX_QUEUED);
    expect(queue[queue.length - 1]?.message).toBe(`Error: e${MAX_QUEUED + 2}`);
  });

  it('reads native reports and drops duplicates of fatal JavaScript errors', () => {
    const json = JSON.stringify([
      {
        kind: 'native',
        fatal: true,
        message: 'java.lang.IllegalStateException: boom',
        stack: 'at X',
        occurredAt: 7,
        appVersion: '1.0',
        osVersion: '8',
        device: 'Phone',
      },
      { message: 'com.facebook.react.common.JavascriptException: TypeError', occurredAt: 8 },
      { message: 42 },
    ]);
    const parsed = parseNativeReports(json);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toMatchObject({ kind: 'native', fatal: true, occurredAt: 7 });
    expect(parseNativeReports('not json')).toEqual([]);
    expect(parseNativeReports('{}')).toEqual([]);
  });

  it('uploads queued and native reports together and clears the queue', async () => {
    const storage = createMemoryStore();
    queueCrashes(storage, [report('js one')]);
    const fetchFn = jest.fn().mockResolvedValue(response(202));
    const sent = await uploadCrashReports({
      storage,
      apiBaseUrl: 'http://server',
      takeNativeReports: async () =>
        JSON.stringify([{ message: 'native boom', occurredAt: 9, stack: 's' }]),
      fetchFn,
    });
    expect(sent).toBe(2);
    expect(fetchFn).toHaveBeenCalledWith(
      'http://server/api/v1/crash-reports',
      expect.objectContaining({ method: 'POST' }),
    );
    const body = JSON.parse(fetchFn.mock.calls[0][1].body);
    expect(body.reports).toHaveLength(2);
    expect(storage.getString(CRASH_QUEUE_KEY)).toBeUndefined();
  });

  it('keeps reports for later when the server cannot be reached', async () => {
    const storage = createMemoryStore();
    queueCrashes(storage, [report('later')]);
    const offline = jest.fn().mockRejectedValue(new Error('network'));
    expect(
      await uploadCrashReports({
        storage,
        apiBaseUrl: 'http://x',
        takeNativeReports: async () => '[]',
        fetchFn: offline,
      }),
    ).toBe(0);
    expect(queuedCrashes(storage)).toHaveLength(1);

    const busy = jest.fn().mockResolvedValue(response(503));
    await uploadCrashReports({
      storage,
      apiBaseUrl: 'http://x',
      takeNativeReports: async () => '[]',
      fetchFn: busy,
    });
    expect(queuedCrashes(storage)).toHaveLength(1);
  });

  it('drops reports the server rejects as invalid, and sends nothing when empty', async () => {
    const storage = createMemoryStore();
    queueCrashes(storage, [report('bad')]);
    const rejecting = jest.fn().mockResolvedValue(response(400));
    await uploadCrashReports({
      storage,
      apiBaseUrl: 'http://x',
      takeNativeReports: async () => '[]',
      fetchFn: rejecting,
    });
    expect(queuedCrashes(storage)).toHaveLength(0);

    const unused = jest.fn();
    expect(
      await uploadCrashReports({
        storage,
        apiBaseUrl: 'http://x',
        takeNativeReports: () => Promise.reject(new Error('no module')),
        fetchFn: unused,
      }),
    ).toBe(0);
    expect(unused).not.toHaveBeenCalled();
  });

  it('queues uncaught errors and still hands them to React Native', () => {
    const storage = createMemoryStore();
    let handler: (error: unknown, isFatal?: boolean) => void = () => undefined;
    const previous = jest.fn();
    installGlobalErrorHandler(
      { getGlobalHandler: () => previous, setGlobalHandler: h => (handler = h) },
      storage,
      () => info,
      () => 3,
    );
    const error = new TypeError('undefined is not a function');
    handler(error, true);
    expect(previous).toHaveBeenCalledWith(error, true);
    expect(queuedCrashes(storage)[0]).toMatchObject({ kind: 'js', fatal: true, occurredAt: 3 });
    expect(() => installGlobalErrorHandler(undefined, storage, () => info)).not.toThrow();
  });
});
