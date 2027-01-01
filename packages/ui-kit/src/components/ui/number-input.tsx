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

import { NumberField as BaseNumberField } from '@base-ui/react/number-field';
import { Minus, Plus } from 'lucide-react';
import type { ComponentProps } from 'react';

import { cn } from '../../lib/utils.js';

export interface NumberInputProps extends Omit<
  ComponentProps<typeof BaseNumberField.Root>,
  'className' | 'children' | 'render'
> {
  className?: string;
  placeholder?: string;
  /** Accessible name, for an input that is **not** inside a `Field`. */
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'data-testid'?: string;
}

/*
 * No thousands separator: most numbers typed into these products are ports,
 * replica counts and sizes, and "8,080" is not a port. Fraction digits are
 * left alone, because `Intl.NumberFormat` otherwise rounds to three.
 */
const DEFAULT_FORMAT: Intl.NumberFormatOptions = { useGrouping: false, maximumFractionDigits: 20 };

/**
 * NumberInput — a number with step buttons.
 *
 * Not `<Input type="number">`, which changes its value when the page is
 * scrolled over a focused field: a replica count edited by accident on the way
 * to the save button. Base UI ignores the wheel unless `allowWheelScrub` is set.
 *
 * The value is `number | null`, never a string. By default a typed value
 * outside `min`/`max` is clamped on blur. Pass `allowOutOfRange` when a schema
 * should report the mistake instead of the control correcting it silently.
 */
export function NumberInput({
  className,
  placeholder,
  format = DEFAULT_FORMAT,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledby,
  'data-testid': testId,
  ...props
}: NumberInputProps) {
  const button = cn(
    'flex w-9 shrink-0 cursor-pointer items-center justify-center text-muted-foreground',
    'transition-colors outline-none hover:bg-secondary hover:text-secondary-foreground',
    'disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:size-4',
  );

  return (
    <BaseNumberField.Root data-slot="number-input" format={format} {...props}>
      <BaseNumberField.Group
        className={cn(
          'flex h-9 w-full items-stretch overflow-hidden rounded-md border border-input bg-background',
          'shadow-xs transition-[color,box-shadow]',
          'focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50',
          'data-disabled:cursor-not-allowed data-disabled:opacity-50',
          'has-aria-invalid:border-destructive-tone has-aria-invalid:ring-destructive-tone/30',
          className,
        )}
      >
        <BaseNumberField.Decrement className={cn(button, 'border-r border-input')}>
          <Minus />
        </BaseNumberField.Decrement>
        <BaseNumberField.Input
          data-testid={testId}
          placeholder={placeholder}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledby}
          className={cn(
            'w-full min-w-0 flex-1 bg-transparent px-3 py-1 font-sans text-sm text-foreground tabular-nums',
            'outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed',
          )}
        />
        <BaseNumberField.Increment className={cn(button, 'border-l border-input')}>
          <Plus />
        </BaseNumberField.Increment>
      </BaseNumberField.Group>
    </BaseNumberField.Root>
  );
}
