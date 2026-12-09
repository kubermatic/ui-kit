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
import type { KdpClient } from '../client/client.js';
import { isKdpEmbedError } from '../protocol/errors.js';
import type { KdpObject } from '../protocol/messages.js';

export type KdpWrites = Pick<KdpClient, 'createObject' | 'patchObject' | 'deleteObject'>;

type WritesWith = (extraKinds: readonly string[]) => KdpWrites;

// Keeps the extra-kinds entry point off the public `KdpClient` type.
const writers = new WeakMap<KdpClient, WritesWith>();

/**
 * Wraps `client` so that every settled create, patch and delete calls `invalidate` with its kind,
 * unless the Dashboard refused it at the boundary, in which case nothing changed.
 */
export function wrapClient(
  client: KdpClient,
  invalidate: (kinds: readonly string[]) => void,
): KdpClient {
  const settle = <R>(promise: Promise<R>, kinds: readonly string[]): Promise<R> =>
    promise.then(
      (result) => {
        invalidate(kinds);
        return result;
      },
      (error: unknown) => {
        if (!(isKdpEmbedError(error) && error.kind === 'boundary')) invalidate(kinds);
        throw error;
      },
    );

  const writes: WritesWith = (extraKinds) => ({
    createObject<T extends KdpObject = KdpObject>(kind: string, object: T, namespace?: string) {
      return settle(client.createObject<T>(kind, object, namespace), [kind, ...extraKinds]);
    },
    patchObject<T extends KdpObject = KdpObject>(
      kind: string,
      name: string,
      patch: unknown,
      namespace?: string,
    ) {
      return settle(client.patchObject<T>(kind, name, patch, namespace), [kind, ...extraKinds]);
    },
    deleteObject(kind, name, namespace) {
      return settle(client.deleteObject(kind, name, namespace), [kind, ...extraKinds]);
    },
  });

  const wrapped: KdpClient = {
    get status() {
      return client.status;
    },
    get context() {
      return client.context;
    },
    get hostProtocolVersion() {
      return client.hostProtocolVersion;
    },
    listObjects<T extends KdpObject = KdpObject>(kind: string, namespace?: string) {
      return client.listObjects<T>(kind, namespace);
    },
    getObject<T extends KdpObject = KdpObject>(kind: string, name: string, namespace?: string) {
      return client.getObject<T>(kind, name, namespace);
    },
    ...writes([]),
    getRelated<T extends KdpObject = KdpObject>(
      kind: string,
      name: string,
      identifier: string,
      namespace?: string,
    ) {
      return client.getRelated<T>(kind, name, identifier, namespace);
    },
    getFieldOptions: (kind, field, namespace) => client.getFieldOptions(kind, field, namespace),
    can: (verb, kind, namespace) => client.can(verb, kind, namespace),
    on: (event, listener) => client.on(event, listener),
    close: () => client.close(),
  };
  writers.set(wrapped, writes);
  return wrapped;
}

/**
 * The write methods of a client from `wrapClient`, also invalidating `extraKinds`. A client that
 * was not wrapped is returned as is.
 */
export function writesWith(client: KdpClient, extraKinds: readonly string[]): KdpWrites {
  return writers.get(client)?.(extraKinds) ?? client;
}
