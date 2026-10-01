/** @jsxImportSource https://esm.sh/react@18.2.0 */

export interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  className?: string;
}

interface TableProps<T> {
  columns: Column<T>[];
  data: T[];
  rowKey: (row: T) => string | number;
  emptyMessage?: string;
  loading?: boolean;
  loadingMessage?: string;
}

export function Table<T>({
  columns,
  data,
  rowKey,
  emptyMessage = "No data.",
  loading = false,
  loadingMessage = "Loading...",
}: TableProps<T>) {
  if (loading) return <p className="p-4 text-gray-500">{loadingMessage}</p>;
  if (data.length === 0) return <p className="p-4 text-gray-500">{emptyMessage}</p>;

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-gray-100 text-left">
            {columns.map((col) => (
              <th key={col.key} className={`px-3 py-2 ${col.className ?? ""}`}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <tr key={rowKey(row)} className="border-t hover:bg-gray-50">
              {columns.map((col) => (
                <td key={col.key} className={`px-3 py-2 ${col.className ?? ""}`}>
                  {col.render ? col.render(row) : (row as any)[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
