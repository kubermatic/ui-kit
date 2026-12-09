/*
 * Copyright 2026 The Kubermatic Authors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { act, renderHook, waitFor } from '@testing-library/react';
import { type ReactNode, useContext } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { connect } from '../client/connect.js';
import { KdpEmbedError } from '../protocol/errors.js';
import type { KdpObject } from '../protocol/messages.js';
import { type MockHost, type MockHostOptions, createMockHost } from '../testing/mock-host.js';
import { KdpRegistryContext, useKdp } from './hooks.js';
import { KdpProvider } from './provider.js';
import { useKdpList, useKdpObject } from './queries.js';
import type { RefetchInterval } from './use-read.js';

vi.mock('../client/connect.js', () => ({ connect: vi.fn() }));

const a: KdpObject = { metadata: { name: 'a', namespace: 'default' }, spec: { n: 1 } };
const b: KdpObject = { metadata: { name: 'b', namespace: 'default' }, spec: { n: 2 } };

let hosts: MockHost[];

function mockHost(options: MockHostOptions = {}): MockHost {
  const host = createMockHost(options);
  hosts.push(host);
  return host;
}

function wrapperFor(host: MockHost) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <KdpProvider client={host.client}>{children}</KdpProvider>;
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  hosts = [];
});

afterEach(() => {
  for (const host of hosts) host.close();
  vi.restoreAllMocks();
});

describe('read primitive', () => {
  it('reports loading, then success with the objects (First load)', async () => {
    const host = mockHost({ objects: { LLMAccess: [a, b] } });
    const { result } = renderHook(() => useKdpList('LLMAccess'), { wrapper: wrapperFor(host) });

    expect(result.current).toMatchObject({ status: 'loading', data: undefined, refreshing: false });
    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(result.current.data).toEqual([a, b]);
    expect(result.current.error).toBeUndefined();
  });

  it('reports the error of a failed read (Failed read)', async () => {
    const host = mockHost({ objects: { LLMAccess: [a] }, fail: { listObjects: 'forbidden' } });
    const { result } = renderHook(() => useKdpList('LLMAccess'), { wrapper: wrapperFor(host) });

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error).toBeInstanceOf(KdpEmbedError);
    expect(result.current.error?.code).toBe('forbidden');
    expect(result.current.data).toBeUndefined();
  });

  it('stays idle without a client (Not embedded)', async () => {
    vi.mocked(connect).mockResolvedValue({ status: 'not-embedded' });
    const { result } = renderHook(() => useKdpList('LLMAccess'), {
      wrapper: ({ children }) => (
        <KdpProvider options={{ expectedOrigins: '*' }}>{children}</KdpProvider>
      ),
    });

    expect(result.current.status).toBe('idle');
    await act(async () => {});
    expect(connect).toHaveBeenCalledOnce();
    expect(result.current).toMatchObject({ status: 'idle', data: undefined, refreshing: false });
  });

  it('keeps its data and sends nothing after the host closes (Host closes)', async () => {
    const host = mockHost({ objects: { LLMAccess: [a, b] } });
    const list = vi.spyOn(host.client, 'listObjects');
    const { result } = renderHook(() => useKdpList('LLMAccess'), { wrapper: wrapperFor(host) });
    await waitFor(() => expect(result.current.data).toEqual([a, b]));

    act(() => host.close());
    await waitFor(() => expect(host.client.status).toBe('disconnected'));
    // A write still settles (with `disconnected`), which would refresh a connected read.
    await act(() => host.client.deleteObject('LLMAccess', 'a').catch(() => {}));

    expect(result.current).toMatchObject({ status: 'success', data: [a, b], refreshing: false });
    expect(list).toHaveBeenCalledOnce();
  });

  it('keeps status and data while refetching (Refetch after success)', async () => {
    const host = mockHost({ objects: { LLMAccess: [a] } });
    const { result } = renderHook(() => useKdpList('LLMAccess'), { wrapper: wrapperFor(host) });
    await waitFor(() => expect(result.current.status).toBe('success'));

    const pending = deferred<KdpObject[]>();
    vi.spyOn(host.client, 'listObjects').mockReturnValueOnce(pending.promise);
    act(() => result.current.refetch());
    expect(result.current).toMatchObject({ status: 'success', data: [a], refreshing: true });

    pending.resolve([a, b]);
    await act(() => pending.promise);
    expect(result.current).toMatchObject({ status: 'success', data: [a, b], refreshing: false });
  });

  it('sets the error of a failed refetch and keeps the last data (Failed refetch)', async () => {
    const host = mockHost({ objects: { LLMAccess: [a] } });
    const { result } = renderHook(() => useKdpList('LLMAccess'), { wrapper: wrapperFor(host) });
    await waitFor(() => expect(result.current.status).toBe('success'));

    vi.spyOn(host.client, 'listObjects').mockRejectedValueOnce(new KdpEmbedError('forbidden'));
    act(() => result.current.refetch());
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current).toMatchObject({ data: [a], refreshing: false });
    expect(result.current.error?.code).toBe('forbidden');

    act(() => result.current.refetch());
    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(result.current).toMatchObject({ data: [a], error: undefined, refreshing: false });
  });

  it('stays in error while refreshing (Retry after a failed first load)', async () => {
    const host = mockHost({ objects: { LLMAccess: [a] }, fail: { listObjects: 'forbidden' } });
    const { result } = renderHook(() => useKdpList('LLMAccess'), { wrapper: wrapperFor(host) });
    await waitFor(() => expect(result.current.status).toBe('error'));

    const pending = deferred<KdpObject[]>();
    vi.spyOn(host.client, 'listObjects').mockReturnValueOnce(pending.promise);
    act(() => result.current.refetch());
    expect(result.current).toMatchObject({ status: 'error', data: undefined, refreshing: true });
    expect(result.current.error?.code).toBe('forbidden');

    pending.resolve([a]);
    await act(() => pending.promise);
    expect(result.current).toMatchObject({
      status: 'success',
      data: [a],
      error: undefined,
      refreshing: false,
    });
  });

  it('drops the previous data when the arguments change (Changed arguments)', async () => {
    const host = mockHost({ objects: { LLMAccess: [a, b] } });
    const { result, rerender } = renderHook(
      ({ name }) => useKdpObject('LLMAccess', name, { namespace: 'default' }),
      { wrapper: wrapperFor(host), initialProps: { name: 'a' } },
    );
    await waitFor(() => expect(result.current.data).toEqual(a));

    rerender({ name: 'b' });
    expect(result.current).toMatchObject({ status: 'loading', data: undefined });
    await waitFor(() => expect(result.current.data).toEqual(b));
  });

  it('applies only the latest response (Out-of-order responses)', async () => {
    const host = mockHost();
    const first = deferred<KdpObject[]>();
    const second = deferred<KdpObject[]>();
    vi.spyOn(host.client, 'listObjects')
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    const { result } = renderHook(() => useKdpList('LLMAccess'), { wrapper: wrapperFor(host) });

    act(() => result.current.refetch());
    second.resolve([b]);
    await act(() => second.promise);
    first.resolve([a]);
    await act(() => first.promise);
    expect(result.current).toMatchObject({ status: 'success', data: [b] });
  });

  it('ignores a response that arrives after unmount', async () => {
    const host = mockHost();
    const pending = deferred<KdpObject[]>();
    vi.spyOn(host.client, 'listObjects').mockReturnValueOnce(pending.promise);
    const error = vi.spyOn(console, 'error');
    const { result, unmount } = renderHook(() => useKdpList('LLMAccess'), {
      wrapper: wrapperFor(host),
    });

    unmount();
    pending.resolve([a]);
    await act(() => pending.promise);
    expect(result.current.status).toBe('loading');
    expect(error).not.toHaveBeenCalled();
  });

  it('sends one request for equal arguments in new objects (Inline options)', async () => {
    const host = mockHost({ objects: { LLMAccess: [a] } });
    const list = vi.spyOn(host.client, 'listObjects');
    const { result, rerender } = renderHook(() => useKdpList('LLMAccess', { namespace: 'a' }), {
      wrapper: wrapperFor(host),
    });
    await waitFor(() => expect(result.current.status).toBe('success'));

    rerender();
    rerender();
    await act(async () => {});
    expect(list).toHaveBeenCalledOnce();
  });

  it('registers once and applies the latest response under StrictMode', async () => {
    const host = mockHost({ objects: { LLMAccess: [a] } });
    const list = vi.spyOn(host.client, 'listObjects');
    const { result } = renderHook(
      () => {
        const registry = useContext(KdpRegistryContext)!;
        return { read: useKdpList('LLMAccess'), registry };
      },
      { wrapper: wrapperFor(host), reactStrictMode: true },
    );
    await waitFor(() => expect(result.current.read.status).toBe('success'));
    const { registry } = result.current;

    // StrictMode runs mount effects twice in development; the first request's answer is dropped.
    expect(list).toHaveBeenCalledTimes(2);
    list.mockClear();
    act(() => registry.invalidate(['LLMAccess']));
    expect(result.current.read.refreshing).toBe(true);
    await waitFor(() => expect(result.current.read.refreshing).toBe(false));
    expect(list).toHaveBeenCalledOnce();
  });
});

describe('enabled', () => {
  it('reports idle and sends nothing while disabled (Nothing selected yet)', async () => {
    const host = mockHost({ objects: { Queue: [a] } });
    const get = vi.spyOn(host.client, 'getObject');
    const { result } = renderHook(
      ({ selected }: { selected?: string }) => ({
        read: useKdpObject('Queue', selected ?? '', { enabled: selected !== undefined }),
        registry: useContext(KdpRegistryContext)!,
      }),
      { wrapper: wrapperFor(host), initialProps: {} },
    );
    await act(async () => {});
    expect(result.current.read).toMatchObject({
      status: 'idle',
      data: undefined,
      refreshing: false,
    });

    act(() => result.current.read.refetch());
    act(() => result.current.registry.invalidate(['Queue']));
    await act(async () => {});
    expect(get).not.toHaveBeenCalled();
    expect(result.current.read.status).toBe('idle');
  });

  it('loads as on a first load once enabled (Enabled later)', async () => {
    const host = mockHost({ objects: { Queue: [a] } });
    const list = vi.spyOn(host.client, 'listObjects');
    const { result, rerender } = renderHook(({ enabled }) => useKdpList('Queue', { enabled }), {
      wrapper: wrapperFor(host),
      initialProps: { enabled: false },
    });
    await act(async () => {});
    expect(result.current.status).toBe('idle');

    rerender({ enabled: true });
    expect(result.current).toMatchObject({ status: 'loading', data: undefined });
    expect(list).toHaveBeenCalledOnce();
    await waitFor(() => expect(result.current).toMatchObject({ status: 'success', data: [a] }));
  });

  it('keeps the last data while disabled and loads again when enabled', async () => {
    const host = mockHost({ objects: { Queue: [a] } });
    const list = vi.spyOn(host.client, 'listObjects');
    const { result, rerender } = renderHook(({ enabled }) => useKdpList('Queue', { enabled }), {
      wrapper: wrapperFor(host),
      initialProps: { enabled: true },
    });
    await waitFor(() => expect(result.current.status).toBe('success'));

    rerender({ enabled: false });
    expect(result.current).toMatchObject({ status: 'idle', data: [a], refreshing: false });

    rerender({ enabled: true });
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('sends nothing when a write settles (Disabled while a write settles)', async () => {
    const host = mockHost({ objects: { Queue: [a] } });
    const list = vi.spyOn(host.client, 'listObjects');
    const { result } = renderHook(
      () => ({ read: useKdpList('Queue', { enabled: false }), client: useKdp().client! }),
      { wrapper: wrapperFor(host) },
    );
    await act(async () => {});

    await act(() => result.current.client.deleteObject('Queue', 'a', 'default'));
    await act(async () => {});
    expect(list).not.toHaveBeenCalled();
    expect(result.current.read).toMatchObject({ status: 'idle', refreshing: false });
  });
});

describe('polling', () => {
  let visibility: DocumentVisibilityState;

  beforeEach(() => {
    // The mock host answers over a real MessageChannel, so only the timers polling uses are faked.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    visibility = 'visible';
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const settle = () => act(async () => {});
  const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

  function setVisibility(state: DocumentVisibilityState) {
    visibility = state;
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
  }

  function pollingList(host: MockHost, refetchIntervalMs: RefetchInterval<KdpObject[]>) {
    return renderHook(
      () => ({
        read: useKdpList('LLMAccess', { refetchIntervalMs }),
        client: useKdp().client!,
      }),
      { wrapper: wrapperFor(host) },
    );
  }

  it('refetches one interval after each request settled (Fixed interval)', async () => {
    const host = mockHost();
    const pending = deferred<KdpObject[]>();
    const list = vi
      .spyOn(host.client, 'listObjects')
      .mockResolvedValueOnce([a])
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValue([a, b]);
    const { result } = pollingList(host, 5000);
    await settle();
    expect(list).toHaveBeenCalledOnce();

    await advance(4999);
    expect(list).toHaveBeenCalledOnce();
    await advance(1);
    expect(list).toHaveBeenCalledTimes(2);
    expect(result.current.read).toMatchObject({ status: 'success', refreshing: true });

    await advance(2000);
    pending.resolve([a]);
    await settle();
    expect(result.current.read.refreshing).toBe(false);
    await advance(4999);
    expect(list).toHaveBeenCalledTimes(2);
    await advance(1);
    expect(list).toHaveBeenCalledTimes(3);
  });

  it('stops once the function returns false (Poll until ready)', async () => {
    const host = mockHost();
    const ready: KdpObject = { ...a, status: { ready: true } };
    const list = vi
      .spyOn(host.client, 'listObjects')
      .mockResolvedValueOnce([a])
      .mockResolvedValue([ready]);
    const { result } = pollingList(host, (data) => (data?.[0]?.status ? false : 2000));
    await settle();

    await advance(2000);
    expect(list).toHaveBeenCalledTimes(2);
    expect(result.current.read.data).toEqual([ready]);
    await advance(10_000);
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('keeps polling and the last data after a failed poll', async () => {
    const host = mockHost();
    const list = vi
      .spyOn(host.client, 'listObjects')
      .mockResolvedValueOnce([a])
      .mockRejectedValueOnce(new KdpEmbedError('timeout'))
      .mockResolvedValue([b]);
    const { result } = pollingList(host, 1000);
    await settle();

    await advance(1000);
    expect(result.current.read).toMatchObject({ status: 'error', data: [a] });
    await advance(1000);
    expect(list).toHaveBeenCalledTimes(3);
    expect(result.current.read).toMatchObject({ status: 'success', data: [b] });
  });

  it('sends no poll while a request is in flight (Slow host)', async () => {
    const host = mockHost();
    const pending = deferred<KdpObject[]>();
    const list = vi
      .spyOn(host.client, 'listObjects')
      .mockResolvedValueOnce([a])
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValue([a]);
    pollingList(host, 1000);
    await settle();

    await advance(1000);
    expect(list).toHaveBeenCalledTimes(2);
    await advance(10_000);
    expect(list).toHaveBeenCalledTimes(2);
    pending.resolve([a]);
    await settle();
    await advance(1000);
    expect(list).toHaveBeenCalledTimes(3);
  });

  it('polls at most every 1000 ms (Too short)', async () => {
    const host = mockHost();
    const list = vi.spyOn(host.client, 'listObjects').mockResolvedValue([a]);
    pollingList(host, 100);
    await settle();

    await advance(999);
    expect(list).toHaveBeenCalledOnce();
    await advance(1);
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('restarts the countdown after a refresh by a write (Write resets the countdown)', async () => {
    const host = mockHost();
    const list = vi.spyOn(host.client, 'listObjects').mockResolvedValue([a]);
    vi.spyOn(host.client, 'deleteObject').mockResolvedValue(null);
    const { result } = pollingList(host, 5000);
    await settle();

    await advance(3000);
    await act(() => result.current.client.deleteObject('LLMAccess', 'b'));
    expect(list).toHaveBeenCalledTimes(2);
    await advance(4999);
    expect(list).toHaveBeenCalledTimes(2);
    await advance(1);
    expect(list).toHaveBeenCalledTimes(3);
  });

  it('reschedules without fetching when the interval changes, but not for a new inline function', async () => {
    const host = mockHost();
    const list = vi.spyOn(host.client, 'listObjects').mockResolvedValue([a]);
    const { rerender } = renderHook(
      ({ interval }) => useKdpList('LLMAccess', { refetchIntervalMs: interval }),
      {
        wrapper: wrapperFor(host),
        initialProps: { interval: false as RefetchInterval<KdpObject[]> },
      },
    );
    await settle();

    rerender({ interval: 2000 });
    await settle();
    expect(list).toHaveBeenCalledOnce();
    await advance(2000);
    expect(list).toHaveBeenCalledTimes(2);

    rerender({ interval: () => 2000 });
    await advance(1500);
    rerender({ interval: () => 2000 });
    await advance(500);
    expect(list).toHaveBeenCalledTimes(3);

    rerender({ interval: false });
    await advance(10_000);
    expect(list).toHaveBeenCalledTimes(3);
  });

  it('clears its timer on unmount', async () => {
    const host = mockHost();
    const list = vi.spyOn(host.client, 'listObjects').mockResolvedValue([a]);
    const { unmount } = pollingList(host, 1000);
    await settle();

    unmount();
    expect(vi.getTimerCount()).toBe(0);
    await advance(5000);
    expect(list).toHaveBeenCalledOnce();
  });

  it('sends nothing while the document is hidden (Hidden tab)', async () => {
    const host = mockHost();
    const list = vi.spyOn(host.client, 'listObjects').mockResolvedValue([a]);
    pollingList(host, 2000);
    await settle();

    await advance(1000);
    setVisibility('hidden');
    const late = mockHost();
    const lateList = vi.spyOn(late.client, 'listObjects').mockResolvedValue([a]);
    pollingList(late, 1000);
    await settle();
    await advance(10_000);
    expect(list).toHaveBeenCalledOnce();
    expect(lateList).toHaveBeenCalledOnce();

    setVisibility('visible');
    await settle();
    expect(lateList).toHaveBeenCalledTimes(2);
  });

  it('refetches at once when shown after the deadline (Visible again after the deadline)', async () => {
    const host = mockHost();
    const list = vi.spyOn(host.client, 'listObjects').mockResolvedValue([a]);
    pollingList(host, 2000);
    await settle();

    setVisibility('hidden');
    await advance(2500);
    expect(list).toHaveBeenCalledOnce();

    setVisibility('visible');
    await settle();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('waits for the rest of the interval when shown before the deadline', async () => {
    const host = mockHost();
    const list = vi.spyOn(host.client, 'listObjects').mockResolvedValue([a]);
    pollingList(host, 2000);
    await settle();

    setVisibility('hidden');
    await advance(500);
    setVisibility('visible');
    await advance(1499);
    expect(list).toHaveBeenCalledOnce();
    await advance(1);
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('stops polling once the host closes (Disconnected)', async () => {
    const host = mockHost();
    const list = vi.spyOn(host.client, 'listObjects').mockResolvedValue([a]);
    const { result } = pollingList(host, 1000);
    await settle();

    act(() => host.close());
    await vi.waitFor(() => expect(host.client.status).toBe('disconnected'));
    await settle();
    expect(vi.getTimerCount()).toBe(0);
    await advance(5000);
    setVisibility('hidden');
    setVisibility('visible');
    await settle();
    expect(list).toHaveBeenCalledOnce();
    expect(result.current.read).toMatchObject({ status: 'success', data: [a] });
  });

  it('sends a manual refetch after the host closes (Manual refetch after disconnect)', async () => {
    const host = mockHost();
    const list = vi.spyOn(host.client, 'listObjects').mockResolvedValue([a]);
    const { result } = pollingList(host, 1000);
    await settle();

    act(() => host.close());
    await vi.waitFor(() => expect(host.client.status).toBe('disconnected'));
    list.mockRestore();
    const sent = vi.spyOn(host.client, 'listObjects');
    act(() => result.current.read.refetch());
    await settle();

    expect(sent).toHaveBeenCalledOnce();
    expect(result.current.read).toMatchObject({ status: 'error', data: [a], refreshing: false });
    expect(result.current.read.error?.code).toBe('disconnected');
    expect(vi.getTimerCount()).toBe(0);
    await advance(5000);
    expect(sent).toHaveBeenCalledOnce();
  });
});
