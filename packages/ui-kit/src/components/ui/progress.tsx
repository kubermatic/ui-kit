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

import { Progress as BaseProgress } from '@base-ui/react/progress';
import type { ComponentProps, ReactNode } from 'react';

import { cn } from '../../lib/utils.js';

export interface ProgressProps extends Omit<
  ComponentProps<typeof BaseProgress.Root>,
  'className' | 'children'
> {
  className?: string;
  /** Visible label. Without one, pass `aria-label`. */
  label?: ReactNode;
  /** Shows the percentage beside the label. Hidden while indeterminate. */
  showValue?: boolean;
}

/**
 * Progress — a task that is running and will finish, such as an upload.
 *
 * `value={null}` is indeterminate: the work is under way and nobody knows how
 * much is left. For how full something is, use `Meter`.
 */
export function Progress({ className, label, showValue = false, value, ...props }: ProgressProps) {
  const valueVisible = showValue && value !== null;

  return (
    <BaseProgress.Root
      data-slot="progress"
      value={value}
      className={cn('flex w-full flex-col gap-1.5', className)}
      {...props}
    >
      {label || valueVisible ? (
        <div className="flex items-baseline justify-between gap-4 font-sans text-sm">
          {label ? <BaseProgress.Label className="font-medium">{label}</BaseProgress.Label> : null}
          {valueVisible ? (
            <BaseProgress.Value className="ml-auto text-muted-foreground tabular-nums" />
          ) : null}
        </div>
      ) : null}
      <BaseProgress.Track className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <BaseProgress.Indicator
          className={cn(
            'block h-full rounded-full bg-primary-tone transition-[width]',
            'data-indeterminate:w-full data-indeterminate:animate-pulse',
          )}
        />
      </BaseProgress.Track>
    </BaseProgress.Root>
  );
}
