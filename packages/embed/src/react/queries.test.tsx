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

import { act, render, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';

import type { FieldOption, KdpObject } from '../protocol/messages.js';
import { type MockHost, type MockHostOptions, createMockHost } from '../testing/mock-host.js';
import { useKdp } from './hooks.js';
import { KdpProvider } from './provider.js';
import {
  type KdpReadResult,
  useKdpCan,
  useKdpFieldOptions,
  useKdpList,
  useKdpObject,
  useKdpRelated,
} from './queries.js';

interface LLMAccess extends KdpObject {
  spec: { model: string };
}

const a: LLMAccess = { metadata: { name: 'a', namespace: 'default' }, spec: { model: 'llama' } };
const secret: KdpObject = {
  apiVersion: 'v1',
  kind: 'Secret',
  metadata: { name: 'a-key', namespace: 'default' },
};
const model: FieldOption = { value: 'llama-3', label: 'Llama 3' };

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

beforeEach(() => {
  hosts = [];
});

afterEach(() => {
  for (const host of hosts) host.close();
  vi.restoreAllMocks();
});

describe('read hooks', () => {
  const seeded: MockHostOptions = {
    objects: { LLMAccess: [a], Secret: [secret] },
    related: { 'LLMAccess/a/secret': [secret] },
    fieldOptions: { LLMAccess: { 'spec.model': [model] } },
  };

  it.each([
    ['useKdpList', () => useKdpList('LLMAccess'), 'listObjects', ['LLMAccess', undefined], [a]],
    [
      'useKdpList',
      () => useKdpList('LLMAccess', { namespace: 'default' }),
      'listObjects',
      ['LLMAccess', 'default'],
      [a],
    ],
    [
      'useKdpObject',
      () => useKdpObject('LLMAccess', 'a', { namespace: 'default' }),
      'getObject',
      ['LLMAccess', 'a', 'default'],
      a,
    ],
    [
      'useKdpRelated',
      () => useKdpRelated('LLMAccess', 'a', 'secret', { namespace: 'default' }),
      'getRelated',
      ['LLMAccess', 'a', 'secret', 'default'],
      [secret],
    ],
    [
      'useKdpFieldOptions',
      () => useKdpFieldOptions('LLMAccess', 'spec.model', { namespace: 'default' }),
      'getFieldOptions',
      ['LLMAccess', 'spec.model', 'default'],
      [model],
    ],
    [
      'useKdpCan',
      () => useKdpCan('delete', 'LLMAccess'),
      'can',
      ['delete', 'LLMAccess', undefined],
      true,
    ],
  ] as const)('%s calls %s', async (_, hook, method, args, data) => {
    const host = mockHost(seeded);
    const spy = vi.spyOn(host.client, method);
    const { result } = renderHook<KdpReadResult<unknown>, unknown>(hook, {
      wrapper: wrapperFor(host),
    });

    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(result.current.data).toEqual(data);
    expect(spy).toHaveBeenCalledExactlyOnceWith(...args);
  });

  it('sends no namespace when none is given', async () => {
    const checks: unknown[] = [];
    const host = mockHost({ ...seeded, can: (check) => checks.push(check) > 0 });
    const { result } = renderHook(() => useKdpCan('delete', 'LLMAccess'), {
      wrapper: wrapperFor(host),
    });

    await waitFor(() => expect(result.current.data).toBe(true));
    expect(checks).toStrictEqual([{ verb: 'delete', kind: 'LLMAccess' }]);
  });

  it('types the result after the type parameter (Typed result)', () => {
    const host = mockHost();
    const { result } = renderHook(
      () => ({
        object: useKdpObject<LLMAccess>('LLMAccess', 'a', { namespace: 'default' }),
        list: useKdpList<LLMAccess>('LLMAccess'),
        related: useKdpRelated<LLMAccess>('LLMAccess', 'a', 'secret'),
        options: useKdpFieldOptions('LLMAccess', 'spec.model'),
        can: useKdpCan('delete', 'LLMAccess'),
      }),
      { wrapper: wrapperFor(host) },
    );

    expectTypeOf(result.current.object.data).toEqualTypeOf<LLMAccess | undefined>();
    expectTypeOf(result.current.list.data).toEqualTypeOf<LLMAccess[] | undefined>();
    expectTypeOf(result.current.related.data).toEqualTypeOf<LLMAccess[] | undefined>();
    expectTypeOf(result.current.options.data).toEqualTypeOf<FieldOption[] | undefined>();
    expectTypeOf(result.current.can.data).toEqualTypeOf<boolean | undefined>();
    expectTypeOf(result.current.can.status).toEqualTypeOf<
      'idle' | 'loading' | 'success' | 'error'
    >();
  });

  it('asks the host once per component (Two components ask the same question)', async () => {
    const host = mockHost(seeded);
    const can = vi.spyOn(host.client, 'can');
    function Delete() {
      const { data } = useKdpCan('delete', 'LLMAccess');
      return <p>{String(data)}</p>;
    }

    const { findAllByText } = render(
      <KdpProvider client={host.client}>
        <Delete />
        <Delete />
      </KdpProvider>,
    );

    expect(await findAllByText('true')).toHaveLength(2);
    expect(can).toHaveBeenCalledTimes(2);
  });

  it('refetches related objects after a write to another kind', async () => {
    const host = mockHost(seeded);
    const related = vi.spyOn(host.client, 'getRelated');
    const list = vi.spyOn(host.client, 'listObjects');
    const { result } = renderHook(
      () => ({
        related: useKdpRelated('LLMAccess', 'a', 'secret', { namespace: 'default' }),
        list: useKdpList('LLMAccess'),
        client: useKdp().client!,
      }),
      { wrapper: wrapperFor(host) },
    );
    await waitFor(() => expect(result.current.related.status).toBe('success'));
    await waitFor(() => expect(result.current.list.status).toBe('success'));

    await act(() => result.current.client.deleteObject('Secret', 'a-key', 'default'));
    await waitFor(() => expect(related).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.related.refreshing).toBe(false));
    expect(list).toHaveBeenCalledOnce();
  });

  it.each([
    ['useKdpList', () => useKdpList('LLMAccess', { refetchIntervalMs: 1000 }), 'listObjects'],
    [
      'useKdpObject',
      () => useKdpObject('LLMAccess', 'a', { namespace: 'default', refetchIntervalMs: 1000 }),
      'getObject',
    ],
    [
      'useKdpRelated',
      () => useKdpRelated('LLMAccess', 'a', 'secret', { refetchIntervalMs: () => 1000 }),
      'getRelated',
    ],
  ] as const)('%s polls with refetchIntervalMs', async (_, hook, method) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    try {
      const host = mockHost(seeded);
      const spy = vi.spyOn(host.client, method).mockResolvedValue([] as never);
      renderHook<KdpReadResult<unknown>, unknown>(hook, { wrapper: wrapperFor(host) });
      await act(async () => {});

      await act(() => vi.advanceTimersByTimeAsync(1000));
      expect(spy).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('offers polling only on the object reads', () => {
    type Keys<F extends (...args: never[]) => unknown, I extends number> = keyof NonNullable<
      Parameters<F>[I]
    >;
    expectTypeOf<Keys<typeof useKdpFieldOptions, 2>>().toEqualTypeOf<'namespace' | 'enabled'>();
    expectTypeOf<Keys<typeof useKdpCan, 2>>().toEqualTypeOf<'namespace' | 'enabled'>();
    expectTypeOf<Keys<typeof useKdpList, 1>>().toEqualTypeOf<
      'namespace' | 'refetchIntervalMs' | 'enabled'
    >();
  });

  it('accepts enabled on every read hook', () => {
    type Enabled<F extends (...args: never[]) => unknown, I extends number> = NonNullable<
      Parameters<F>[I]
    >['enabled'];
    expectTypeOf<Enabled<typeof useKdpList, 1>>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<Enabled<typeof useKdpObject, 2>>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<Enabled<typeof useKdpRelated, 3>>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<Enabled<typeof useKdpFieldOptions, 2>>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<Enabled<typeof useKdpCan, 2>>().toEqualTypeOf<boolean | undefined>();
  });
});
