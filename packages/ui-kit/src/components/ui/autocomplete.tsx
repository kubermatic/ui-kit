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

import { Autocomplete as BaseAutocomplete } from '@base-ui/react/autocomplete';
import { ChevronDown, Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '../../lib/utils.js';

export interface AutocompleteProps {
  /** Suggestions. The user may enter something that is not among them. */
  options: readonly string[];
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  /** Suggestions are being fetched. The input stays usable meanwhile. */
  loading?: boolean;
  /** Announced to screen readers while `loading`. */
  loadingMessage?: ReactNode;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  className?: string;
  'data-testid'?: string;
  /** Accessible name. Required unless the control is inside a `Field`. */
  'aria-label'?: string;
  'aria-labelledby'?: string;
}

/**
 * Autocomplete — a text input that suggests values but accepts any.
 *
 * For a field where the list may be incomplete: a network name the credentials
 * cannot list, or a tag that does not exist yet. When only listed values are
 * valid, use `Combobox`. The value here is the text itself, so there is no
 * selection to fall out of step with what is on screen.
 */
export function Autocomplete({
  options,
  value,
  onValueChange,
  placeholder,
  loading = false,
  loadingMessage = 'Loading…',
  disabled,
  required,
  name,
  className,
  'data-testid': testId,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledby,
}: AutocompleteProps) {
  return (
    <BaseAutocomplete.Root
      items={options}
      value={value}
      onValueChange={(next) => onValueChange(next)}
      openOnInputClick
      disabled={disabled}
      required={required}
      name={name}
    >
      <BaseAutocomplete.InputGroup
        data-slot="autocomplete"
        aria-busy={loading || undefined}
        className={cn(
          'relative flex h-9 w-full items-center rounded-md border border-input bg-background',
          'shadow-xs transition-[color,box-shadow]',
          'focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50',
          'has-disabled:cursor-not-allowed has-disabled:opacity-50',
          'has-aria-invalid:border-destructive-tone has-aria-invalid:ring-destructive-tone/30',
          className,
        )}
      >
        <BaseAutocomplete.Input
          data-testid={testId}
          placeholder={placeholder}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledby}
          className={cn(
            'h-full w-full min-w-0 rounded-md bg-transparent py-1 pr-9 pl-3 font-sans text-sm text-foreground',
            'outline-none placeholder:text-muted-foreground',
          )}
        />
        <BaseAutocomplete.Trigger
          aria-label="Show suggestions"
          className="absolute right-1 flex size-7 cursor-pointer items-center justify-center rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {loading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <ChevronDown className="size-4" />
          )}
        </BaseAutocomplete.Trigger>
      </BaseAutocomplete.InputGroup>

      <BaseAutocomplete.Portal>
        <BaseAutocomplete.Positioner sideOffset={4} className="z-50 outline-none">
          <BaseAutocomplete.Popup
            data-slot="autocomplete-content"
            className={cn(
              'max-h-[min(20rem,var(--available-height))] w-[var(--anchor-width)] overflow-y-auto',
              'rounded-md border border-border bg-background p-1 text-foreground shadow-md outline-none',
              // Nothing to suggest is not worth a popup: any text is valid here.
              'data-empty:hidden',
              'origin-[var(--transform-origin)] transition-[transform,scale,opacity]',
              'data-starting-style:scale-95 data-starting-style:opacity-0',
              'data-ending-style:scale-95 data-ending-style:opacity-0',
            )}
          >
            <BaseAutocomplete.List>
              {(option: string) => (
                <BaseAutocomplete.Item
                  key={option}
                  value={option}
                  className={cn(
                    'flex w-full cursor-pointer items-center rounded-sm px-2 py-1.5',
                    'font-sans text-sm outline-none select-none',
                    'data-highlighted:bg-secondary data-highlighted:text-secondary-foreground',
                  )}
                >
                  <span className="truncate">{option}</span>
                </BaseAutocomplete.Item>
              )}
            </BaseAutocomplete.List>
          </BaseAutocomplete.Popup>
        </BaseAutocomplete.Positioner>
      </BaseAutocomplete.Portal>
      <span role="status" className="sr-only">
        {loading ? loadingMessage : null}
      </span>
    </BaseAutocomplete.Root>
  );
}
