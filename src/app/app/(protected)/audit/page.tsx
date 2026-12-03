"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface AuditRow {
  id: string;
  action: string;
  entity: string;
  entity_id: string | null;
  ip: string | null;
  at: string;
  users?: { name: string; username: string } | null;
}

export default function AuditLogPage() {
  const t = useTranslations();
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [entity, setEntity] = useState("");
  const [action, setAction] = useState("");

  useEffect(() => {
    const params = new URLSearchParams();
    if (entity) params.set("entity", entity);
    if (action) params.set("action", action);
    fetch(`/api/audit?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setLogs(d.logs || []));
  }, [entity, action]);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<ShieldCheck className="h-6 w-6" />}
        title={t("nav.auditLog")}
      />

      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap gap-3">
          <Select value={entity} onChange={(e) => setEntity(e.target.value)} className="w-44">
            <option value="">All Entities</option>
            <option value="users">users</option>
            <option value="settings">settings</option>
            <option value="orders">orders</option>
            <option value="quotes">quotes</option>
            <option value="products">products</option>
            <option value="customers">customers</option>
            <option value="repair_tickets">repair_tickets</option>
          </Select>
          <Select value={action} onChange={(e) => setAction(e.target.value)} className="w-44">
            <option value="">All Actions</option>
            <option value="login">login</option>
            <option value="failed_login">failed_login</option>
            <option value="create">create</option>
            <option value="edit">edit</option>
            <option value="delete">delete</option>
            <option value="update_settings">update_settings</option>
            <option value="export">export</option>
          </Select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2.5 text-start font-medium">{t("common.date")}</th>
                <th className="py-2.5 text-start font-medium">User</th>
                <th className="py-2.5 text-start font-medium">Action</th>
                <th className="py-2.5 text-start font-medium">Entity</th>
                <th className="py-2.5 text-start font-medium">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.map((row) => (
                <tr key={row.id}>
                  <td className="py-2.5 text-xs text-slate-500">
                    {new Date(row.at).toLocaleString()}
                  </td>
                  <td className="py-2.5 font-medium">
                    {row.users?.name || row.users?.username || "System"}
                  </td>
                  <td className="py-2.5">
                    <Badge variant={row.action === "failed_login" || row.action === "delete" ? "danger" : "default"}>
                      {row.action}
                    </Badge>
                  </td>
                  <td className="py-2.5 text-slate-600 dark:text-slate-300">{row.entity}</td>
                  <td className="py-2.5 text-xs text-slate-400">{row.ip || "—"}</td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    {t("common.noData")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
