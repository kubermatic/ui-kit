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

import { describe, expect, expectTypeOf, it } from 'vitest';

import type {
  ConnectOptions,
  ConnectOutcome,
  FieldOption,
  KdpClient,
  KdpEmbedError,
  KdpObject,
  Theme,
} from '@kubermatic/embed';
import * as react from '@kubermatic/embed/react';
import type {
  KdpConnection,
  KdpPollingReadOptions,
  KdpProviderProps,
  KdpReadOptions,
  KdpReadResult,
  KdpReadStatus,
  KdpState,
  KdpWriteOptions,
  KdpWriteResult,
  KdpWriteStatus,
  RefetchInterval,
} from '@kubermatic/embed/react';

interface LLMAccess extends KdpObject {
  spec: { llmModels: { id: string }[] };
}

describe('@kubermatic/embed/react', () => {
  it('exports the provider and hooks', () => {
    expect(Object.keys(react).sort()).toEqual([
      'KdpProvider',
      'useKdp',
      'useKdpCan',
      'useKdpCreate',
      'useKdpDelete',
      'useKdpFieldOptions',
      'useKdpList',
      'useKdpObject',
      'useKdpPatch',
      'useKdpRelated',
      'useKdpTheme',
    ]);
  });

  it('exports the binding types', () => {
    expectTypeOf<KdpState>().toEqualTypeOf<
      'connecting' | 'disconnected' | ConnectOutcome['status']
    >();
    expectTypeOf<KdpConnection['client']>().toEqualTypeOf<KdpClient | undefined>();
    expectTypeOf<Extract<KdpConnection, { state: 'version-mismatch' }>['outcome']>().toEqualTypeOf<
      Extract<ConnectOutcome, { status: 'version-mismatch' }>
    >();
    expectTypeOf<KdpProviderProps['options']>().toEqualTypeOf<ConnectOptions | undefined>();
    expectTypeOf(react.useKdpTheme).returns.toEqualTypeOf<Theme | undefined>();
  });

  it('exports the read hook types', () => {
    expectTypeOf<KdpReadStatus>().toEqualTypeOf<'idle' | 'loading' | 'success' | 'error'>();
    expectTypeOf<KdpReadResult<LLMAccess>['data']>().toEqualTypeOf<LLMAccess | undefined>();
    expectTypeOf<KdpReadResult<LLMAccess>['error']>().toEqualTypeOf<KdpEmbedError | undefined>();
    expectTypeOf<KdpReadOptions['namespace']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<KdpPollingReadOptions<LLMAccess>['refetchIntervalMs']>().toEqualTypeOf<
      RefetchInterval<LLMAccess> | undefined
    >();
    expectTypeOf(react.useKdpList<LLMAccess>).returns.toEqualTypeOf<KdpReadResult<LLMAccess[]>>();
    expectTypeOf(react.useKdpObject<LLMAccess>).returns.toEqualTypeOf<KdpReadResult<LLMAccess>>();
    expectTypeOf(react.useKdpRelated<LLMAccess>).returns.toEqualTypeOf<
      KdpReadResult<LLMAccess[]>
    >();
    expectTypeOf(react.useKdpFieldOptions).returns.toEqualTypeOf<KdpReadResult<FieldOption[]>>();
    expectTypeOf(react.useKdpCan).returns.toEqualTypeOf<KdpReadResult<boolean>>();
  });

  it('exports the write hook types', () => {
    expectTypeOf<KdpWriteStatus>().toEqualTypeOf<'idle' | 'loading' | 'success' | 'error'>();
    expectTypeOf<KdpWriteOptions['invalidates']>().toEqualTypeOf<readonly string[] | undefined>();
    expectTypeOf<KdpWriteResult<[name: string], null>['error']>().toEqualTypeOf<
      KdpEmbedError | undefined
    >();
    expectTypeOf(react.useKdpCreate<LLMAccess>)
      .returns.toHaveProperty('mutate')
      .toEqualTypeOf<(object: LLMAccess, namespace?: string) => Promise<LLMAccess | undefined>>();
    expectTypeOf(react.useKdpCreate<LLMAccess>)
      .returns.toHaveProperty('mutateAsync')
      .toEqualTypeOf<(object: LLMAccess, namespace?: string) => Promise<LLMAccess>>();
    expectTypeOf(react.useKdpPatch<LLMAccess>)
      .returns.toHaveProperty('mutate')
      .toEqualTypeOf<
        (name: string, patch: unknown, namespace?: string) => Promise<LLMAccess | undefined>
      >();
    expectTypeOf(react.useKdpPatch<LLMAccess>)
      .returns.toHaveProperty('mutateAsync')
      .toEqualTypeOf<(name: string, patch: unknown, namespace?: string) => Promise<LLMAccess>>();
    expectTypeOf(react.useKdpDelete)
      .returns.toHaveProperty('mutate')
      .toEqualTypeOf<(name: string, namespace?: string) => Promise<null | undefined>>();
    expectTypeOf(react.useKdpDelete)
      .returns.toHaveProperty('mutateAsync')
      .toEqualTypeOf<(name: string, namespace?: string) => Promise<null>>();
  });
});
