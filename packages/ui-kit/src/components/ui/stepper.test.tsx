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
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Stepper, type StepperStep } from './stepper';

const STEPS: StepperStep[] = [
  { value: 'provider', label: 'Provider' },
  { value: 'cluster', label: 'Cluster', description: 'Name and version' },
  { value: 'summary', label: 'Summary' },
];

describe('Stepper', () => {
  it('marks the current step and says which are completed', () => {
    render(<Stepper steps={STEPS} value="cluster" onValueChange={vi.fn()} />);

    expect(screen.getByRole('button', { name: /Cluster/ })).toHaveAttribute('aria-current', 'step');
    expect(screen.getByRole('button', { name: 'Provider, completed' })).toBeEnabled();
    expect(screen.getByText('Name and version')).toBeInTheDocument();
  });

  it('goes back but not ahead', async () => {
    const onValueChange = vi.fn();
    render(<Stepper steps={STEPS} value="cluster" onValueChange={onValueChange} />);

    expect(screen.getByRole('button', { name: 'Summary' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: /Provider/ }));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('provider');
  });

  it('goes ahead when skipping is allowed, except to a disabled step', async () => {
    const onValueChange = vi.fn();
    const steps = [...STEPS, { value: 'locked', label: 'Locked', disabled: true }];
    render(<Stepper steps={steps} value="provider" onValueChange={onValueChange} allowSkip />);

    await userEvent.click(screen.getByRole('button', { name: 'Summary' }));
    expect(onValueChange).toHaveBeenCalledWith('summary');
    expect(screen.getByRole('button', { name: 'Locked' })).toBeDisabled();
  });

  it('announces a step with errors', () => {
    render(
      <Stepper
        steps={[{ value: 'a', label: 'Provider', invalid: true }, ...STEPS.slice(1)]}
        value="cluster"
        onValueChange={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'Provider, has errors' })).toBeInTheDocument();
  });

  it('is display-only without a change handler', () => {
    render(<Stepper steps={STEPS} value="cluster" orientation="vertical" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
  });
});
