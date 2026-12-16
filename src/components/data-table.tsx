import { cn } from "@/lib/utils";

/** Bảng dữ liệu đơn giản cho các trang quản trị. */
export function DataTable({ headers, children, empty, minWidth = 800 }: { headers: React.ReactNode[]; children: React.ReactNode; empty?: React.ReactNode; minWidth?: number }) {
  return (
    <div className="valo-table overflow-auto">
      <table className="valo-table w-full border-collapse border-0 text-[15px]" style={{ minWidth }}>
        <thead>
          <tr>
            {headers.map((h, i) => (
              <th key={i} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {children}
          {empty && (
            <tr>
              <td colSpan={headers.length} className="h-24 text-center text-muted-foreground">
                {empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function Td({ className, ...props }: React.ComponentProps<"td">) {
  return <td className={cn(className)} {...props} />;
}

export function ActiveBadge({ active, labels }: { active: boolean; labels: { active: string; inactive: string } }) {
  return (
    <span className={cn("rounded px-1.5 py-0.5 text-xs font-medium", active ? "bg-green-100 text-green-800" : "bg-muted text-muted-foreground")}>
      {active ? labels.active : labels.inactive}
    </span>
  );
}
