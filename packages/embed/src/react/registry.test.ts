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

import { describe, expect, it, vi } from 'vitest';

import { ANY_KIND, createRegistry } from './registry.js';

describe('createRegistry', () => {
  it('refreshes the kind and every any-write registration once per invalidate', () => {
    const registry = createRegistry();
    const list = vi.fn();
    const object = vi.fn();
    const related = vi.fn();
    const other = vi.fn();
    registry.register('LLMAccess', list);
    registry.register('LLMAccess', object);
    registry.register(ANY_KIND, related);
    registry.register('Prompt', other);

    registry.invalidate(['LLMAccess']);

    expect(list).toHaveBeenCalledOnce();
    expect(object).toHaveBeenCalledOnce();
    expect(related).toHaveBeenCalledOnce();
    expect(other).not.toHaveBeenCalled();
  });

  it('refreshes every listed kind once, and any-write registrations for any kind list', () => {
    const registry = createRegistry();
    const access = vi.fn();
    const prompt = vi.fn();
    const shared = vi.fn();
    const related = vi.fn();
    registry.register('LLMAccess', access);
    registry.register('Prompt', prompt);
    registry.register('LLMAccess', shared);
    registry.register('Prompt', shared);
    registry.register(ANY_KIND, shared);
    registry.register(ANY_KIND, related);

    registry.invalidate(['LLMAccess', 'Prompt', 'LLMAccess']);

    expect(access).toHaveBeenCalledOnce();
    expect(prompt).toHaveBeenCalledOnce();
    expect(shared).toHaveBeenCalledOnce();
    expect(related).toHaveBeenCalledOnce();

    registry.invalidate([]);
    registry.invalidate(['Secret']);

    expect(related).toHaveBeenCalledTimes(3);
  });

  it('stops refreshing after unregister', () => {
    const registry = createRegistry();
    const list = vi.fn();
    const related = vi.fn();
    const offList = registry.register('LLMAccess', list);
    const offRelated = registry.register(ANY_KIND, related);

    offList();
    offRelated();
    registry.invalidate(['LLMAccess']);

    expect(list).not.toHaveBeenCalled();
    expect(related).not.toHaveBeenCalled();
  });

  it('keeps a second registration of the same function after the first is removed', () => {
    const registry = createRegistry();
    const refresh = vi.fn();
    const off = registry.register('LLMAccess', refresh);
    registry.register('LLMAccess', refresh);

    off();
    off();
    registry.invalidate(['LLMAccess']);

    expect(refresh).toHaveBeenCalledOnce();
  });

  it('reports a throwing refresh and still calls the others (A refresh fails to start)', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const registry = createRegistry();
    const failure = new Error('boom');
    const before = vi.fn();
    const after = vi.fn();
    registry.register(ANY_KIND, before);
    registry.register(
      'LLMAccess',
      vi.fn(() => {
        throw failure;
      }),
    );
    registry.register('LLMAccess', after);

    expect(() => registry.invalidate(['LLMAccess'])).not.toThrow();

    expect(before).toHaveBeenCalledOnce();
    expect(after).toHaveBeenCalledOnce();
    expect(errors).toHaveBeenCalledExactlyOnceWith(failure);
    errors.mockRestore();
  });
});
