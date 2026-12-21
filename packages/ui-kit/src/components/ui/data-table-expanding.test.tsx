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
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { DataTable, type DataTableProps } from './data-table';
import type { ColumnDef } from './data-table-types';

interface Workspace {
  name: string;
  children?: Workspace[];
}

const TREE: Workspace[] = [
  { name: 'platform', children: [{ name: 'platform-dev' }, { name: 'platform-prod' }] },
  { name: 'billing' },
];

const COLUMNS: ColumnDef<Workspace, unknown>[] = [
  {
    accessorKey: 'name',
    header: 'Name',
    cell: ({ row }) => (
      <span style={{ paddingLeft: `${row.depth}rem` }}>
        {row.getCanExpand() ? (
          <button
            type="button"
            aria-expanded={row.getIsExpanded()}
            onClick={() => row.toggleExpanded()}
          >
            Toggle {row.original.name}
          </button>
        ) : null}
        {row.original.name}
      </span>
    ),
  },
];

const tree = (props: Partial<DataTableProps<Workspace>> = {}) => (
  <DataTable
    data={TREE}
    columns={COLUMNS}
    getSubRows={(row) => row.children}
    getRowId={(row) => row.name}
    enableSearch={false}
    {...props}
  />
);

describe('DataTable, expanding', () => {
  it('shows only the top level until a row is expanded', () => {
    render(tree());

    expect(screen.queryByText('platform-dev')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Toggle billing' })).not.toBeInTheDocument();
  });

  it('renders the sub-rows of an expanded row beneath it', async () => {
    render(tree());

    await userEvent.click(screen.getByRole('button', { name: 'Toggle platform' }));

    expect(screen.getByRole('button', { name: 'Toggle platform' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getAllByRole('row').map((row) => row.textContent)).toEqual([
      'Name',
      'Toggle platformplatform',
      'platform-dev',
      'platform-prod',
      'billing',
    ]);
  });

  it('counts the expanded rows in aria-rowcount', async () => {
    render(tree());
    expect(screen.getByRole('table')).toHaveAttribute('aria-rowcount', '2');

    await userEvent.click(screen.getByRole('button', { name: 'Toggle platform' }));

    expect(screen.getByRole('table')).toHaveAttribute('aria-rowcount', '4');
  });

  /*
   * A tree that loads children on demand has none to show before the first
   * expand, so "has sub-rows" cannot be what makes a row expandable.
   */
  it('lets a row expand before its sub-rows have loaded', async () => {
    const unloaded = [{ name: 'platform' }];
    const { rerender } = render(tree({ data: unloaded, getRowCanExpand: () => true }));

    await userEvent.click(screen.getByRole('button', { name: 'Toggle platform' }));
    rerender(tree({ data: TREE.slice(0, 1), getRowCanExpand: () => true }));

    expect(screen.getByText('platform-dev')).toBeInTheDocument();
  });

  // Documented on `getSubRows`: search is TanStack's root-first filter.
  it('does not find a child through search when its parent does not match', async () => {
    render(tree({ enableSearch: true }));
    await userEvent.click(screen.getByRole('button', { name: 'Toggle platform' }));

    await userEvent.type(screen.getByRole('textbox', { name: 'Search…' }), 'prod');

    expect(screen.queryByText('platform-prod')).not.toBeInTheDocument();
  });

  /*
   * TanStack collapses every row when `data` changes, a render later. Loading
   * one row's children is such a change, so without this the row a user just
   * opened would close as soon as its children arrived.
   */
  it('keeps rows expanded when data changes', async () => {
    const { rerender } = render(tree());
    await userEvent.click(screen.getByRole('button', { name: 'Toggle platform' }));

    rerender(tree({ data: [...TREE] }));
    await act(() => Promise.resolve());

    expect(screen.getByText('platform-dev')).toBeInTheDocument();
  });
});
