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
import { useEffect, useState } from 'react';

import { appendLog, LogViewer, type LogViewerProps } from './log-viewer';

const TEXT = Array.from(
  { length: 60 },
  (_, i) =>
    `2026-01-01T12:00:${String(i).padStart(2, '0')}Z GET /orders/${1000 + i} 200 ${i * 3} ms\n`,
).join('');

const meta = {
  title: 'Data/LogViewer',
  component: LogViewer,
  parameters: {
    docs: {
      description: {
        component:
          'Text that grows at the end, such as the output of a process. It follows the end ' +
          'until somebody scrolls up to read. `appendLog` adds text and drops the oldest lines.',
      },
    },
  },
  args: {
    'aria-label': 'Log of the shop',
    text: TEXT,
    status: 'New lines appear here as they are written.',
    fileName: 'shop.log',
  },
} satisfies Meta<typeof LogViewer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Dark: Story = { globals: { theme: 'dark' }, tags: ['!autodocs'] };

export const Empty: Story = { args: { text: '', status: 'Nothing has been written yet.' } };

function Growing(props: LogViewerProps) {
  const [text, setText] = useState(props.text);
  useEffect(() => {
    const timer = setInterval(
      () => setText((log) => appendLog(log, `${new Date().toISOString()} still here\n`, 200)),
      1000,
    );
    return () => clearInterval(timer);
  }, []);
  return <LogViewer {...props} text={text} />;
}

export const Live: Story = { render: (args) => <Growing {...args} /> };
