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
import { describe, expect, it } from 'vitest';

import { layoutGraph } from './graph-layout';

const SIZE = { nodeWidth: 100, nodeHeight: 40 };
const nodes = (...ids: string[]) => ids.map((id) => ({ id }));

describe('layoutGraph', () => {
  it('places nodes in the direction of the edges', () => {
    const edges = [
      { source: 'a', target: 'b' },
      { source: 'b', target: 'c' },
    ];
    const right = layoutGraph(nodes('c', 'b', 'a'), edges, SIZE).positions;
    expect(right.get('a')!.x + 100).toBeLessThan(right.get('b')!.x);
    expect(right.get('b')!.x + 100).toBeLessThan(right.get('c')!.x);

    const down = layoutGraph(nodes('a', 'b', 'c'), edges, { ...SIZE, direction: 'down' }).positions;
    expect(down.get('a')!.y + 40).toBeLessThan(down.get('b')!.y);
  });

  it('never lets nodes overlap, also with circles and many sets', () => {
    const ids = Array.from({ length: 60 }, (_, i) => `n${i}`);
    const edges = ids.flatMap((source, i) =>
      i % 5 ? [{ source, target: `n${i - 1}` }] : [{ source, target: `n${i + 4}` }],
    );
    const { positions } = layoutGraph(
      ids.map((id, i) => ({ id, group: i < 20 ? 'one' : undefined })),
      edges,
      SIZE,
    );
    const points = [...positions.values()];
    expect(points).toHaveLength(60);
    points.forEach((a, i) =>
      points.slice(i + 1).forEach((b) => {
        expect(Math.abs(a.x - b.x) >= 100 || Math.abs(a.y - b.y) >= 40).toBe(true);
      }),
    );
  });

  it('puts a frame around the nodes of a group, and nothing else', () => {
    const { positions, frames } = layoutGraph(
      [
        { id: 'a', group: 'shop' },
        { id: 'b', group: 'shop' },
        { id: 'c' },
        { id: 'd', group: 'other' },
      ],
      [
        { source: 'a', target: 'c' },
        { source: 'a', target: 'd' },
      ],
      SIZE,
    );
    expect(frames.map(({ group }) => group).sort()).toEqual(['other', 'shop']);
    const frame = frames.find(({ group }) => group === 'shop')!;
    const isInside = (id: string): boolean => {
      const { x, y } = positions.get(id)!;
      return (
        x >= frame.x &&
        y >= frame.y &&
        x + 100 <= frame.x + frame.width &&
        y + 40 <= frame.y + frame.height
      );
    };
    expect(['a', 'b', 'c', 'd'].filter(isInside)).toEqual(['a', 'b']);
  });

  it('ignores edges to unknown nodes, and copes with an empty graph', () => {
    const edges = [
      { source: 'a', target: 'x' },
      { source: 'x', target: 'a' },
    ];
    expect(layoutGraph(nodes('a'), edges, SIZE).positions.get('a')).toEqual({ x: 0, y: 0 });
    expect(layoutGraph([], [], SIZE)).toEqual({ positions: new Map(), frames: [] });
  });

  it('is about as wide as asked for', () => {
    const ids = Array.from({ length: 100 }, (_, i) => `n${i}`);
    const { positions } = layoutGraph(nodes(...ids), [], { ...SIZE, aspectRatio: 2 });
    const points = [...positions.values()];
    const width = Math.max(...points.map(({ x }) => x)) + 100;
    const height = Math.max(...points.map(({ y }) => y)) + 40;
    expect(width / height).toBeGreaterThan(1.3);
    expect(width / height).toBeLessThan(2.7);
  });
});
