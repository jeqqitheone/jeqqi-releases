import { layoutEditingBuild } from "../../utils/layout-tags.ts";
/** @jsxImportSource react */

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
  if (loading) return <p className="p-4 text-gray-500" data-layout-id={layoutEditingBuild ? "table-p-4-f44e10" : undefined}>{loadingMessage}</p>;
  if (data.length === 0) return <p className="p-4 text-gray-500" data-layout-id={layoutEditingBuild ? "table-p-4-07c6d4" : undefined}>{emptyMessage}</p>;

  return (
    <div className="overflow-x-auto" data-layout-id={layoutEditingBuild ? "table-div-d2e0ed" : undefined}>
      <table className="w-full text-sm" data-layout-id={layoutEditingBuild ? "table-w-full-0f7a4a" : undefined}>
        <thead data-layout-id={layoutEditingBuild ? "table-thead-204199" : undefined}>
          <tr className="bg-gray-100 text-left" data-layout-id={layoutEditingBuild ? "table-tr-d29d49" : undefined}>
            {columns.map((col) => (
              <th key={col.key} className={`px-3 py-2 ${col.className ?? ""}`} data-layout-context={layoutEditingBuild ? col.key : undefined} data-layout-id={layoutEditingBuild ? "table-th-f60a6e" : undefined}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody data-layout-id={layoutEditingBuild ? "table-tbody-96a5f4" : undefined}>
          {data.map((row) => (
            <tr key={rowKey(row)} className="border-t hover:bg-gray-50" data-layout-id={layoutEditingBuild ? "table-hover-bg-gray-50-e55875" : undefined}>
              {columns.map((col) => (
                <td key={col.key} className={`px-3 py-2 ${col.className ?? ""}`} data-layout-context={layoutEditingBuild ? col.key : undefined} data-layout-id={layoutEditingBuild ? "table-td-56b606" : undefined}>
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


