import React from 'react';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string | number;
  emptyMessage?: string;
}

/**
 * Shared RTL data table with consistent header styling and empty state handling.
 */
export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  emptyMessage = 'لا توجد بيانات لعرضها حالياً.',
}: DataTableProps<T>) {
  if (rows.length === 0) {
    return <div className="mwheba-adm-table-empty">{emptyMessage}</div>;
  }

  return (
    <div className="mwheba-adm-table-wrap">
      <table className="mwheba-adm-table">
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key}>{col.header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={getRowKey(row)}>
              {columns.map((col) => (
                <td key={col.key}>{col.render(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
