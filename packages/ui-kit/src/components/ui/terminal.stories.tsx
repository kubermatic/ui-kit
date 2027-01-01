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
import { useRef } from 'react';

import '@/styles/terminal.css';

import { Terminal, type TerminalHandle, type TerminalProps } from './terminal';

/** Not a shell, it only repeats what is typed. */
function Echo(props: Omit<TerminalProps, 'onReady' | 'onInput'>) {
  const terminal = useRef<TerminalHandle>(null);
  return (
    <Terminal
      {...props}
      onReady={(handle) => {
        terminal.current = handle;
        handle.write(
          '\x1b[1;34mshop\x1b[0m is \x1b[32mrunning\x1b[0m, 1 \x1b[33mwarning\x1b[0m\r\n$ ',
        );
      }}
      onInput={(text) => terminal.current?.write(text === '\r' ? '\r\n$ ' : text)}
    />
  );
}

const meta = {
  title: 'Data/Terminal',
  component: Terminal,
  parameters: {
    docs: {
      description: {
        component:
          'The screen and the keyboard for a program that runs somewhere else. It does not ' +
          'connect to anything itself.\n\n' +
          'Import it from `@kubermatic/ui-kit/terminal`, together with ' +
          '`@kubermatic/ui-kit/terminal.css`, and install `@xterm/xterm` and `@xterm/addon-fit`.',
      },
    },
  },
  args: { 'aria-label': 'Shell in shop', onReady: () => undefined, onInput: () => undefined },
  render: ({ onReady: _ready, onInput: _input, ...args }) => <Echo {...args} />,
} satisfies Meta<typeof Terminal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Dark: Story = { globals: { theme: 'dark' }, tags: ['!autodocs'] };
