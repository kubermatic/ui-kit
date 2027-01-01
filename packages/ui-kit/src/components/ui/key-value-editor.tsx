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
'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';

import { cn } from '../../lib/utils.js';
import { Button } from './button.js';
import { Input } from './input.js';

export interface KeyValuePair {
  key: string;
  value: string;
}

/** What is wrong with a row, per input. */
export interface KeyValueError {
  key?: ReactNode;
  value?: ReactNode;
}

export interface KeyValueEditorProps {
  value: readonly KeyValuePair[];
  /**
   * Errors by row, at the same index as `value`. Rows without a problem can be
   * `undefined`, so a sparse array works.
   */
  errors?: readonly (KeyValueError | undefined)[];
  onValueChange: (pairs: KeyValuePair[]) => void;
  keyPlaceholder?: string;
  valuePlaceholder?: string;
  /** Label on the add button. */
  addLabel?: string;
  /** Shown in place of the rows when there are none. */
  emptyMessage?: string;
  disabled?: boolean;
  readOnly?: boolean;
  className?: string;
}

/**
 * KeyValueEditor — rows of key/value inputs with add and remove.
 *
 * Both products ship one of these (labels, annotations, config-map data,
 * secret data, environment variables) and both had the same two bugs: the row
 * key was the array index, so removing a row above the one you were typing in
 * moved your cursor and your value; and the remove button was an icon with no
 * accessible name, so a screen reader announced eleven identical "button"s.
 *
 * Fixed here by keying on a per-row identity and naming each button after the
 * key it removes. Rows are *not* deduplicated — a duplicate key is a
 * validation concern the consumer's schema owns, and silently dropping a row
 * the user typed is worse than showing them the conflict.
 */
export function KeyValueEditor({
  value,
  errors,
  onValueChange,
  keyPlaceholder = 'Key',
  valuePlaceholder = 'Value',
  addLabel = 'Add entry',
  emptyMessage = 'No entries yet.',
  disabled,
  readOnly,
  className,
}: KeyValueEditorProps) {
  const id = useId();

  /*
   * One id per row, so that React follows the row rather than its position or
   * its text. The key cannot be part of it: it changes on every keystroke, which
   * would remount the input being typed in and drop its focus.
   */
  const [rows, setRows] = useState(() => ({ ids: value.map((_, i) => i), next: value.length }));
  let { ids } = rows;
  if (ids.length !== value.length) {
    // Rows were added, or `value` was replaced from outside.
    const added = Math.max(0, value.length - ids.length);
    ids = [
      ...ids.slice(0, value.length),
      ...Array.from({ length: added }, (_, i) => rows.next + i),
    ];
    setRows({ ids, next: rows.next + added });
  }

  const update = (index: number, patch: Partial<KeyValuePair>) => {
    onValueChange(value.map((pair, i) => (i === index ? { ...pair, ...patch } : pair)));
  };

  const remove = (index: number) => {
    setRows({ ...rows, ids: ids.filter((_, i) => i !== index) });
    onValueChange(value.filter((_, i) => i !== index));
  };

  const add = () => {
    onValueChange([...value, { key: '', value: '' }]);
  };

  return (
    <div data-slot="key-value-editor" className={cn('flex w-full flex-col gap-2', className)}>
      {value.length === 0 ? (
        <p className="font-sans text-xs text-muted-foreground">{emptyMessage}</p>
      ) : null}

      {value.map((pair, index) => {
        const rowId = `${id}-${ids[index]}`;
        const error = errors?.[index];
        const keyErrorId = error?.key ? `${rowId}-key-error` : undefined;
        const valueErrorId = error?.value ? `${rowId}-value-error` : undefined;

        return (
          <div key={ids[index]} className="flex items-start gap-2">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <Input
                aria-label={`${keyPlaceholder} ${index + 1}`}
                aria-invalid={keyErrorId ? true : undefined}
                aria-describedby={keyErrorId}
                placeholder={keyPlaceholder}
                value={pair.key}
                onChange={(event) => update(index, { key: event.target.value })}
                disabled={disabled}
                readOnly={readOnly}
                id={`${rowId}-key`}
              />
              <RowError id={keyErrorId}>{error?.key}</RowError>
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <Input
                aria-label={`${valuePlaceholder} ${index + 1}`}
                aria-invalid={valueErrorId ? true : undefined}
                aria-describedby={valueErrorId}
                placeholder={valuePlaceholder}
                value={pair.value}
                onChange={(event) => update(index, { value: event.target.value })}
                disabled={disabled}
                readOnly={readOnly}
                id={`${rowId}-value`}
              />
              <RowError id={valueErrorId}>{error?.value}</RowError>
            </div>
            {readOnly ? null : (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={disabled}
                onClick={() => remove(index)}
                /* Named after what it removes: eleven buttons called "Remove"
                 * are eleven identical announcements. */
                aria-label={pair.key ? `Remove ${pair.key}` : `Remove entry ${index + 1}`}
              >
                <Trash2 />
              </Button>
            )}
          </div>
        );
      })}

      {readOnly ? null : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={add}
          disabled={disabled}
          className="self-start"
        >
          <Plus />
          {addLabel}
        </Button>
      )}
    </div>
  );
}

function RowError({ id, children }: { id: string | undefined; children: ReactNode }) {
  if (!id) return null;
  return (
    <p id={id} className="font-sans text-xs font-medium text-destructive-tone">
      {children}
    </p>
  );
}
