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
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { DataTable } from './data-table';
import type { ColumnDef } from './data-table-types';

interface Resource {
  name: string;
  namespace: string;
}

const COLUMNS: ColumnDef<Resource, unknown>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'namespace', header: 'Namespace' },
  { id: 'actions', header: () => <span>Actions</span>, cell: () => 'edit' },
];

const DATA: Resource[] = [{ name: 'orders-db', namespace: 'payments' }];

describe('DataTable stacked layout', () => {
  /*
   * jsdom does not apply breakpoints, so these check the markup: the label is
   * there for the stacked layout and hidden from the breakpoint up.
   */
  it('labels each cell with its column header below the breakpoint', () => {
    render(<DataTable data={DATA} columns={COLUMNS} stackBelow="lg" enableSearch={false} />);

    const [, row] = screen.getAllByRole('row');
    const [name, namespace, actions] = within(row!).getAllByRole('cell');

    expect(name).toHaveTextContent(/^orders-db$/);
    expect(namespace).toHaveTextContent('Namespace:payments');
    expect(within(namespace!).getByText('Namespace:')).toHaveClass('lg:hidden');
    expect(actions).toHaveTextContent(/^edit$/);
    expect(screen.getAllByRole('rowgroup')[0]).toHaveClass('hidden', 'lg:table-header-group');
  });

  it('adds nothing without stackBelow', () => {
    render(<DataTable data={DATA} columns={COLUMNS} enableSearch={false} />);

    expect(screen.queryByText('Namespace:')).not.toBeInTheDocument();
    expect(screen.getAllByRole('rowgroup')[0]).not.toHaveClass('hidden');
  });
});
