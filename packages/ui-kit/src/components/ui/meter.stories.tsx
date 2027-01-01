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

import { variantKeys } from '@/test/variant-matrix';

import { Meter, type MeterProps } from './meter';

type MeterTone = NonNullable<MeterProps['tone']>;
const TONES = variantKeys<MeterTone>({ default: true, success: true, warning: true, error: true });

const meta = {
  title: 'Data/Meter',
  component: Meter,
  parameters: {
    docs: {
      description: {
        component:
          'How much of a known limit is in use: a quota, or node memory. For a task that is ' +
          'running and will finish, use `Progress`.\n\n' +
          'Pass `valueText` so the state is readable without relying on the colour.',
      },
    },
  },
  args: { label: 'CPU', value: 12, max: 16, valueText: '12 / 16 vCPU' },
} satisfies Meta<typeof Meter>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => (
    <div className="w-72">
      <Meter {...args} />
    </div>
  ),
};

export const Tones: Story = {
  render: () => (
    <div className="flex w-72 flex-col gap-4">
      {TONES.map((tone) => (
        <Meter key={tone} tone={tone} label={tone} value={70} valueText="70%" />
      ))}
    </div>
  ),
};

export const TonesDark: Story = {
  globals: { theme: 'dark' },
  tags: ['!autodocs'],
  render: Tones.render,
};
