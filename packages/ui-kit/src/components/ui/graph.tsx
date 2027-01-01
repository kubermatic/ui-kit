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
'use client';

import {
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import { cva } from 'class-variance-authority';
import { MaximizeIcon, MinusIcon, PlusIcon } from 'lucide-react';
import {
  createContext,
  use,
  useId,
  useMemo,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

import { layoutGraph } from '../../lib/graph-layout.js';
import { cn } from '../../lib/utils.js';
import { Button } from './button.js';
import type { StatusTone } from './status-badge.js';

export interface GraphNode {
  id: string;
  /** Names the node. Cut off when it is too long, and shown in full as a tooltip. */
  title: string;
  /** What kind of thing it is. */
  description?: string;
  icon?: ReactNode;
  /** The state in words. The tone alone never carries it. */
  status?: string;
  tone?: StatusTone;
  /** Nodes with the same group are placed in one frame, which has this name. */
  group?: string;
}

export interface GraphEdge {
  source: string;
  target: string;
  /** A weaker connection, such as "uses" in contrast to "owns". */
  dashed?: boolean;
}

export interface GraphProps {
  /** Names the graph for screen readers. */
  'aria-label': string;
  nodes: GraphNode[];
  /** Edges to nodes that do not exist are left out. */
  edges: GraphEdge[];
  /** Where edges lead. */
  direction?: 'right' | 'down';
  /** The node that is highlighted together with its connections. */
  selected?: string;
  /** Makes nodes clickable. Called without an id when somebody clicks beside the nodes. */
  onSelect?: (id: string | undefined) => void;
  /** The graph fills its box, so give it a height. */
  className?: string;
}

const NODE_WIDTH = 232;
const NODE_HEIGHT = 64;
/** How far an arrow key moves the graph. */
const STEP = 80;
const FIT = { padding: '24px', maxZoom: 1 } as const;

interface NodeData extends Record<string, unknown> {
  node: GraphNode;
  direction: 'right' | 'down';
  emphasis: 'none' | 'neighbour' | 'selected';
  leadsTo: string;
}

type BoxNode = Node<NodeData, 'box'>;
type FrameNode = Node<{ label: string }, 'frame'>;

const SelectContext = createContext<GraphProps['onSelect']>(undefined);

export const graphNodeVariants = cva(
  [
    // React Flow turns the pointer off for nodes that it does not handle itself.
    'pointer-events-auto flex size-full items-center gap-3 rounded-md border bg-card px-3 text-left font-sans',
    'text-card-foreground outline-none',
  ],
  {
    variants: {
      emphasis: {
        none: 'border-border',
        neighbour: 'border-primary-tone',
        selected: 'border-primary-tone ring-2 ring-primary-tone',
      },
      clickable: {
        true: 'cursor-pointer hover:bg-accent hover:text-accent-foreground focus-visible:ring-3 focus-visible:ring-ring',
        false: '',
      },
    },
  },
);

const TONES: Record<StatusTone, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  error: 'bg-destructive-tone',
  info: 'bg-primary-tone',
  pending: 'bg-muted-foreground',
  neutral: 'bg-muted-foreground',
};

/**
 * Graph — what is connected with what.
 *
 * Draws boxes and the arrows between them, and calculates the positions. The graph can be moved
 * with the pointer or the arrow keys, and zoomed with the buttons, a pinch, or Ctrl and the wheel.
 * The wheel alone scrolls the page.
 *
 * It has its own entry point, `@kubermatic/ui-kit/graph`, because it needs `@xyflow/react` and
 * `@dagrejs/dagre`. Import `@kubermatic/ui-kit/graph.css` as well.
 *
 * Every node is in the page, so keep it below about a thousand. Combine what is alike first.
 */
export function Graph({ className, onSelect, ...props }: GraphProps) {
  return (
    <ReactFlowProvider>
      <SelectContext value={onSelect}>
        <Canvas onSelect={onSelect} className={className} {...props} />
      </SelectContext>
    </ReactFlowProvider>
  );
}

const nodeTypes = { box: Box, frame: Frame };

function Canvas({
  'aria-label': label,
  nodes,
  edges,
  direction = 'right',
  selected,
  onSelect,
  className,
}: GraphProps) {
  const { zoomIn, zoomOut, fitView, getViewport, setViewport } = useReactFlow();
  /*
   * Positions depend only on what is connected. A new status must not move anything, so the
   * layout is calculated again only when this text changes.
   */
  const shape = JSON.stringify([
    nodes.map(({ id, group }) => ({ id, group })),
    edges.map(({ source, target }) => ({ source, target })),
  ]);
  const { positions, frames } = useMemo(() => {
    const [shapeNodes, shapeEdges] = JSON.parse(shape) as [GraphNode[], GraphEdge[]];
    return layoutGraph(shapeNodes, shapeEdges, {
      nodeWidth: NODE_WIDTH,
      nodeHeight: NODE_HEIGHT,
      direction,
    });
  }, [shape, direction]);

  // Without the selection, so that a click draws only the boxes and lines again that change.
  const allNodes = useMemo(() => {
    const titles = new Map(nodes.map(({ id, title }) => [id, title]));
    const leadsTo = new Map<string, string[]>();
    for (const { source, target } of edges) {
      const title = titles.get(target);
      if (title !== undefined) {
        leadsTo.set(source, [...(leadsTo.get(source) ?? []), title]);
      }
    }
    return [
      ...frames.map(({ group, x, y, width, height }): FrameNode => ({
        id: `group:${group}`,
        type: 'frame',
        position: { x, y },
        width,
        height,
        zIndex: -1,
        data: { label: group },
      })),
      ...nodes.map((node): BoxNode => ({
        id: `node:${node.id}`,
        type: 'box',
        position: positions.get(node.id)!,
        width: NODE_WIDTH,
        height: NODE_HEIGHT,
        data: {
          node,
          direction,
          emphasis: 'none',
          leadsTo: (leadsTo.get(node.id) ?? []).join(', '),
        },
      })),
    ];
  }, [nodes, edges, positions, frames, direction]);

  const allEdges = useMemo(() => {
    const known = new Set(nodes.map(({ id }) => id));
    return edges
      .filter(({ source, target }) => known.has(source) && known.has(target))
      .map((edge) => toFlowEdge(edge, false));
  }, [nodes, edges]);

  const [flowNodes, flowEdges] = useMemo(() => {
    if (selected === undefined) {
      return [allNodes, allEdges];
    }
    const id = `node:${selected}`;
    const connected = new Set([id]);
    const shownEdges = allEdges.map((edge) => {
      if (edge.source !== id && edge.target !== id) {
        return edge;
      }
      connected.add(edge.source).add(edge.target);
      return toFlowEdge(edge.data!.edge, true);
    });
    const shownNodes = allNodes.map((node): BoxNode | FrameNode =>
      node.type === 'box' && connected.has(node.id)
        ? { ...node, data: { ...node.data, emphasis: node.id === id ? 'selected' : 'neighbour' } }
        : node,
    );
    return [shownNodes, shownEdges];
  }, [allNodes, allEdges, selected]);

  const onKeyDown = (event: KeyboardEvent): void => {
    const [x, y] = MOVES[event.key] ?? [0, 0];
    if ((x || y) && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      const viewport = getViewport();
      void setViewport({ ...viewport, x: viewport.x + x * STEP, y: viewport.y + y * STEP });
    }
  };

  return (
    <div
      data-slot="graph"
      role="group"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn(
        'relative isolate h-96 w-full overflow-hidden rounded-lg border border-border bg-background',
        className,
      )}
    >
      <ReactFlow
        nodes={flowNodes}
        edges={flowEdges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={FIT}
        minZoom={0.05}
        maxZoom={2}
        zoomOnScroll={false}
        zoomOnDoubleClick={false}
        preventScrolling={false}
        nodesDraggable={false}
        nodesConnectable={false}
        nodesFocusable={false}
        edgesFocusable={false}
        elementsSelectable={false}
        deleteKeyCode={null}
        selectionKeyCode={null}
        multiSelectionKeyCode={null}
        disableKeyboardA11y
        onPaneClick={() => onSelect?.(undefined)}
      />
      <div className="absolute right-3 bottom-8 z-10 flex flex-col gap-1">
        <Button variant="outline" size="icon" aria-label="Zoom in" onClick={() => void zoomIn()}>
          <PlusIcon />
        </Button>
        <Button variant="outline" size="icon" aria-label="Zoom out" onClick={() => void zoomOut()}>
          <MinusIcon />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Show everything"
          onClick={() => void fitView(FIT)}
        >
          <MaximizeIcon />
        </Button>
      </div>
    </div>
  );
}

function toFlowEdge(edge: GraphEdge, isActive: boolean): Edge<{ edge: GraphEdge }> {
  const { source, target, dashed } = edge;
  const color = isActive ? 'var(--primary-tone)' : 'var(--muted-foreground)';
  return {
    id: JSON.stringify([source, target]),
    source: `node:${source}`,
    target: `node:${target}`,
    zIndex: isActive ? 1 : 0,
    data: { edge },
    style: {
      stroke: color,
      strokeWidth: isActive ? 2 : 1,
      strokeDasharray: dashed ? '5 4' : undefined,
    },
    markerEnd: {
      type: MarkerType.ArrowClosed,
      color,
      width: 16,
      height: 16,
      markerUnits: 'userSpaceOnUse',
    },
  };
}

const MOVES: Record<string, [number, number]> = {
  ArrowLeft: [1, 0],
  ArrowRight: [-1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

function Box({
  data: { node, direction, emphasis, leadsTo },
  positionAbsoluteX: x,
  positionAbsoluteY: y,
}: NodeProps<BoxNode>) {
  const onSelect = use(SelectContext);
  const { getZoom, setCenter } = useReactFlow();
  const descriptionId = useId();
  const className = graphNodeVariants({ emphasis, clickable: !!onSelect });

  /** Somebody who moves through the nodes with the keyboard has to see where they are. */
  const show = (event: FocusEvent<HTMLElement>): void => {
    const canvas = event.currentTarget.closest('[data-slot="graph"]')?.getBoundingClientRect();
    const box = event.currentTarget.getBoundingClientRect();
    const isVisible =
      canvas &&
      box.left >= canvas.left &&
      box.right <= canvas.right &&
      box.top >= canvas.top &&
      box.bottom <= canvas.bottom;
    if (!isVisible) {
      void setCenter(x + NODE_WIDTH / 2, y + NODE_HEIGHT / 2, { zoom: Math.max(getZoom(), 0.75) });
    }
  };

  const content = (
    <>
      {node.icon ? (
        <span aria-hidden="true" className="shrink-0 text-muted-foreground [&>svg]:size-5">
          {node.icon}
        </span>
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col">
        <span title={node.title} className="truncate text-sm font-medium">
          {node.title}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {node.description ? <span className="truncate">{node.description}</span> : null}
          {node.status ? (
            <span className="ml-auto flex max-w-1/2 shrink-0 items-center gap-1.5">
              <span
                aria-hidden="true"
                data-tone={node.tone ?? 'neutral'}
                className={cn('size-2 shrink-0 rounded-full', TONES[node.tone ?? 'neutral'])}
              />
              <span className="truncate">{node.status}</span>
            </span>
          ) : null}
        </span>
      </span>
      {leadsTo ? (
        <span id={descriptionId} hidden>
          Leads to {leadsTo}
        </span>
      ) : null}
    </>
  );

  return (
    <>
      <Handle
        type="target"
        position={direction === 'right' ? Position.Left : Position.Top}
        className="invisible"
      />
      {onSelect ? (
        <button
          type="button"
          data-slot="graph-node"
          aria-pressed={emphasis === 'selected'}
          aria-describedby={leadsTo ? descriptionId : undefined}
          onClick={() => onSelect(node.id)}
          onFocus={show}
          className={className}
        >
          {content}
        </button>
      ) : (
        <div data-slot="graph-node" className={className}>
          {content}
        </div>
      )}
      <Handle
        type="source"
        position={direction === 'right' ? Position.Right : Position.Bottom}
        className="invisible"
      />
    </>
  );
}

function Frame({ data: { label } }: NodeProps<FrameNode>) {
  return (
    <div
      data-slot="graph-group"
      className="size-full rounded-lg border border-dashed border-border px-5 py-2"
    >
      <span title={label} className="block truncate font-sans text-sm font-medium">
        {label}
      </span>
    </div>
  );
}
