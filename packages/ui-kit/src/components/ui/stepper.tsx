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

import { Check, X } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';

import { cn } from '../../lib/utils.js';

export interface StepperStep {
  /** Stable identity, and what `value` refers to. */
  value: string;
  label: ReactNode;
  description?: ReactNode;
  /** Marks a step that needs attention. */
  invalid?: boolean;
  disabled?: boolean;
}

export interface StepperProps extends Omit<ComponentProps<'nav'>, 'children' | 'onChange'> {
  steps: readonly StepperStep[];
  /** The current step. */
  value: string;
  /** Called with the step that was clicked. Omit it for a display-only stepper. */
  onValueChange?: (value: string) => void;
  /**
   * Lets the user jump ahead to steps they have not reached. Off by default:
   * in a wizard, later steps usually depend on earlier answers.
   */
  allowSkip?: boolean;
  orientation?: 'horizontal' | 'vertical';
}

/**
 * Stepper — where the user is in a multi-step form.
 *
 * Navigation only: it renders no panels and holds no state. The wizard owns
 * the current step, because it is what knows whether the current one is valid,
 * and steps can come and go as answers change.
 *
 * The steps are an ordered list with `aria-current="step"`, not tabs. Tabs
 * promise that every panel is available at any time, which a wizard cannot
 * keep.
 */
export function Stepper({
  steps,
  value,
  onValueChange,
  allowSkip = false,
  orientation = 'horizontal',
  className,
  ...props
}: StepperProps) {
  const currentIndex = steps.findIndex((step) => step.value === value);
  const vertical = orientation === 'vertical';

  return (
    <nav data-slot="stepper" aria-label="Progress" className={className} {...props}>
      <ol className={cn('flex gap-2', vertical ? 'flex-col' : 'w-full items-start max-sm:gap-1')}>
        {steps.map((step, index) => {
          const current = index === currentIndex;
          const complete = index < currentIndex;
          const state = step.invalid
            ? 'invalid'
            : current
              ? 'current'
              : complete
                ? 'complete'
                : 'upcoming';
          const reachable = !step.disabled && (complete || current || allowSkip);

          const content = (
            <>
              <span
                aria-hidden="true"
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-full border',
                  'font-sans text-xs font-medium [&_svg]:size-4',
                  state === 'invalid' &&
                    'border-transparent bg-destructive text-destructive-foreground',
                  (state === 'current' || state === 'complete') &&
                    'border-transparent bg-primary text-primary-foreground',
                  state === 'upcoming' && 'border-border bg-background text-muted-foreground',
                )}
              >
                {state === 'invalid' ? <X /> : state === 'complete' ? <Check /> : index + 1}
              </span>
              <span
                className={cn(
                  'flex min-w-0 flex-col text-left',
                  // A phone has room for one label. Screen readers still get all of them.
                  !vertical && !current && 'max-sm:sr-only',
                )}
              >
                <span
                  className={cn(
                    'font-sans text-sm',
                    current ? 'font-medium text-foreground' : 'text-muted-foreground',
                  )}
                >
                  {step.label}
                  {/* The mark in the circle is decorative, so the state is said here. */}
                  {complete || step.invalid ? (
                    <span className="sr-only">{step.invalid ? ', has errors' : ', completed'}</span>
                  ) : null}
                </span>
                {step.description ? (
                  <span className="font-sans text-xs text-muted-foreground">
                    {step.description}
                  </span>
                ) : null}
              </span>
            </>
          );
          // `relative` keeps the hidden texts inside, where they cannot widen the page.
          const layout = cn(
            'relative flex min-h-9 items-center gap-2 rounded-md p-1',
            !vertical && 'max-sm:p-0',
          );

          return (
            <li
              key={step.value}
              data-state={state}
              className={cn(
                'flex items-center gap-2',
                !vertical && 'max-sm:gap-1',
                !vertical && index > 0 && 'flex-1',
              )}
            >
              {!vertical && index > 0 ? (
                <span aria-hidden="true" className="h-px min-w-1 flex-1 bg-border sm:min-w-4" />
              ) : null}
              {onValueChange ? (
                <button
                  type="button"
                  aria-current={current ? 'step' : undefined}
                  disabled={!reachable}
                  onClick={() => onValueChange(step.value)}
                  className={cn(
                    layout,
                    'cursor-pointer outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                    'disabled:cursor-not-allowed',
                  )}
                >
                  {content}
                </button>
              ) : (
                <span aria-current={current ? 'step' : undefined} className={layout}>
                  {content}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
