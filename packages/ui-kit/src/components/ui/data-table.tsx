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

import { useTable } from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Columns3, Search } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

import { cn } from '../../lib/utils.js';
import { Button } from './button.js';
import { DataTableColumnHeader, ariaSort } from './data-table-column-header.js';
import { dataTableFeatures } from './data-table-features.js';
import { DataTablePagination } from './data-table-pagination.js';
import {
  flexRender,
  type ColumnDef,
  type RowData,
  type SortingState,
  type TableInstance,
} from './data-table-types.js';
import { EmptyState } from './empty-state.js';
import { ErrorState } from './error-state.js';
import { Input } from './input.js';
import { MenuCheckboxItem, Menu, MenuContent, MenuTrigger } from './menu.js';
import { Skeleton } from './skeleton.js';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './table.js';

export interface DataTableProps<TData extends RowData> {
  data: readonly TData[];
  /*
   * `any` for the cell-value parameter, deliberately, and it is the only one
   * in the public props.
   *
   * A real column list is heterogeneous — one column accesses a string, the
   * next a number, the next has no accessor at all — so there is no single
   * value type to name. `never` was the previous attempt: it makes an
   * already-built array assignable, but TypeScript still checks each object
   * literal against it, so every consumer has to write
   * `as ColumnDef<Row, never>[]`. Ten of this package's own stories and tests
   * did exactly that, and one product grew a wrapper component whose main job
   * was to hide the cast. `any` is TanStack's own documented type for this
   * prop, and the cost is contained: it is one parameter of one prop, and
   * `TData` — the part that catches real mistakes, like an `accessorKey`
   * naming a field the row does not have, even in a plain object — stays
   * strict.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- see above
  columns: ColumnDef<TData, any>[];

  /* ---------------------------------------------------------------- states */
  /** Renders skeleton rows instead of the body. */
  loading?: boolean;
  /** Replaces the whole table with an `ErrorState`. */
  error?: unknown;
  onRetry?: () => void;
  /** Replaces the body when there are no rows. Defaults to an `EmptyState`. */
  empty?: ReactNode;
  emptyMessage?: string;

  /* --------------------------------------------------------------- toolbar */
  enableSearch?: boolean;
  searchPlaceholder?: string;
  /** Extra toolbar content — `FilterSelect`s, a "New" button. */
  toolbar?: ReactNode;
  enableColumnVisibility?: boolean;

  /* -------------------------------------------------------------- rows */
  enableRowSelection?: boolean;
  /**
   * Stable row identity. Without it TanStack keys rows by index, so selection
   * follows the *position* and a refetch that reorders the list moves the
   * ticks to different resources.
   */
  getRowId?: (row: TData) => string;
  onRowClick?: (row: TData) => void;
  initialSorting?: SortingState;
  /**
   * Nested rows, for a tree. Expanded rows render beneath their parent and
   * page with the rest. The table draws no toggle: a cell renders its own
   * from `row.getCanExpand()` and `row.toggleExpanded()`, and indents by
   * `row.depth`. Pass `getRowId` too, or the expanded rows follow position.
   *
   * Search matches top-level rows only: a child whose parent does not match
   * is not found, expanded or not. Turn search off for a tree whose children
   * are what people look for.
   */
  getSubRows?: (row: TData) => readonly TData[] | undefined;
  /**
   * Whether a row can expand. Defaults to having sub-rows; override it for
   * children that load on demand and are not there until the first expand.
   */
  getRowCanExpand?: (row: TData) => boolean;

  /* ------------------------------------------------------- size strategy */
  /**
   * Client-side paging. On by default: a namespace with 4 000 secrets renders
   * 4 000 rows otherwise.
   */
  pagination?: boolean;
  pageSize?: number;
  /**
   * Renders only the visible rows instead of paging. For an append-only stream
   * — the event feed — where paging fights the data. Mutually exclusive with
   * `pagination`; setting both prefers virtualization.
   */
  virtualize?: boolean;
  /** Height of the scroll container when virtualizing. */
  virtualizeHeight?: string;

  /* --------------------------------------------------------------- layout */
  /**
   * Below this breakpoint each row stacks into a card: the header row hides
   * and every cell is labelled with its column's header. For tables whose
   * columns do not fit a phone even with horizontal scroll, such as long names
   * or wrapping labels.
   *
   * The first column is the card's title and gets no label, and neither does
   * a column whose header is not a string. Sorting is not reachable while
   * stacked, because it lives in the hidden header row.
   */
  stackBelow?: StackBreakpoint;

  /** Describes the table for screen readers. Strongly recommended. */
  caption?: string;
  className?: string;
  'data-testid'?: string;
}

const ESTIMATED_ROW_HEIGHT = 41;

export type StackBreakpoint = 'sm' | 'md' | 'lg';

// Whole class names, so Tailwind finds them when it scans the published code.
const STACKED = {
  sm: {
    table: 'block sm:table',
    head: 'hidden sm:table-header-group',
    body: 'block sm:table-row-group',
    row: 'block py-2 sm:table-row sm:py-0',
    cell: 'block py-1 sm:table-cell sm:py-2',
    label: 'sm:hidden',
  },
  md: {
    table: 'block md:table',
    head: 'hidden md:table-header-group',
    body: 'block md:table-row-group',
    row: 'block py-2 md:table-row md:py-0',
    cell: 'block py-1 md:table-cell md:py-2',
    label: 'md:hidden',
  },
  lg: {
    table: 'block lg:table',
    head: 'hidden lg:table-header-group',
    body: 'block lg:table-row-group',
    row: 'block py-2 lg:table-row lg:py-0',
    cell: 'block py-1 lg:table-cell lg:py-2',
    label: 'lg:hidden',
  },
} satisfies Record<StackBreakpoint, Record<string, string>>;

/**
 * DataTable — the resource list, once.
 *
 * One product has one of these (search, sort, column visibility, selection,
 * optional virtualization) and the other has five near-copies, one per
 * resource kind. This is their union, and what it fixes on the
 * way:
 *
 * - **`aria-sort` on the `<th>`.** Neither app sets it, so a screen reader is
 *   never told a column is sorted, let alone which way.
 * - **The column-visibility menu is a menu.** One product's is a `<div>` of
 *   `<label>`s toggled by `useState`, with no escape handling, no focus
 *   management, and no click-outside — it stays open until you click it again.
 * - **`onRowClick` does not make the row a button.** A clickable `<tr>` is
 *   unreachable by keyboard, and making the row itself focusable breaks the
 *   grid semantics. The cue is that the row is a *shortcut*: the first cell
 *   should contain a real link, and `onRowClick` is the convenience on top of
 *   it. That is why this prop does not add `tabIndex` — if it is your only way
 *   into the detail page, put a link in the row.
 * - **Only clickable rows look clickable.** `onRowClick` is what makes a row
 *   `interactive`: the hover highlight and the pointer appear together, and a
 *   table without it stays visually inert. Both apps highlight every row on
 *   hover regardless, which tells the user nothing — a read-only table and a
 *   navigable one are indistinguishable until you click one and find out.
 *   Interactive rows are `group/row`, so the link in the first cell can
 *   `group-hover/row:underline` and the row reads as a single target.
 * - **Selection survives a refetch,** given `getRowId`.
 *
 * Deliberately client-side. Server-side paging and filtering need the table
 * state hoisted into the URL and the query, and that is the consumer's
 * concern — pass `pagination={false}` and drive `data` yourself.
 */
export function DataTable<TData extends RowData>({
  data,
  columns,
  loading = false,
  error,
  onRetry,
  empty,
  emptyMessage = 'Nothing to show yet.',
  enableSearch = true,
  searchPlaceholder = 'Search…',
  toolbar,
  enableColumnVisibility = false,
  enableRowSelection = false,
  getRowId,
  onRowClick,
  initialSorting = [],
  getSubRows,
  getRowCanExpand,
  pagination = true,
  pageSize = 25,
  virtualize = false,
  virtualizeHeight = '32rem',
  stackBelow,
  caption,
  className,
  'data-testid': testId = 'data-table',
}: DataTableProps<TData>) {
  const paginated = pagination && !virtualize;
  const stacked = stackBelow ? STACKED[stackBelow] : undefined;

  const [sorting, setSorting] = useState(initialSorting);

  const table: TableInstance<TData> = useTable({
    features: dataTableFeatures,
    data,
    columns,
    initialState: { pagination: { pageIndex: 0, pageSize } },
    state: { sorting },
    // A new order puts different records on every page, so start from the top.
    onSortingChange: (updater) => {
      setSorting(updater);
      table.setPageIndex(0);
    },
    globalFilterFn: 'includesString',
    // The paginated row model is always registered; this bypasses it.
    manualPagination: !paginated,
    /*
     * TanStack returns to page 1 whenever `data` changes, and a list that
     * polls hands over a new array on every refetch, so page 2 could not be
     * read for longer than one poll. A new search or sort still starts from
     * page 1, and the layout effect below leaves a page the rows no longer
     * reach.
     */
    autoResetPageIndex: false,
    // Same reset for expanded rows: loading a row's children changes `data`.
    autoResetExpanded: false,
    enableRowSelection,
    getRowId,
    getSubRows,
    getRowCanExpand: getRowCanExpand ? (row) => getRowCanExpand(row.original) : undefined,
  });

  const { pageIndex } = table.state.pagination;
  const pageCount = table.getPageCount();
  // Before paint, or the empty state flashes for a frame on the way back.
  useLayoutEffect(() => {
    if (paginated && pageIndex > 0 && pageIndex >= pageCount) {
      table.setPageIndex(Math.max(0, pageCount - 1));
    }
  }, [table, paginated, pageIndex, pageCount]);

  const visibleRows = table.getRowModel().rows;
  const leafColumns = table.getVisibleLeafColumns();
  const columnCount = leafColumns.length;

  const scrollRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line react-hooks/incompatible-library -- useVirtualizer returns a new instance each render by design
  const virtualizer = useVirtualizer({
    count: visibleRows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ESTIMATED_ROW_HEIGHT,
    enabled: virtualize,
    overscan: 12,
  });

  if (error) {
    return (
      <div className={cn('rounded-lg border border-border', className)} data-testid={testId}>
        <ErrorState
          error={error}
          onRetry={onRetry}
          title="Could not load this list"
          className="border-0"
        />
      </div>
    );
  }

  const virtualRows = virtualize ? virtualizer.getVirtualItems() : [];
  const paddingTop = virtualRows.length > 0 ? (virtualRows[0]?.start ?? 0) : 0;
  const paddingBottom =
    virtualRows.length > 0
      ? virtualizer.getTotalSize() - (virtualRows[virtualRows.length - 1]?.end ?? 0)
      : 0;

  const bodyRows = virtualize
    ? virtualRows.map((virtualRow) => ({
        row: visibleRows[virtualRow.index]!,
        index: virtualRow.index,
      }))
    : visibleRows.map((row, index) => ({ row, index }));

  const tableElement = (
    <Table
      /*
       * `aria-rowcount` is the total, not the rendered count — that is the
       * whole point of it when rows are virtualized or paged. Each row then
       * carries its absolute `aria-rowindex`, 1-based and offset by the header
       * row, so "row 340 of 4000" is announced correctly even though only
       * fifteen `<tr>`s exist.
       */
      aria-rowcount={table.getPrePaginatedRowModel().rows.length}
      className={stacked?.table}
    >
      {caption ? <caption className="sr-only">{caption}</caption> : null}
      <TableHeader className={stacked?.head}>
        {table.getHeaderGroups().map((headerGroup) => (
          <TableRow key={headerGroup.id} aria-rowindex={1}>
            {headerGroup.headers.map((header) => (
              <TableHead
                key={header.id}
                aria-sort={ariaSort(header.column)}
                colSpan={header.colSpan}
                style={header.getSize() === 150 ? undefined : { width: header.getSize() }}
              >
                {header.isPlaceholder ? null : header.column.getCanSort() ? (
                  /*
                   * A header rendered as a plain string still gets the
                   * sort affordance, so a column definition does not have
                   * to opt into `DataTableColumnHeader` by hand to be
                   * sortable — which is where both apps' tables diverge
                   * from each other today.
                   */
                  typeof header.column.columnDef.header === 'string' ? (
                    <DataTableColumnHeader column={header.column}>
                      {header.column.columnDef.header}
                    </DataTableColumnHeader>
                  ) : (
                    flexRender(header.column.columnDef.header, header.getContext())
                  )
                ) : (
                  flexRender(header.column.columnDef.header, header.getContext())
                )}
              </TableHead>
            ))}
          </TableRow>
        ))}
      </TableHeader>

      <TableBody className={stacked?.body}>
        {loading ? (
          Array.from({ length: 5 }, (_, rowIndex) => (
            <TableRow key={`skeleton-${rowIndex}`} className={stacked?.row}>
              {leafColumns.map((column) => (
                <TableCell key={column.id} className={stacked?.cell}>
                  <Skeleton className="h-4 w-full" />
                </TableCell>
              ))}
            </TableRow>
          ))
        ) : visibleRows.length === 0 ? (
          <TableRow>
            <TableCell colSpan={columnCount} className="p-0">
              {empty ?? <EmptyState title={emptyMessage} icon={<Search />} />}
            </TableCell>
          </TableRow>
        ) : (
          <>
            {paddingTop > 0 ? (
              <tr aria-hidden="true">
                <td colSpan={columnCount} style={{ height: paddingTop }} />
              </tr>
            ) : null}

            {bodyRows.map(({ row, index }) => (
              <TableRow
                key={row.id}
                aria-rowindex={index + 2}
                /*
                 * Row identity in the DOM, so an end-to-end suite can address
                 * a row by *what it is* rather than where it sits. Without it
                 * the only handle is the visual position, and a test that
                 * clicks "the second row" starts failing the moment sorting,
                 * paging or a refetch reorders the list. Falls back to
                 * TanStack's row id, which is the index unless `getRowId` was
                 * given — so pass `getRowId` if you intend to select on this.
                 */
                data-row-id={row.id}
                data-state={row.getIsSelected() ? 'selected' : undefined}
                onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                interactive={!!onRowClick}
                className={stacked?.row}
              >
                {row.getVisibleCells().map((cell, cellIndex) => {
                  const { header } = cell.column.columnDef;
                  return (
                    <TableCell key={cell.id} className={stacked?.cell}>
                      {stacked && cellIndex > 0 && typeof header === 'string' ? (
                        <span className={cn('mr-2 text-xs text-muted-foreground', stacked.label)}>
                          {header}:
                        </span>
                      ) : null}
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}

            {paddingBottom > 0 ? (
              <tr aria-hidden="true">
                <td colSpan={columnCount} style={{ height: paddingBottom }} />
              </tr>
            ) : null}
          </>
        )}
      </TableBody>
    </Table>
  );

  return (
    <div
      data-slot="data-table"
      data-testid={testId}
      aria-busy={loading || undefined}
      className={cn('flex flex-col rounded-lg border border-border bg-background', className)}
    >
      {enableSearch || toolbar || enableColumnVisibility ? (
        <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
          {enableSearch ? (
            <Input
              size="sm"
              value={(table.state.globalFilter as string | undefined) ?? ''}
              onChange={(event) => {
                table.setGlobalFilter(event.target.value);
                table.setPageIndex(0);
              }}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              startAdornment={<Search />}
              className="max-w-xs"
              data-testid={`${testId}-search`}
            />
          ) : null}

          <div className="flex flex-1 flex-wrap items-center gap-2">{toolbar}</div>

          {enableColumnVisibility ? (
            <Menu>
              <MenuTrigger
                render={
                  <Button variant="outline" size="sm" data-testid={`${testId}-columns`}>
                    <Columns3 />
                    Columns
                  </Button>
                }
              />
              <MenuContent className="min-w-48">
                {table
                  .getAllLeafColumns()
                  .filter((column) => column.getCanHide())
                  .map((column) => (
                    <MenuCheckboxItem
                      key={column.id}
                      checked={column.getIsVisible()}
                      onCheckedChange={(checked) => column.toggleVisibility(checked)}
                      /* `closeOnClick={false}` so toggling three columns is
                       * three clicks, not three reopenings of the menu. */
                      closeOnClick={false}
                    >
                      {typeof column.columnDef.header === 'string'
                        ? column.columnDef.header
                        : column.id}
                    </MenuCheckboxItem>
                  ))}
              </MenuContent>
            </Menu>
          ) : null}
        </div>
      ) : null}

      {virtualize ? (
        <div ref={scrollRef} style={{ maxHeight: virtualizeHeight }} className="overflow-auto">
          {tableElement}
        </div>
      ) : (
        tableElement
      )}

      {paginated && visibleRows.length > 0 ? (
        <DataTablePagination table={table} showSelectionCount={enableRowSelection} />
      ) : null}
    </div>
  );
}
