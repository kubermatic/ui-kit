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
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Field } from './field';
import { NumberInput, type NumberInputProps } from './number-input';

function Controlled({ initial, ...props }: NumberInputProps & { initial: number | null }) {
  const [value, setValue] = useState(initial);
  return <NumberInput aria-label="Replicas" {...props} value={value} onValueChange={setValue} />;
}

describe('NumberInput', () => {
  it('reports numbers, and null once cleared', async () => {
    const onValueChange = vi.fn();
    render(<NumberInput aria-label="Replicas" onValueChange={onValueChange} />);

    await userEvent.type(screen.getByLabelText('Replicas'), '3');
    expect(onValueChange).toHaveBeenLastCalledWith(3, expect.anything());

    await userEvent.clear(screen.getByLabelText('Replicas'));
    expect(onValueChange).toHaveBeenLastCalledWith(null, expect.anything());
  });

  it('steps with the buttons and stops at the limits', async () => {
    render(<Controlled initial={1} min={0} max={2} />);
    const input = screen.getByLabelText('Replicas');

    await userEvent.click(screen.getByRole('button', { name: 'Increase' }));
    expect(input).toHaveValue('2');
    expect(screen.getByRole('button', { name: 'Increase' })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Decrease' }));
    expect(input).toHaveValue('1');
  });

  it('ignores the mouse wheel while focused', async () => {
    render(<Controlled initial={5} />);
    const input = screen.getByLabelText('Replicas');

    await userEvent.click(input);
    fireEvent.wheel(input, { deltaY: -100 });
    expect(input).toHaveValue('5');
  });

  it('does not group digits or round fractions', () => {
    const { rerender } = render(<NumberInput aria-label="Port" value={8080} locale="en-US" />);
    expect(screen.getByLabelText('Port')).toHaveValue('8080');

    rerender(<NumberInput aria-label="Port" value={0.12345} locale="en-US" />);
    expect(screen.getByLabelText('Port')).toHaveValue('0.12345');
  });

  it('clamps on blur, unless the schema owns the range', async () => {
    const { unmount } = render(<Controlled initial={null} max={10} />);
    await userEvent.type(screen.getByLabelText('Replicas'), '99');
    await userEvent.tab();
    expect(screen.getByLabelText('Replicas')).toHaveValue('10');
    unmount();

    render(<Controlled initial={null} max={10} allowOutOfRange />);
    await userEvent.type(screen.getByLabelText('Replicas'), '99');
    await userEvent.tab();
    expect(screen.getByLabelText('Replicas')).toHaveValue('99');
  });

  it('takes its label and error from a Field', () => {
    render(
      <Field label="Replicas" error="At least one is required.">
        <NumberInput />
      </Field>,
    );
    expect(screen.getByLabelText('Replicas')).toHaveAccessibleDescription(
      'At least one is required.',
    );
  });
});
