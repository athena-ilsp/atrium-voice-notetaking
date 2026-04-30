import { useState, useEffect } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
} from '@tanstack/react-table';
import { useIsMobile } from "../hooks/useIsMobile.js";
import { ChevronUp, ChevronDown } from 'lucide-react';

export default function DataTable({ data, columns, onRowClick, initialSorting = [] }) {
  const [sorting, setSorting] = useState(initialSorting);
  const [globalFilter, setGlobalFilter] = useState('');
  //code for hiding columns on mobile
  const isMobile = useIsMobile();
  const [columnVisibility, setColumnVisibility] = useState({});

  useEffect(() => {
    console.log("isMobile:", isMobile);
    const visibility = {};

    columns.forEach((col) => {
      if (col.id && col.meta?.hideOnMobile) {
        visibility[col.id] = !isMobile;
      }
    });

    setColumnVisibility(visibility);
  }, [isMobile]);

  //end of mobile hiding columns

  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      globalFilter,
      columnVisibility
    },
    onColumnVisibilityChange: setColumnVisibility,
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    initialState: {
      pagination: {
        pageSize: 10,
      },
      sorting: initialSorting,
    },
  });

  return (
    <div className="w-full ">
      {/* Search Filter */}
      <div className="flex mb-4">
        <div>
        <input
          type="text"
          value={globalFilter ?? ''}
          onChange={(e) => setGlobalFilter(e.target.value)}
          placeholder="Search all columns..."
          className="px-3 py-2 border border-gray-300 rounded-md w-full max-w-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        </div>
        <div className="ml-auto text-xs pt-4">By default, the columns are sorted by creation date.</div>
      </div>

      {/* Table */}
      <div className="mobile-sort flex flex-col gap-2 sm:hidden mb-4">
        {table.getHeaderGroups().map((headerGroup) => (
          <div className="sort-wrapper flex flex-col gap-1" key={headerGroup.id}>
            {headerGroup.headers.map((header) => (
              <button
                key={header.id}
                type="button"
                className="flex items-center justify-between px-3 py-2 text-xs bg-gray-100 rounded hover:bg-blue-100 transition"
                onClick={header.column.getToggleSortingHandler()}
              >
                <span>{flexRender(header.column.columnDef.header, header.getContext())}</span>
                <span>
                  {header.column.getIsSorted() === 'asc'
                    ? '🔼'
                    : header.column.getIsSorted() === 'desc'
                      ? '🔽'
                      : ''}
                </span>
              </button>
            ))}
          </div>
        ))}
      </div>

      <div className="overflow-x-auto overflow-y-hidden rounded-lg border border-gray-200 shadow-md">
        <table className="w-full border-collapse bg-white text-center text-sm text-gray-500">
          <thead className="bg-slate-100 text-slate-700">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id} className="border-b hover:bg-slate-50">
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    scope="col"
                    className="px-6 py-4 font-medium text-gray-900 text-center"
                    onClick={header.column.getToggleSortingHandler()}
                  >
                    <div className="flex justify-center items-center gap-2 cursor-pointer">
                      {flexRender(
                        header.column.columnDef.header,
                        header.getContext()
                      )}
                      {/* Sort Direction Indicator */}
                      <span>
                        {header.column.getIsSorted() === 'asc' ? <ChevronUp size={14} className="inline ml-1" /> :
                          header.column.getIsSorted() === 'desc' ? <ChevronDown size={14} className="inline ml-1" /> : ''}
                      </span>
                    </div>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-gray-100 border-t border-gray-100">
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  className="hover:bg-blue-100 active:bg-blue-200 cursor-pointer transition-colors duration-150 text-gray-700"
                  onClick={() => {
                    //console.log('Row clicked:', row.original);
                    if (onRowClick) onRowClick(row.original);
                  }}
                >
                  {row.getVisibleCells().map((cell) => (
                   
                    <td key={cell.id} 
                      className= {(cell.column.id=='annotation')?"text-center px-6 py-4":"px-6 py-4"}
                      data-label={cell.column.columnDef.header}
                      onClick={(e) => {
                        // Handle checkbox column ONLY
                        if (cell.column.id === "select") {                         
                          e.stopPropagation();
                          //handleRowSelect(row.original.id);
                        }                        
                      }}                       
                      >
                   
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                      
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={columns.length} className="px-6 py-4 text-center">
                  No results found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between mt-4">
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-700">
            Page{' '}
            <strong>
              {table.getState().pagination.pageIndex + 1} of{' '}
              {table.getPageCount()}
            </strong>
          </span>
          <select
            value={table.getState().pagination.pageSize}
            onChange={(e) => {
              table.setPageSize(Number(e.target.value));
            }}
            className="px-2 py-1 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {[5, 10, 20, 30, 40, 50].map((pageSize) => (
              <option key={pageSize} value={pageSize}>
                Show {pageSize}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => table.setPageIndex(0)}
            disabled={!table.getCanPreviousPage()}
            className={`px-3 py-1 rounded-md text-sm ${!table.getCanPreviousPage()
                ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                : 'bg-blue-500 text-white hover:bg-blue-600'
              }`}
          >
            {'<<'}
          </button>
          <button
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            className={`px-3 py-1 rounded-md text-sm ${!table.getCanPreviousPage()
                ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                : 'bg-blue-500 text-white hover:bg-blue-600'
              }`}
          >
            {'<'}
          </button>
          <button
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            className={`px-3 py-1 rounded-md text-sm ${!table.getCanNextPage()
                ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                : 'bg-blue-500 text-white hover:bg-blue-600'
              }`}
          >
            {'>'}
          </button>
          <button
            onClick={() => table.setPageIndex(table.getPageCount() - 1)}
            disabled={!table.getCanNextPage()}
            className={`px-3 py-1 rounded-md text-sm ${!table.getCanNextPage()
                ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                : 'bg-blue-500 text-white hover:bg-blue-600'
              }`}
          >
            {'>>'}
          </button>
        </div>
      </div>
    </div>
  );
} 