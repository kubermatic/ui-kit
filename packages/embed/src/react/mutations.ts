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
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { KdpEmbedError } from '../protocol/errors.js';
import type { KdpObject } from '../protocol/messages.js';
import { useKdp } from './hooks.js';
import { toEmbedError } from './use-read.js';
import { type KdpWrites, writesWith } from './wrap-client.js';

export type KdpWriteStatus = 'idle' | 'loading' | 'success' | 'error';

export interface KdpWriteOptions {
  /** Further kinds whose mounted reads refresh after the write, as reads of its own kind do. */
  invalidates?: readonly string[];
}

export interface KdpWriteResult<A extends unknown[], R> {
  /**
   * Performs the write. Never rejects: resolves with the result, or with `undefined` when the write
   * failed, which `status` and `error` report.
   */
  mutate: (...args: A) => Promise<R | undefined>;
  /** Performs the write like `mutate`, but resolves or rejects like the matching client method. */
  mutateAsync: (...args: A) => Promise<R>;
  /** Of the latest `mutate` or `mutateAsync` call since the last `reset`. */
  status: KdpWriteStatus;
  /** Set while `status` is `error`. */
  error: KdpEmbedError | undefined;
  /** Returns to `idle`; a write still in flight no longer changes `status`. */
  reset: () => void;
}

interface WriteState {
  status: KdpWriteStatus;
  error?: KdpEmbedError;
}

type Run<A extends unknown[], R> = (writes: KdpWrites, ...args: A) => Promise<R>;

function useKdpWrite<A extends unknown[], R>(
  invalidates: readonly string[] | undefined,
  run: Run<A, R>,
): KdpWriteResult<A, R> {
  const { client } = useKdp();
  // Keyed by value, so that an inline `invalidates` array does not rebuild the writer.
  const extraKinds = JSON.stringify(invalidates ?? []);
  const writes = useMemo(
    () => client && writesWith(client, JSON.parse(extraKinds) as string[]),
    [client, extraKinds],
  );

  const [state, setState] = useState<WriteState>({ status: 'idle' });
  const latest = useRef({ writes, run });
  const sequence = useRef(0);
  const mounted = useRef(false);

  useEffect(() => {
    latest.current = { writes, run };
  });

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const mutateAsync = useCallback((...args: A): Promise<R> => {
    const id = ++sequence.current;
    const apply = (next: WriteState) => {
      if (mounted.current && id === sequence.current) setState(next);
    };
    const { writes: target, run: write } = latest.current;
    if (!target) {
      const error = new KdpEmbedError('disconnected', 'Not connected to the Dashboard');
      apply({ status: 'error', error });
      return Promise.reject(error);
    }
    apply({ status: 'loading' });
    const promise = write(target, ...args);
    promise.then(
      () => apply({ status: 'success' }),
      (error: unknown) => apply({ status: 'error', error: toEmbedError(error) }),
    );
    return promise;
  }, []);

  const mutate = useCallback(
    (...args: A): Promise<R | undefined> => mutateAsync(...args).catch(() => undefined),
    [mutateAsync],
  );

  const reset = useCallback(() => {
    ++sequence.current;
    if (mounted.current) setState({ status: 'idle' });
  }, []);

  return { mutate, mutateAsync, status: state.status, error: state.error, reset };
}

/** Creates objects of `kind`. Mounted reads of `kind` and of `invalidates` refresh afterwards. */
export function useKdpCreate<T extends KdpObject = KdpObject>(
  kind: string,
  { invalidates }: KdpWriteOptions = {},
): KdpWriteResult<[object: T, namespace?: string], T> {
  return useKdpWrite<[object: T, namespace?: string], T>(invalidates, (writes, object, namespace) =>
    writes.createObject<T>(kind, object, namespace),
  );
}

/** Patches objects of `kind`. Mounted reads of `kind` and of `invalidates` refresh afterwards. */
export function useKdpPatch<T extends KdpObject = KdpObject>(
  kind: string,
  { invalidates }: KdpWriteOptions = {},
): KdpWriteResult<[name: string, patch: unknown, namespace?: string], T> {
  return useKdpWrite<[name: string, patch: unknown, namespace?: string], T>(
    invalidates,
    (writes, name, patch, namespace) => writes.patchObject<T>(kind, name, patch, namespace),
  );
}

/** Deletes objects of `kind`. Mounted reads of `kind` and of `invalidates` refresh afterwards. */
export function useKdpDelete(
  kind: string,
  { invalidates }: KdpWriteOptions = {},
): KdpWriteResult<[name: string, namespace?: string], null> {
  return useKdpWrite<[name: string, namespace?: string], null>(
    invalidates,
    (writes, name, namespace) => writes.deleteObject(kind, name, namespace),
  );
}
