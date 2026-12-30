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
import { graphlib, layout } from '@dagrejs/dagre';

export interface GraphLayoutNode {
  id: string;
  /** Nodes with the same group are placed together, inside one frame. */
  group?: string;
}

export interface GraphLayoutEdge {
  source: string;
  target: string;
}

export interface GraphLayoutOptions {
  /** Size of every node. */
  nodeWidth: number;
  nodeHeight: number;
  /** Where edges lead. */
  direction?: 'right' | 'down';
  /** Width divided by height that the whole graph should have. */
  aspectRatio?: number;
}

interface Point {
  x: number;
  y: number;
}

export interface GraphFrame extends Point {
  group: string;
  width: number;
  height: number;
}

export interface GraphLayout {
  /** The top left corner of every node. */
  positions: Map<string, Point>;
  frames: GraphFrame[];
}

const NODE_GAP = 24;
const LAYER_GAP = 72;
const SET_GAP = 48;
const FRAME_PADDING = 20;
/** Room for the name of a group above its nodes. */
const FRAME_HEADER = 36;

interface NodeSet {
  group?: string;
  ids: string[];
}

interface Box {
  group?: string;
  width: number;
  height: number;
  positions: Map<string, Point>;
}

/**
 * Calculates where the nodes of a graph go.
 *
 * Nodes that are connected are laid out in layers. Every group and every connected set gets a
 * layout of its own, and these are placed next to each other. That keeps unrelated nodes apart,
 * and is much faster than one layout of everything. Edges between two groups do not
 * influence the positions.
 */
export function layoutGraph(
  nodes: GraphLayoutNode[],
  edges: GraphLayoutEdge[],
  { aspectRatio = 1.6, ...options }: GraphLayoutOptions,
): GraphLayout {
  const boxes: Box[] = [];
  const sets = connectedSets(nodes, edges);
  const setOf = new Map<string, NodeSet>();
  for (const set of sets) {
    set.ids.forEach((id) => setOf.set(id, set));
  }
  const edgesOf = new Map<NodeSet, GraphLayoutEdge[]>();
  for (const edge of edges) {
    const set = setOf.get(edge.source);
    if (set && set === setOf.get(edge.target)) {
      edgesOf.set(set, [...(edgesOf.get(set) ?? []), edge]);
    }
  }

  const grouped = new Map<string, Box[]>();
  for (const set of sets) {
    const box = layoutSet(set.ids, edgesOf.get(set) ?? [], options);
    if (set.group === undefined) {
      boxes.push(box);
    } else {
      grouped.set(set.group, [...(grouped.get(set.group) ?? []), box]);
    }
  }
  for (const [group, parts] of grouped) {
    const inner = pack(parts, aspectRatio, NODE_GAP);
    boxes.push({
      group,
      width: inner.width + 2 * FRAME_PADDING,
      height: inner.height + FRAME_HEADER + FRAME_PADDING,
      positions: move(inner.positions, FRAME_PADDING, FRAME_HEADER),
    });
  }

  const { positions, frames } = pack(boxes, aspectRatio, SET_GAP);
  return { positions, frames };
}

/** Nodes of different groups are never in the same set, even if they are connected. */
function connectedSets(nodes: GraphLayoutNode[], edges: GraphLayoutEdge[]): NodeSet[] {
  const groups = new Map(nodes.map(({ id, group }) => [id, group]));
  const neighbours = new Map<string, string[]>(nodes.map(({ id }) => [id, []]));
  for (const { source, target } of edges) {
    if (groups.has(source) && groups.has(target) && groups.get(source) === groups.get(target)) {
      neighbours.get(source)!.push(target);
      neighbours.get(target)!.push(source);
    }
  }
  const seen = new Set<string>();
  const sets: NodeSet[] = [];
  for (const { id, group } of nodes) {
    if (seen.has(id)) {
      continue;
    }
    seen.add(id);
    const ids = [id];
    // The list grows while it is read.
    for (const current of ids) {
      for (const next of neighbours.get(current)!) {
        if (!seen.has(next)) {
          seen.add(next);
          ids.push(next);
        }
      }
    }
    sets.push({ group, ids });
  }
  return sets;
}

function layoutSet(
  ids: string[],
  edges: GraphLayoutEdge[],
  { nodeWidth: width, nodeHeight: height, direction = 'right' }: GraphLayoutOptions,
): Box {
  if (ids.length === 1) {
    return { width, height, positions: new Map([[ids[0]!, { x: 0, y: 0 }]]) };
  }
  const graph = new graphlib.Graph();
  graph.setGraph({
    rankdir: direction === 'right' ? 'LR' : 'TB',
    nodesep: NODE_GAP,
    ranksep: LAYER_GAP,
  });
  graph.setDefaultEdgeLabel(() => ({}));
  ids.forEach((id) => graph.setNode(id, { width, height }));
  edges.forEach(({ source, target }) => graph.setEdge(source, target));
  layout(graph);

  // dagre places the centre of a node.
  const corners = ids.map((id) => {
    const { x, y } = graph.node(id) as Point;
    return { id, x: x - width / 2, y: y - height / 2 };
  });
  const left = Math.min(...corners.map(({ x }) => x));
  const top = Math.min(...corners.map(({ y }) => y));
  return {
    width: Math.max(...corners.map(({ x }) => x)) - left + width,
    height: Math.max(...corners.map(({ y }) => y)) - top + height,
    positions: new Map(corners.map(({ id, x, y }) => [id, { x: x - left, y: y - top }])),
  };
}

/** Places boxes in rows, the highest first, so that the result has about the given ratio. */
function pack(boxes: Box[], aspectRatio: number, gap: number): Box & { frames: GraphFrame[] } {
  const area = boxes.reduce((sum, box) => sum + (box.width + gap) * (box.height + gap), 0);
  const maxWidth = Math.max(Math.sqrt(area * aspectRatio), ...boxes.map(({ width }) => width));
  const positions = new Map<string, Point>();
  const frames: GraphFrame[] = [];
  let [x, y, rowHeight, width] = [0, 0, 0, 0];
  for (const box of [...boxes].sort((a, b) => b.height - a.height)) {
    if (x > 0 && x + box.width > maxWidth) {
      x = 0;
      y += rowHeight + gap;
      rowHeight = 0;
    }
    move(box.positions, x, y).forEach((point, id) => positions.set(id, point));
    if (box.group !== undefined) {
      frames.push({ group: box.group, x, y, width: box.width, height: box.height });
    }
    rowHeight = Math.max(rowHeight, box.height);
    width = Math.max(width, x + box.width);
    x += box.width + gap;
  }
  return { positions, frames, width, height: y + rowHeight };
}

const move = (positions: Map<string, Point>, x: number, y: number): Map<string, Point> =>
  new Map([...positions].map(([id, point]) => [id, { x: point.x + x, y: point.y + y }]));
