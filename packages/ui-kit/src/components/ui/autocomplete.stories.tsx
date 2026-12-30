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

import { Autocomplete } from './autocomplete';
import { Field } from './field';

const NETWORKS = ['default', 'edge-eu', 'edge-us', 'storage'];

const meta = {
  title: 'Forms/Autocomplete',
  component: Autocomplete,
  parameters: {
    docs: {
      description: {
        component:
          'A text input that suggests values but accepts any. For a field where the list may ' +
          'be incomplete. When only listed values are valid, use `Combobox`.',
      },
    },
  },
  args: { options: NETWORKS, value: '', onValueChange: () => {} },
} satisfies Meta<typeof Autocomplete>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [value, setValue] = useState(args.value);
    return (
      <div className="w-72">
        <Field label="Network" description="Pick one, or type a name.">
          <Autocomplete {...args} value={value} onValueChange={setValue} />
        </Field>
      </div>
    );
  },
};

export const PlaygroundDark: Story = {
  globals: { theme: 'dark' },
  tags: ['!autodocs'],
  render: Playground.render,
};

export const Loading: Story = {
  args: { options: [], loading: true },
  render: Playground.render,
};
