import { layoutEditingBuild } from "../utils/layout-tags.ts";
/** @jsxImportSource react */

interface StatItem {
  value: string | number;
  label: string;
  color?: "green" | "blue" | "purple" | "gray";
}

interface StatsGridProps {
  stats: StatItem[];
  columns?: number;
}

export function StatsGrid({ stats, columns = 3 }: StatsGridProps) {
  const colorClasses = {
    green: "text-green-500",
    blue: "text-blue-500",
    purple: "text-purple-500",
    gray: "text-gray-500",
  };

  const gridCols = {
    1: "grid-cols-1",
    2: "grid-cols-2",
    3: "grid-cols-3",
    4: "grid-cols-4",
    5: "grid-cols-5",
  };

  return (
    <div
      className={`grid gap-4 text-center ${gridCols[columns as keyof typeof gridCols]}`}
     data-layout-id={layoutEditingBuild ? "stats-grid-div-709e98" : undefined}>
      {stats.map((stat, index) => (
        <div key={`${stat.label}-${index}`} data-layout-context={layoutEditingBuild ? stat.label : undefined} data-layout-id={layoutEditingBuild ? "stats-grid-div-3718f9" : undefined}>
          <div className={`text-2xl font-bold ${colorClasses[stat.color || "gray"]}`} data-layout-id={layoutEditingBuild ? "stats-grid-div-929822" : undefined}>
            {stat.value}
          </div>
          <div className="text-sm text-gray-600" data-layout-id={layoutEditingBuild ? "stats-grid-div-83eb5a" : undefined}>{stat.label}</div>
        </div>
      ))}
    </div>
  );
}


