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
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

import { Field } from './field';
import { NumberInput } from './number-input';

const meta = {
  title: 'Forms/NumberInput',
  component: NumberInput,
  parameters: {
    docs: {
      description: {
        component:
          'A number with step buttons. Use it instead of `<Input type="number">`, which ' +
          'changes its value when the page is scrolled over a focused field.\n\n' +
          'A typed value outside `min`/`max` is clamped on blur. Pass `allowOutOfRange` ' +
          'when your schema should report it instead.',
      },
    },
  },
  args: { 'aria-label': 'Replicas', defaultValue: 3, min: 0 },
} satisfies Meta<typeof NumberInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => (
    <div className="w-56">
      <NumberInput {...args} />
    </div>
  ),
};

export const InAField: Story = {
  render: function InAFieldStory() {
    const [value, setValue] = useState<number | null>(12);
    const invalid = value === null || value > 10;
    return (
      <div className="w-72">
        <Field
          label="Replicas"
          description="Between 0 and 10."
          error={invalid ? 'Enter a number between 0 and 10.' : undefined}
          invalid={invalid}
          required
        >
          <NumberInput value={value} onValueChange={setValue} min={0} max={10} allowOutOfRange />
        </Field>
      </div>
    );
  },
};

export const InAFieldDark: Story = {
  globals: { theme: 'dark' },
  tags: ['!autodocs'],
  render: InAField.render,
};

export const Disabled: Story = { args: { disabled: true }, render: Playground.render };
