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

import { Button } from './button';
import { Field } from './field';
import { FormDialog } from './form-dialog';
import { Input } from './input';

const meta = {
  title: 'Overlays/FormDialog',
  component: FormDialog,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'A dialog with one form: title, fields, Cancel and Submit. Enter in a field submits, ' +
          'and the dialog cannot be closed while `busy`.\n\n' +
          'It knows nothing about the values. Pass `handleSubmit(save)` of react-hook-form as ' +
          '`onSubmit`, and render the dialog only while it is open to start with a fresh form ' +
          'every time.\n\n' +
          'To ask "are you sure", use `ConfirmDialog`.',
      },
    },
  },
  args: {
    open: true,
    onOpenChange: () => {},
    onSubmit: () => {},
    title: 'Add SSH key',
    description: 'It can be used by every cluster of the project.',
    submitLabel: 'Add SSH key',
  },
} satisfies Meta<typeof FormDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onClick={() => setOpen(true)}>Add SSH key</Button>
        <FormDialog {...args} open={open} onOpenChange={setOpen} onSubmit={() => setOpen(false)}>
          <Field label="Name" required>
            <Input placeholder="laptop" />
          </Field>
          <Field label="Public key" description="Starts with ssh-ed25519 or ssh-rsa." required>
            <Input placeholder="ssh-ed25519 …" />
          </Field>
        </FormDialog>
      </>
    );
  },
};

const fields = (
  <Field label="Name" required>
    <Input defaultValue="laptop" />
  </Field>
);

export const Open: Story = { args: { children: fields } };

export const OpenDark: Story = {
  ...Open,
  globals: { theme: 'dark' },
  tags: ['!autodocs'],
};

export const Busy: Story = { args: { children: fields, busy: true } };
