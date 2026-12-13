import { useState } from 'react';
import { flexRender } from '@tanstack/react-table';
import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useLegacyTable,
  type LegacyColumnDef,
} from '@tanstack/react-table/legacy';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Search,
} from 'lucide-react';

import type { RowData } from '@tanstack/react-table';

export interface DataTableProps<TData extends RowData> {
  data: TData[];
  columns: Array<LegacyColumnDef<TData, any>>;
  searchPlaceholder?: string;
  initialPageSize?: number;
  emptyMessage?: string;
  caption?: string;
  onRowClick?: (row: TData) => void;
  toolbarExtra?: React.ReactNode;
}

export function DataTable<TData extends RowData>({
  data,
  columns,
  searchPlaceholder = 'Filter records...',
  initialPageSize = 10,
  emptyMessage = 'No records match the current filter.',
  caption,
  onRowClick,
  toolbarExtra,
}: DataTableProps<TData>) {
  const [globalFilter, setGlobalFilter] = useState('');
  const [sorting, setSorting] = useState<Array<{ id: string; desc: boolean }>>([]);
  const [columnVisibility, setColumnVisibility] = useState<Record<string, boolean>>({});
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: initialPageSize });
  const [columnsMenuOpen, setColumnsMenuOpen] = useState(false);

  const table = useLegacyTable<TData>({
    data,
    columns,
    state: {
      globalFilter,
      sorting,
      columnVisibility,
      pagination,
    },
    onGlobalFilterChange: (updater) => {
      setGlobalFilter((prev) => (typeof updater === 'function' ? updater(prev) : updater));
      setPagination((p) => ({ ...p, pageIndex: 0 }));
    },
    onSortingChange: (updater) => {
      setSorting((prev) => (typeof updater === 'function' ? updater(prev) : updater));
    },
    onColumnVisibilityChange: (updater) => {
      setColumnVisibility((prev) => (typeof updater === 'function' ? updater(prev) : updater));
    },
    onPaginationChange: (updater) => {
      setPagination((prev) => (typeof updater === 'function' ? updater(prev) : updater));
    },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const filteredRowCount = table.getFilteredRowModel().rows.length;
  const pageCount = Math.max(1, table.getPageCount());
  const currentPage = table.getState().pagination.pageIndex + 1;

  return (
    <div className="rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 overflow-hidden">
      {/* Toolbar */}
      <div className="p-3.5 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={globalFilter ?? ''}
            onChange={(e) => {
              setGlobalFilter(e.target.value);
              setPagination((p) => ({ ...p, pageIndex: 0 }));
            }}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 text-xs text-[#09090B] dark:text-[#F4F4F2] placeholder:text-zinc-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {toolbarExtra}
          <div className="relative">
            <button
              type="button"
              onClick={() => setColumnsMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#09090B] text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:border-[#09090B] dark:hover:border-[#B8F34A] cursor-pointer whitespace-nowrap"
            >
              <Columns3 className="w-3.5 h-3.5" />
              Columns
            </button>
            {columnsMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-48 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-700 shadow-lg p-2 z-20 space-y-1">
                {table
                  .getAllLeafColumns()
                  .filter((col) => col.getCanHide())
                  .map((col) => (
                    <label
                      key={col.id}
                      className="flex items-center gap-2 px-2 py-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs text-zinc-700 dark:text-zinc-200 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={col.getIsVisible()}
                        onChange={col.getToggleVisibilityHandler()}
                        className="accent-[#09090B] dark:accent-[#B8F34A]"
                      />
                      <span className="truncate">
                        {typeof col.columnDef.header === 'string' ? col.columnDef.header : col.id}
                      </span>
                    </label>
                  ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Responsive Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead className="bg-zinc-50 dark:bg-[#09090B] border-b border-zinc-200 dark:border-zinc-800">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const sorted = header.column.getIsSorted();
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      className="px-3.5 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 whitespace-nowrap select-none"
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="inline-flex items-center gap-1 hover:text-[#09090B] dark:hover:text-[#B8F34A] cursor-pointer"
                        >
                          <span>
                            {flexRender(header.column.columnDef.header, header.getContext())}
                          </span>
                          {sorted === 'asc' ? (
                            <ArrowUp className="w-3 h-3 text-[#09090B] dark:text-[#B8F34A]" />
                          ) : sorted === 'desc' ? (
                            <ArrowDown className="w-3 h-3 text-[#09090B] dark:text-[#B8F34A]" />
                          ) : (
                            <ArrowUpDown className="w-3 h-3 opacity-45" />
                          )}
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td
                  colSpan={table.getVisibleLeafColumns().length}
                  className="px-4 py-10 text-center text-xs text-zinc-500 dark:text-zinc-400"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                  className={`transition-colors ${
                    onRowClick
                      ? 'cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                      : 'hover:bg-zinc-50/60 dark:hover:bg-zinc-800/25'
                  }`}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className="px-3.5 py-2.5 text-zinc-800 dark:text-zinc-200 align-top"
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="px-3.5 py-2.5 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#09090B]/70 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
        <span className="tabular-nums">
          {filteredRowCount} record{filteredRowCount === 1 ? '' : 's'} · Page {currentPage} of{' '}
          {pageCount}
        </span>

        <div className="flex items-center gap-2">
          <select
            aria-label="Rows per page"
            value={table.getState().pagination.pageSize}
            onChange={(e) => table.setPageSize(Number(e.target.value))}
            className="px-2 py-1 rounded bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-700 text-[11px] text-zinc-700 dark:text-zinc-200"
          >
            {[10, 20, 50].map((size) => (
              <option key={size} value={size}>
                {size} / page
              </option>
            ))}
          </select>

          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              aria-label="Previous page"
              className="p-1 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#111317] disabled:opacity-40 hover:border-[#09090B] dark:hover:border-[#B8F34A] cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              aria-label="Next page"
              className="p-1 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#111317] disabled:opacity-40 hover:border-[#09090B] dark:hover:border-[#B8F34A] cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
