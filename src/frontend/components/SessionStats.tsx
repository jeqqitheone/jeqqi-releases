/** @jsxImportSource react */

import React from "react";
import type { SessionStats } from "../../shared/types.ts";
import { Card, CardHeader } from "./Card.tsx";
import { StatsGrid } from "./StatsGrid.tsx";

interface SessionStatsProps {
  stats: SessionStats;
  formatMinutes: (minutes: number) => string;
  children?: React.ReactNode;
  title?: string;
  help?: string;
}

export function SessionStatsDisplay({ stats, formatMinutes, children, help, title = "Session Stats" }: SessionStatsProps) {
  const statsData = [
    {
      value: formatMinutes(stats.workTime),
      label: "Work Time",
      color: "green" as const,
    },
    {
      value: formatMinutes(stats.breakTime),
      label: "Break Time",
      color: "blue" as const,
    },
    {
      value: `${Math.round(stats.efficiency)}%`,
      label: "Efficiency",
      color: "purple" as const,
    },
  ];

  return (
    <Card className="headline-stats-card">
      <CardHeader><span title={help} tabIndex={help ? 0 : undefined} aria-label={help ? `${title}. ${help}` : undefined}>{title}</span></CardHeader>
      <StatsGrid stats={statsData} columns={3} />
      {children && <div className="mt-4">{children}</div>}
    </Card>
  );
}


