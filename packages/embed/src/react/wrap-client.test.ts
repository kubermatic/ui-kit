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

import { afterEach, describe, expect, it, vi } from 'vitest';

import type { KdpClient } from '../client/client.js';
import { KdpEmbedError } from '../protocol/errors.js';
import type { KdpObject } from '../protocol/messages.js';
import { type MockHost, type MockHostOptions, createMockHost } from '../testing/mock-host.js';
import { wrapClient, writesWith } from './wrap-client.js';

const a: KdpObject = { metadata: { name: 'a', namespace: 'default' }, spec: { model: 'm' } };
const b: KdpObject = { metadata: { name: 'b', namespace: 'default' } };

let host: MockHost;
let invalidate: ReturnType<typeof vi.fn<(kinds: readonly string[]) => void>>;

function wrapped(options: MockHostOptions = {}): KdpClient {
  host = createMockHost({ objects: { LLMAccess: [a], Prompt: [] }, ...options });
  invalidate = vi.fn();
  return wrapClient(host.client, invalidate);
}

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => {
      throw new Error('expected a rejection');
    },
    (error: unknown) => error,
  );
}

afterEach(() => host.close());

describe('wrapClient', () => {
  it('invalidates the kind after a write and passes the identical result and error through', async () => {
    host = createMockHost();
    const result = { metadata: { name: 'x' } };
    const failure = new KdpEmbedError('conflict');
    const inner = {
      createObject: vi.fn().mockResolvedValue(result),
      patchObject: vi.fn().mockResolvedValue(result),
      deleteObject: vi.fn().mockRejectedValue(failure),
    } as unknown as KdpClient;
    const spy = vi.fn();
    const client = wrapClient(inner, spy);

    await expect(client.createObject('LLMAccess', b)).resolves.toBe(result);
    await expect(client.patchObject('LLMAccess', 'a', {})).resolves.toBe(result);
    await expect(client.deleteObject('LLMAccess', 'a')).rejects.toBe(failure);
    expect(spy.mock.calls).toEqual([[['LLMAccess']], [['LLMAccess']], [['LLMAccess']]]);
  });

  it.each(['timeout', 'forbidden'])(
    'invalidates after a write rejected with %s and passes the error through',
    async (code) => {
      const client = wrapped({ fail: { deleteObject: code } });

      const error = await rejection(client.deleteObject('LLMAccess', 'a', 'default'));

      expect(error).toBeInstanceOf(KdpEmbedError);
      expect((error as KdpEmbedError).code).toBe(code);
      expect(invalidate).toHaveBeenCalledExactlyOnceWith(['LLMAccess']);
    },
  );

  it('does not invalidate after a boundary refusal', async () => {
    const client = wrapped({ fail: { patchObject: 'not-consented' } });

    const error = await rejection(client.patchObject('LLMAccess', 'a', {}, 'default'));

    expect((error as KdpEmbedError).code).toBe('not-consented');
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('invalidates after a rejection that is not a KdpEmbedError', async () => {
    const failure = new TypeError('boom');
    const inner = { deleteObject: vi.fn().mockRejectedValue(failure) } as unknown as KdpClient;
    const spy = vi.fn();

    await expect(wrapClient(inner, spy).deleteObject('LLMAccess', 'a')).rejects.toBe(failure);
    expect(spy).toHaveBeenCalledExactlyOnceWith(['LLMAccess']);
  });

  it('does not invalidate on reads', async () => {
    const client = wrapped({ related: {}, fieldOptions: { LLMAccess: { 'spec.model': [] } } });

    await client.listObjects('LLMAccess');
    await client.getObject('LLMAccess', 'a', 'default');
    await client.getRelated('LLMAccess', 'a', 'secret', 'default');
    await client.getFieldOptions('LLMAccess', 'spec.model');
    await client.can('get', 'LLMAccess');

    expect(invalidate).not.toHaveBeenCalled();
  });

  it('forwards reads and members with live status and context', async () => {
    const client = wrapped();

    expect(await client.listObjects('LLMAccess')).toEqual([a]);
    expect(await client.getObject('LLMAccess', 'a', 'default')).toEqual(a);
    expect(await client.can('delete', 'LLMAccess')).toBe(true);
    expect(client.hostProtocolVersion).toBe(host.client.hostProtocolVersion);

    const theme = new Promise((resolve) => client.on('theme', resolve));
    host.notifyTheme('dark');
    expect(await theme).toBe('dark');
    expect(client.context.theme).toBe('dark');

    expect(client.status).toBe('connected');
    client.close();
    expect(host.client.status).toBe('disconnected');
    expect(client.status).toBe('disconnected');
  });
});

describe('writesWith', () => {
  it('returns an unwrapped client as is', () => {
    host = createMockHost();
    expect(writesWith(host.client, ['Prompt'])).toBe(host.client);
  });
});
