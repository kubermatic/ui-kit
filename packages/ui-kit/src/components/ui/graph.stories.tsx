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
import { BoxIcon, GlobeIcon, LayersIcon, NetworkIcon } from 'lucide-react';
import { useState } from 'react';

import '@/styles/graph.css';

import { Graph, type GraphEdge, type GraphNode, type GraphProps } from './graph';

const NODES: GraphNode[] = [
  { id: 'route', title: 'shop.example.com', description: 'Route', icon: <GlobeIcon /> },
  { id: 'web', title: 'web', description: 'Endpoint', icon: <NetworkIcon />, group: 'shop' },
  {
    id: 'app',
    title: 'web-with-a-name-that-is-too-long-for-the-box',
    description: 'Application',
    icon: <LayersIcon />,
    status: '2 of 3 ready',
    tone: 'warning',
    group: 'shop',
  },
  {
    id: 'one',
    title: 'web-1',
    description: 'Instance',
    icon: <BoxIcon />,
    status: 'Running',
    tone: 'success',
    group: 'shop',
  },
  {
    id: 'two',
    title: 'web-2',
    description: 'Instance',
    icon: <BoxIcon />,
    status: 'Failed',
    tone: 'error',
    group: 'shop',
  },
  { id: 'settings', title: 'settings', description: 'Configuration', group: 'shop' },
  { id: 'alone', title: 'unused', description: 'Configuration' },
];

const EDGES: GraphEdge[] = [
  { source: 'route', target: 'web' },
  { source: 'web', target: 'app' },
  { source: 'app', target: 'one' },
  { source: 'app', target: 'two' },
  { source: 'app', target: 'settings', dashed: true },
];

const meta = {
  title: 'Data/Graph',
  component: Graph,
  parameters: {
    docs: {
      description: {
        component:
          'What is connected with what. Positions are calculated.\n\n' +
          'Import it from `@kubermatic/ui-kit/graph`, together with ' +
          '`@kubermatic/ui-kit/graph.css`, and install `@xyflow/react` and `@dagrejs/dagre`.',
      },
    },
  },
  args: { 'aria-label': 'Parts of the shop', nodes: NODES, edges: EDGES },
} satisfies Meta<typeof Graph>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Down: Story = { args: { direction: 'down', className: 'h-144' } };

function Selectable(props: GraphProps) {
  const [selected, setSelected] = useState<string | undefined>('app');
  return <Graph {...props} selected={selected} onSelect={setSelected} />;
}

export const Selection: Story = { render: (args) => <Selectable {...args} /> };

export const SelectionDark: Story = {
  globals: { theme: 'dark' },
  tags: ['!autodocs'],
  render: Selection.render,
};
