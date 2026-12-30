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

import { Meter as BaseMeter } from '@base-ui/react/meter';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps, ReactNode } from 'react';

import { cn } from '../../lib/utils.js';

export const meterIndicatorVariants = cva('block h-full rounded-full transition-[width]', {
  variants: {
    tone: {
      default: 'bg-primary-tone',
      success: 'bg-success',
      warning: 'bg-warning',
      error: 'bg-destructive-tone',
    },
  },
  defaultVariants: { tone: 'default' },
});

export interface MeterProps
  extends
    Omit<ComponentProps<typeof BaseMeter.Root>, 'className' | 'children'>,
    VariantProps<typeof meterIndicatorVariants> {
  className?: string;
  /** Visible label. Without one, pass `aria-label`. */
  label?: ReactNode;
  /**
   * What the bar measures, in the product's own units: "12 / 16 vCPU". Shown
   * beside the label. A string is also what a screen reader announces.
   */
  valueText?: ReactNode;
}

/**
 * Meter — how much of a known limit is in use.
 *
 * For a quota or node memory. A task that is running and will finish is
 * `Progress`: the two look alike and are announced differently.
 *
 * The colour never carries the state alone. Pass `valueText`, so that a reader
 * who cannot tell the tones apart still sees that 16 of 16 are used.
 */
export function Meter({ className, label, valueText, tone, ...props }: MeterProps) {
  return (
    <BaseMeter.Root
      data-slot="meter"
      data-tone={tone ?? 'default'}
      className={cn('flex w-full flex-col gap-1.5', className)}
      /* Spread, not `undefined`: an explicit undefined erases Base UI's own text. */
      {...(typeof valueText === 'string' ? { 'aria-valuetext': valueText } : null)}
      {...props}
    >
      {label || valueText ? (
        <div className="flex items-baseline justify-between gap-4 font-sans text-sm">
          {label ? <BaseMeter.Label className="font-medium">{label}</BaseMeter.Label> : null}
          {valueText ? (
            <span aria-hidden="true" className="ml-auto text-muted-foreground tabular-nums">
              {valueText}
            </span>
          ) : null}
        </div>
      ) : null}
      <BaseMeter.Track className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <BaseMeter.Indicator className={meterIndicatorVariants({ tone })} />
      </BaseMeter.Track>
    </BaseMeter.Root>
  );
}
