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
import type { EmbedVerb, FieldOption, KdpObject } from '../protocol/messages.js';
import { ANY_KIND } from './registry.js';
import { type KdpReadResult, type RefetchInterval, useKdpRead } from './use-read.js';

export type { KdpReadResult, KdpReadStatus, RefetchInterval } from './use-read.js';

export interface KdpReadOptions {
  /** Omitted when not set; the Dashboard decides what that means. */
  namespace?: string;
  /** While `false` the hook reports `idle` and sends nothing. Defaults to `true`. */
  enabled?: boolean;
}

export interface KdpPollingReadOptions<T> extends KdpReadOptions {
  /**
   * Refetches this long after each request settled; at least 1000 ms. A function gets the current
   * data, e.g. to stop with `false` once an object is ready. Pauses while the page is hidden.
   */
  refetchIntervalMs?: RefetchInterval<T>;
}

/** The objects of `kind`. Refreshes after writes of `kind`. */
export function useKdpList<T extends KdpObject = KdpObject>(
  kind: string,
  { namespace, refetchIntervalMs, enabled }: KdpPollingReadOptions<T[]> = {},
): KdpReadResult<T[]> {
  return useKdpRead(['list', kind, namespace], (client) => client.listObjects<T>(kind, namespace), {
    invalidatedBy: kind,
    refetchIntervalMs,
    enabled,
  });
}

/** The object `name` of `kind`. Refreshes after writes of `kind`. */
export function useKdpObject<T extends KdpObject = KdpObject>(
  kind: string,
  name: string,
  { namespace, refetchIntervalMs, enabled }: KdpPollingReadOptions<T> = {},
): KdpReadResult<T> {
  return useKdpRead(
    ['object', kind, name, namespace],
    (client) => client.getObject<T>(kind, name, namespace),
    { invalidatedBy: kind, refetchIntervalMs, enabled },
  );
}

/** The objects related to `name` of `kind` through `identifier`. Refreshes after every write. */
export function useKdpRelated<T extends KdpObject = KdpObject>(
  kind: string,
  name: string,
  identifier: string,
  { namespace, refetchIntervalMs, enabled }: KdpPollingReadOptions<T[]> = {},
): KdpReadResult<T[]> {
  return useKdpRead(
    ['related', kind, name, identifier, namespace],
    (client) => client.getRelated<T>(kind, name, identifier, namespace),
    { invalidatedBy: ANY_KIND, refetchIntervalMs, enabled },
  );
}

/** The choices for `field` of `kind`. Refreshes after every write. */
export function useKdpFieldOptions(
  kind: string,
  field: string,
  { namespace, enabled }: KdpReadOptions = {},
): KdpReadResult<FieldOption[]> {
  return useKdpRead(
    ['fieldOptions', kind, field, namespace],
    (client) => client.getFieldOptions(kind, field, namespace),
    { invalidatedBy: ANY_KIND, enabled },
  );
}

/** Whether the user may `verb` objects of `kind`. Asks the Dashboard on every load. */
export function useKdpCan(
  verb: EmbedVerb,
  kind: string,
  { namespace, enabled }: KdpReadOptions = {},
): KdpReadResult<boolean> {
  return useKdpRead(['can', verb, kind, namespace], (client) => client.can(verb, kind, namespace), {
    invalidatedBy: kind,
    enabled,
  });
}
