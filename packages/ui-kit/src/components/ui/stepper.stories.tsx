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

import { Stepper, type StepperStep } from './stepper';

const STEPS: StepperStep[] = [
  { value: 'provider', label: 'Provider' },
  { value: 'cluster', label: 'Cluster' },
  { value: 'settings', label: 'Settings', invalid: true },
  { value: 'nodes', label: 'Initial nodes' },
  { value: 'summary', label: 'Summary' },
];

const meta = {
  title: 'Navigation/Stepper',
  component: Stepper,
  parameters: {
    docs: {
      description: {
        component:
          'Where the user is in a multi-step form. It renders no panels and holds no state: ' +
          'the wizard owns the current step, because it knows whether that step is valid.\n\n' +
          'Completed steps can be revisited. Later ones are disabled unless `allowSkip` is set.',
      },
    },
  },
  args: { steps: STEPS, value: 'nodes' },
} satisfies Meta<typeof Stepper>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [value, setValue] = useState(args.value);
    return <Stepper {...args} value={value} onValueChange={setValue} />;
  },
};

export const PlaygroundDark: Story = {
  globals: { theme: 'dark' },
  tags: ['!autodocs'],
  render: Playground.render,
};

export const Vertical: Story = {
  args: { orientation: 'vertical' },
  render: Playground.render,
};
