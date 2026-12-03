import React from "react";
import { Card } from "@/components/ui/card";

export function PageHeader({
  icon,
  title,
  subtitle,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="p-5 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
      <div className="flex items-center gap-4">
        <div className="h-12 w-12 rounded-2xl bg-[var(--oms-accent)]/10 text-[var(--oms-accent)] flex items-center justify-center shrink-0">
          {icon}
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            {title}
          </h1>
          {subtitle && (
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </Card>
  );
}
