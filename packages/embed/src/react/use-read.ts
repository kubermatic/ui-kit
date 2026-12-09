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
import { useCallback, useContext, useEffect, useRef, useState } from 'react';

import type { KdpClient } from '../client/client.js';
import { KdpEmbedError, isKdpEmbedError } from '../protocol/errors.js';
import { KdpRegistryContext, useKdp } from './hooks.js';

/**
 * `idle` while the read is disabled, the provider has no client, or the connection ended before
 * anything loaded.
 */
export type KdpReadStatus = 'idle' | 'loading' | 'success' | 'error';

export interface KdpReadResult<T> {
  /**
   * `loading` only on the first load and after the arguments changed. A refetch keeps the status;
   * when it fails, the status becomes `error` while `data` keeps the last successful result.
   */
  status: KdpReadStatus;
  /** The last successful result for the current arguments. */
  data: T | undefined;
  /** Set while `status` is `error`. */
  error: KdpEmbedError | undefined;
  /** A refetch, or a refresh after a write, is in flight. */
  refreshing: boolean;
  /** Sends the request again; does nothing while the read is disabled. */
  refetch: () => void;
}

export type ReadKey = readonly (string | undefined)[];

/**
 * Milliseconds between the end of one request and the next poll, `false` for no polling, or a
 * function of the current data returning either.
 */
export type RefetchInterval<T> = number | false | ((data: T | undefined) => number | false);

/** Each poll is a Kube API request the Dashboard makes under the user's token. */
export const MIN_REFETCH_INTERVAL_MS = 1000;

export interface ReadOptions<T> {
  /** The kind whose writes refresh this read, or `'*'` for writes of any kind. */
  invalidatedBy: string;
  refetchIntervalMs?: RefetchInterval<T>;
  enabled?: boolean;
}

interface ReadState<T> {
  key: string;
  enabled: boolean;
  status?: 'success' | 'error';
  data?: T;
  error?: KdpEmbedError;
  refreshing: boolean;
}

export function toEmbedError(error: unknown): KdpEmbedError {
  return isKdpEmbedError(error) ? error : new KdpEmbedError('upstream', String(error));
}

/**
 * The read primitive behind the read hooks. `key` holds the arguments `fetch` depends on; the
 * request is sent again only when one of them changes by value.
 */
export function useKdpRead<T>(
  key: ReadKey,
  fetch: (client: KdpClient) => Promise<T>,
  { invalidatedBy, refetchIntervalMs = false, enabled = true }: ReadOptions<T>,
): KdpReadResult<T> {
  const { state: connection, client } = useKdp();
  const registry = useContext(KdpRegistryContext);
  const joined = JSON.stringify(key);

  const [state, setState] = useState<ReadState<T>>({ key: joined, enabled, refreshing: false });
  // Drops the previous arguments' data in the same render that changes them. Disabling keeps the
  // data for the same arguments; enabling again reports `loading` as on a first load.
  let current = state;
  if (state.key !== joined) {
    current = { key: joined, enabled, refreshing: false };
    setState(current);
  } else if (state.enabled !== enabled) {
    current = enabled
      ? { key: joined, enabled, data: state.data, refreshing: false }
      : { ...state, enabled, refreshing: false };
    setState(current);
  }

  const fetchRef = useRef(fetch);
  const intervalRef = useRef(refetchIntervalMs);
  const refetchRef = useRef<() => void>(undefined);
  const rescheduleRef = useRef<() => void>(undefined);
  const sequence = useRef(0);

  useEffect(() => {
    fetchRef.current = fetch;
    intervalRef.current = refetchIntervalMs;
  });

  useEffect(() => {
    if (!client || !enabled) return;
    let mounted = true;
    let inFlight = false;
    let data: T | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // When the next poll is due; kept while the document is hidden.
    let deadline: number | undefined;

    const hidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden';

    const stop = () => {
      clearTimeout(timer);
      timer = undefined;
      deadline = undefined;
    };

    const schedule = () => {
      stop();
      if (!mounted || client.status === 'disconnected') return;
      const setting = intervalRef.current;
      const interval = typeof setting === 'function' ? setting(data) : setting;
      if (interval === false) return;
      const delay = Math.max(interval, MIN_REFETCH_INTERVAL_MS);
      deadline = Date.now() + delay;
      if (!hidden()) timer = setTimeout(() => load(true), delay);
    };

    const load = (refresh: boolean, manual = false) => {
      stop();
      if (!manual && client.status === 'disconnected') return;
      const id = ++sequence.current;
      const latest = () => mounted && id === sequence.current;
      inFlight = true;
      if (refresh) {
        setState((prev) =>
          prev.key === joined && prev.status ? { ...prev, refreshing: true } : prev,
        );
      }
      fetchRef.current(client).then(
        (result) => {
          if (!latest()) return;
          inFlight = false;
          data = result;
          setState({
            key: joined,
            enabled: true,
            status: 'success',
            data: result,
            refreshing: false,
          });
          schedule();
        },
        (error: unknown) => {
          if (!latest()) return;
          inFlight = false;
          setState((prev) => ({
            key: joined,
            enabled: true,
            status: 'error',
            data: prev.key === joined ? prev.data : undefined,
            error: toEmbedError(error),
            refreshing: false,
          }));
          schedule();
        },
      );
    };

    const onVisibilityChange = () => {
      if (deadline === undefined) return;
      clearTimeout(timer);
      timer = undefined;
      if (hidden()) return;
      const remaining = deadline - Date.now();
      if (remaining <= 0) load(true);
      else timer = setTimeout(() => load(true), remaining);
    };

    refetchRef.current = () => load(true, true);
    rescheduleRef.current = () => {
      if (!inFlight) schedule();
    };
    load(false);
    const unregister = registry?.register(invalidatedBy, () => load(true));
    const offDisconnected = client.on('disconnected', stop);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }
    return () => {
      mounted = false;
      stop();
      refetchRef.current = undefined;
      rescheduleRef.current = undefined;
      unregister?.();
      offDisconnected();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    };
  }, [client, joined, enabled, invalidatedBy, registry]);

  // A new function each render keeps polling as it is; a new number or `false` reschedules.
  const intervalKey = typeof refetchIntervalMs === 'function' ? 'function' : refetchIntervalMs;
  useEffect(() => {
    rescheduleRef.current?.();
  }, [intervalKey]);

  const refetch = useCallback(() => refetchRef.current?.(), []);

  if (!enabled) {
    return { status: 'idle', data: current.data, error: undefined, refreshing: false, refetch };
  }
  return {
    status: current.status ?? (client && connection !== 'disconnected' ? 'loading' : 'idle'),
    data: current.data,
    error: current.error,
    refreshing: current.refreshing,
    refetch,
  };
}
