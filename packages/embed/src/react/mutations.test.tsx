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

import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';

import { connect } from '../client/connect.js';
import { KdpEmbedError } from '../protocol/errors.js';
import type { KdpObject } from '../protocol/messages.js';
import { type MockHost, type MockHostOptions, createMockHost } from '../testing/mock-host.js';
import { KdpProvider } from './provider.js';
import { useKdpCreate, useKdpDelete, useKdpPatch } from './mutations.js';
import { useKdpList, useKdpRelated } from './queries.js';

vi.mock('../client/connect.js', () => ({ connect: vi.fn() }));

interface LLMAccess extends KdpObject {
  spec: { model: string };
}

const a: LLMAccess = { metadata: { name: 'a', namespace: 'default' }, spec: { model: 'llama' } };
const b: LLMAccess = { metadata: { name: 'b', namespace: 'default' }, spec: { model: 'llama' } };
const prompt: KdpObject = { metadata: { name: 'p', namespace: 'default' } };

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

/** Fails if `run` leaves a rejection unhandled, which a fire-and-forget `mutate` must not. */
async function withoutUnhandledRejection(run: () => Promise<void>) {
  const unhandled = vi.fn();
  process.on('unhandledRejection', unhandled);
  try {
    await run();
    // Node reports unhandled rejections once the microtask queue drains after a macrotask.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(unhandled).not.toHaveBeenCalled();
  } finally {
    process.off('unhandledRejection', unhandled);
  }
}

function Names({ kind }: { kind: string }) {
  const { data } = useKdpList(kind);
  return <p data-testid={kind}>{data?.map((object) => object.metadata.name).join(',')}</p>;
}

beforeEach(() => {
  hosts = [];
});

afterEach(() => {
  for (const host of hosts) host.close();
  vi.restoreAllMocks();
});

describe('write hooks', () => {
  it('reports loading, then success (Successful delete)', async () => {
    const host = mockHost({ objects: { LLMAccess: [a, b] } });
    const { result } = renderHook(() => useKdpDelete('LLMAccess'), { wrapper: wrapperFor(host) });
    expect(result.current).toMatchObject({ status: 'idle', error: undefined });

    let done!: Promise<null | undefined>;
    act(() => {
      done = result.current.mutate('a', 'default');
    });
    expect(result.current.status).toBe('loading');
    await act(async () => expect(await done).toBeNull());
    expect(result.current.status).toBe('success');
    expect(host.objects.LLMAccess).toEqual([b]);

    act(() => result.current.reset());
    expect(result.current.status).toBe('idle');
  });

  it('creates and patches with the client arguments', async () => {
    const host = mockHost({ objects: { LLMAccess: [a] } });
    const { result } = renderHook(
      () => ({ create: useKdpCreate<LLMAccess>('LLMAccess'), patch: useKdpPatch('LLMAccess') }),
      { wrapper: wrapperFor(host) },
    );
    expectTypeOf(result.current.create.mutate).returns.toEqualTypeOf<
      Promise<LLMAccess | undefined>
    >();
    expectTypeOf(result.current.create.mutateAsync).returns.toEqualTypeOf<Promise<LLMAccess>>();

    await act(() => result.current.create.mutate(b));
    await act(() => result.current.patch.mutate('a', { spec: { model: 'mistral' } }, 'default'));
    expect(result.current.create.status).toBe('success');
    expect(result.current.patch.status).toBe('success');
    expect(host.objects.LLMAccess).toEqual([
      { ...a, spec: { model: 'mistral' } },
      { ...b, apiVersion: 'v1', kind: 'LLMAccess' },
    ]);
  });

  it('resolves undefined and reports a refused write without refreshing reads (Refused write)', async () => {
    const host = mockHost({
      objects: { LLMAccess: [a] },
      related: { 'LLMAccess/a/secret': [] },
      fail: { patchObject: 'not-consented' },
    });
    const list = vi.spyOn(host.client, 'listObjects');
    const related = vi.spyOn(host.client, 'getRelated');
    const { result } = renderHook(
      () => ({
        patch: useKdpPatch('LLMAccess'),
        list: useKdpList('LLMAccess'),
        related: useKdpRelated('LLMAccess', 'a', 'secret', { namespace: 'default' }),
      }),
      { wrapper: wrapperFor(host) },
    );
    await waitFor(() => expect(result.current.related.status).toBe('success'));
    await waitFor(() => expect(result.current.list.status).toBe('success'));

    await withoutUnhandledRejection(async () => {
      act(() => void result.current.patch.mutate('a', {}, 'default'));
      await waitFor(() => expect(result.current.patch.status).toBe('error'));
    });
    expect(result.current.patch.error).toBeInstanceOf(KdpEmbedError);
    expect(result.current.patch.error).toMatchObject({ code: 'not-consented' });
    let outcome: unknown = 'pending';
    await act(async () => {
      outcome = await result.current.patch.mutate('a', {}, 'default');
    });
    expect(outcome).toBeUndefined();
    // A later read proves that no refresh was queued before it.
    await act(() => host.client.getObject('LLMAccess', 'a', 'default'));
    expect(list).toHaveBeenCalledOnce();
    expect(related).toHaveBeenCalledOnce();
  });

  it('rejects mutateAsync and reports the failure (Awaiting a failure)', async () => {
    const host = mockHost({ objects: { LLMAccess: [a] }, fail: { patchObject: 'forbidden' } });
    const { result } = renderHook(() => useKdpPatch('LLMAccess'), { wrapper: wrapperFor(host) });

    let error: unknown;
    await act(() =>
      result.current.mutateAsync('a', {}, 'default').catch((e: unknown) => (error = e)),
    );
    expect(error).toBeInstanceOf(KdpEmbedError);
    expect(error).toMatchObject({ code: 'forbidden' });
    expect(result.current.status).toBe('error');
    expect(result.current.error).toBe(error);
  });

  it('refreshes a list in another component (Delete refreshes the list)', async () => {
    const host = mockHost({ objects: { LLMAccess: [a, b] } });
    function DeleteA() {
      const { mutate } = useKdpDelete('LLMAccess');
      return <button onClick={() => void mutate('a', 'default')}>delete</button>;
    }
    render(
      <KdpProvider client={host.client}>
        <Names kind="LLMAccess" />
        <DeleteA />
      </KdpProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('LLMAccess')).toHaveTextContent('a,b'));

    act(() => screen.getByRole('button').click());
    await waitFor(() => expect(screen.getByTestId('LLMAccess')).toHaveTextContent(/^b$/));
  });

  it('refreshes reads after the writer unmounted (Writer unmounted)', async () => {
    const host = mockHost({ objects: { LLMAccess: [a] } });
    const original = host.client.patchObject.bind(host.client);
    const response = deferred<void>();
    vi.spyOn(host.client, 'patchObject').mockImplementation(async (...args) => {
      await response.promise;
      return original(...args);
    });
    const list = vi.spyOn(host.client, 'listObjects');
    const errors = vi.spyOn(console, 'error');

    function Dialog() {
      const { mutate } = useKdpPatch('LLMAccess');
      return (
        <button onClick={() => void mutate('a', { spec: { model: 'mistral' } }, 'default')}>
          save
        </button>
      );
    }
    function Page({ dialog }: { dialog: boolean }) {
      return (
        <KdpProvider client={host.client}>
          <Names kind="LLMAccess" />
          {dialog && <Dialog />}
        </KdpProvider>
      );
    }
    const { rerender } = render(<Page dialog />);
    await waitFor(() => expect(list).toHaveBeenCalledOnce());

    act(() => screen.getByRole('button').click());
    rerender(<Page dialog={false} />);
    act(() => response.resolve());

    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
    expect(host.objects.LLMAccess?.[0]?.spec).toEqual({ model: 'mistral' });
    expect(errors).not.toHaveBeenCalled();
  });

  it('refreshes the kinds in `invalidates` too (Write with side effects)', async () => {
    const host = mockHost({ objects: { LLMAccess: [], Prompt: [prompt], Secret: [] } });
    const list = vi.spyOn(host.client, 'listObjects');
    const { result } = renderHook(
      () => ({
        create: useKdpCreate('LLMAccess', { invalidates: ['Prompt'] }),
        accesses: useKdpList('LLMAccess'),
        prompts: useKdpList('Prompt'),
        secrets: useKdpList('Secret'),
      }),
      { wrapper: wrapperFor(host) },
    );
    await waitFor(() => expect(result.current.secrets.status).toBe('success'));
    await waitFor(() => expect(result.current.prompts.status).toBe('success'));
    await waitFor(() => expect(result.current.accesses.status).toBe('success'));
    const { mutate, mutateAsync } = result.current.create;

    await act(() => result.current.create.mutate(a));
    await waitFor(() => expect(result.current.accesses.data).toHaveLength(1));
    await waitFor(() => expect(list.mock.calls.filter(([k]) => k === 'Prompt')).toHaveLength(2));
    expect(list.mock.calls.filter(([kind]) => kind === 'Secret')).toHaveLength(1);
    expect(result.current.create.mutate).toBe(mutate);
    expect(result.current.create.mutateAsync).toBe(mutateAsync);
  });

  it('reflects the latest of overlapping calls (Overlapping writes)', async () => {
    const host = mockHost({ objects: { LLMAccess: [a] } });
    const first = deferred<null>();
    vi.spyOn(host.client, 'deleteObject')
      .mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce(null);
    const { result } = renderHook(() => useKdpDelete('LLMAccess'), { wrapper: wrapperFor(host) });

    let pending!: Promise<null | undefined>;
    act(() => {
      pending = result.current.mutate('a', 'default');
    });
    await act(() => result.current.mutate('b', 'default'));
    expect(result.current.status).toBe('success');

    await act(async () => {
      first.reject(new KdpEmbedError('conflict'));
      expect(await pending).toBeUndefined();
    });
    expect(result.current.status).toBe('success');
    expect(result.current.error).toBeUndefined();
  });

  it('ignores a call in flight after reset', async () => {
    const host = mockHost({ objects: { LLMAccess: [a] } });
    const response = deferred<null>();
    vi.spyOn(host.client, 'deleteObject').mockReturnValueOnce(response.promise);
    const { result } = renderHook(() => useKdpDelete('LLMAccess'), { wrapper: wrapperFor(host) });

    let pending!: Promise<null | undefined>;
    act(() => {
      pending = result.current.mutate('a', 'default');
    });
    act(() => result.current.reset());
    await act(async () => {
      response.resolve(null);
      expect(await pending).toBeNull();
    });
    expect(result.current.status).toBe('idle');
  });

  it('reports `disconnected` without a client (No client)', async () => {
    vi.mocked(connect).mockReturnValue(new Promise(() => {}));
    const { result } = renderHook(() => useKdpDelete('LLMAccess'), {
      wrapper: ({ children }) => (
        <KdpProvider options={{ expectedOrigins: ['https://kdp.example.com'] }}>
          {children}
        </KdpProvider>
      ),
    });

    await withoutUnhandledRejection(async () => {
      act(() => void result.current.mutate('a', 'default'));
      await waitFor(() => expect(result.current.status).toBe('error'));
    });
    expect(result.current.error).toMatchObject({ code: 'disconnected' });
    let outcome: unknown = 'pending';
    await act(async () => {
      outcome = await result.current.mutate('a', 'default');
    });
    expect(outcome).toBeUndefined();

    act(() => result.current.reset());
    let error: unknown;
    await act(() => result.current.mutateAsync('a', 'default').catch((e: unknown) => (error = e)));
    expect(error).toBeInstanceOf(KdpEmbedError);
    expect(error).toMatchObject({ code: 'disconnected' });
    expect(result.current.status).toBe('error');
    expect(result.current.error).toBe(error);
  });
});
