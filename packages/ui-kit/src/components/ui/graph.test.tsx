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
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { Graph, type GraphNode } from './graph';

beforeAll(() => {
  // jsdom has none of these, and React Flow needs them.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    'DOMMatrixReadOnly',
    class {
      m22 = 1;
    },
  );
});

const NODES: GraphNode[] = [
  { id: '1', title: 'web', description: 'Service', icon: <svg data-testid="icon" /> },
  { id: '2', title: 'web-1', description: 'Instance', status: 'Running', tone: 'success' },
  { id: '3', title: 'web-2', description: 'Instance', status: 'Pending', group: 'shop' },
];
const EDGES = [
  { source: '1', target: '2' },
  { source: '1', target: '3', dashed: true },
  { source: '1', target: 'unknown' },
];

const nodesOf = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLElement>('.react-flow__node')].map(
    ({ style }) => style.transform,
  );

describe('Graph', () => {
  it('shows nodes, their state in words, and the name of a group', () => {
    render(<Graph aria-label="Resources" nodes={NODES} edges={EDGES} />);
    expect(screen.getByRole('group', { name: 'Resources' })).toBeInTheDocument();
    expect(screen.getByText('web')).toHaveAttribute('title', 'web');
    expect(screen.getByText('Running').previousSibling).toHaveAttribute('data-tone', 'success');
    expect(screen.getByText('Pending').previousSibling).toHaveAttribute('data-tone', 'neutral');
    expect(screen.getByText('shop')).toBeInTheDocument();
    expect(screen.getByTestId('icon')).toBeInTheDocument();
    // Nothing to click.
    expect(screen.queryByRole('button', { name: /web/ })).not.toBeInTheDocument();
  });

  it('selects a node, and says where it leads', async () => {
    const onSelect = vi.fn();
    render(
      <Graph aria-label="Resources" nodes={NODES} edges={EDGES} selected="1" onSelect={onSelect} />,
    );
    const service = screen.getByRole('button', { name: /^web ?Service$/ });
    expect(service).toHaveAttribute('aria-pressed', 'true');
    expect(service).toHaveAccessibleDescription('Leads to web-1, web-2');
    const instance = screen.getByRole('button', { name: /web-1/ });
    expect(instance).toHaveAttribute('aria-pressed', 'false');
    expect(instance).toHaveClass('border-primary-tone');

    instance.focus();
    await userEvent.keyboard('{Enter}');
    expect(onSelect).toHaveBeenLastCalledWith('2');
  });

  it('clears the selection with a click beside the nodes', () => {
    const onSelect = vi.fn();
    const { container } = render(
      <Graph aria-label="Resources" nodes={NODES} edges={EDGES} onSelect={onSelect} />,
    );
    fireEvent.click(container.querySelector('.react-flow__pane')!);
    expect(onSelect).toHaveBeenCalledWith(undefined);
  });

  it('keeps the positions when only the state changes', () => {
    const { container, rerender } = render(
      <Graph aria-label="Resources" nodes={NODES} edges={EDGES} />,
    );
    const before = nodesOf(container);
    rerender(
      <Graph
        aria-label="Resources"
        nodes={NODES.map((node) => ({ ...node, status: 'Failed' }))}
        edges={EDGES}
      />,
    );
    expect(screen.getAllByText('Failed')).toHaveLength(3);
    expect(nodesOf(container)).toEqual(before);
  });

  it('moves with the arrow keys', () => {
    render(<Graph aria-label="Resources" nodes={NODES} edges={EDGES} onSelect={vi.fn()} />);
    const node = screen.getByRole('button', { name: /web-1/ });
    // Reports whether the page may scroll.
    expect(fireEvent.keyDown(node, { key: 'ArrowLeft' })).toBe(false);
    expect(fireEvent.keyDown(node, { key: 'ArrowLeft', altKey: true })).toBe(true);
    expect(fireEvent.keyDown(node, { key: 'a' })).toBe(true);
  });

  it('has buttons to zoom', async () => {
    render(<Graph aria-label="Resources" direction="down" nodes={NODES} edges={EDGES} />);
    for (const name of ['Zoom in', 'Zoom out', 'Show everything']) {
      await userEvent.click(screen.getByRole('button', { name }));
    }
  });
});
