import { describe, expect, it, vi } from 'vitest';
import { calculate } from './calculatorApi';

const request = { operation: 'add', a: 20, b: 22 } as const;
const answer = { operation: 'add', result: 42, expression: '20 + 22' };

describe('calculate', () => {
  it('posts JSON to the configured API and returns the validated answer', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://calculator.example/');
    vi.resetModules();
    const { calculate: configuredCalculate } = await import('./calculatorApi');
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(Response.json(answer));
    vi.stubGlobal('fetch', fetchMock);

    await expect(configuredCalculate(request)).resolves.toEqual(answer);
    expect(fetchMock).toHaveBeenCalledWith('http://calculator.example/api/v1/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: expect.any(AbortSignal),
    });
  });

  it('preserves the error code and message from a rejected calculation', async () => {
    const error = { code: 'DIVISION_BY_ZERO', message: 'Division by zero is not allowed' };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ error }, { status: 422 })));

    await expect(calculate({ operation: 'divide', a: 1, b: 0 })).rejects.toMatchObject(error);
  });

  it('uses a friendly fallback for a non-JSON server error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Service unavailable', { status: 502 })));

    await expect(calculate(request)).rejects.toMatchObject({ code: 'HTTP_ERROR' });
  });

  it('rejects a malformed successful response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ ...answer, result: null })));

    await expect(calculate(request)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });

  it('reports a network failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(calculate(request)).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });

  it('aborts a slow request and reports a timeout', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn<typeof fetch>((_, init) => new Promise((_, reject) => {
      init?.signal?.addEventListener('abort', () => reject(init.signal?.reason), { once: true });
    }));
    vi.stubGlobal('fetch', fetchMock);

    const rejection = expect(calculate(request)).rejects.toMatchObject({ code: 'TIMEOUT' });
    await vi.advanceTimersByTimeAsync(8000);
    await rejection;
    expect(fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  });

  it('propagates caller cancellation instead of reporting a timeout', async () => {
    const controller = new AbortController();
    vi.stubGlobal('fetch', vi.fn<typeof fetch>((_, init) => new Promise((_, reject) => {
      init?.signal?.addEventListener('abort', () => reject(init.signal?.reason), { once: true });
    })));

    const rejection = expect(calculate(request, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
    controller.abort();
    await rejection;
  });
});
