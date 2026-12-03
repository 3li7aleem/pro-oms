"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Plus, Shield, UserPlus, Unlock, KeyRound } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import {
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
  type PermissionMatrix,
  type RoleRecord,
} from "@/types/permissions";

interface StaffUser {
  id: string;
  name: string;
  username: string;
  phone: string | null;
  role_id: string;
  active: boolean;
  language: string;
  failed_pin_attempts: number;
  locked_until: string | null;
  roles?: { id: string; name: string; label_i18n: Record<string, string> };
}

export function RolesUsersTab() {
  const t = useTranslations();
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<string>("");
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<StaffUser | null>(null);

  const [userForm, setUserForm] = useState({
    name: "",
    username: "",
    phone: "",
    role_id: "",
    pin: "",
    active: true,
    language: "ar",
  });

  const [newRoleForm, setNewRoleForm] = useState({
    name: "",
    labelEn: "",
    labelAr: "",
  });

  const loadData = async () => {
    const [rRes, uRes] = await Promise.all([fetch("/api/roles"), fetch("/api/users")]);
    if (rRes.ok) {
      const rData = await rRes.json();
      setRoles(rData.roles || []);
      if (!selectedRoleId && rData.roles?.[0]) {
        setSelectedRoleId(rData.roles[0].id);
      }
    }
    if (uRes.ok) {
      const uData = await uRes.json();
      setUsers(uData.users || []);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedRole = roles.find((r) => r.id === selectedRoleId);

  const togglePerm = async (mod: string, act: string) => {
    if (!selectedRole) return;
    const current = Boolean(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (selectedRole.permissions as any)?.[mod]?.[act]
    );
    const nextPerms: PermissionMatrix = {
      ...selectedRole.permissions,
      [mod]: {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ...((selectedRole.permissions as any)?.[mod] || {}),
        [act]: !current,
      },
    };
    const res = await fetch("/api/roles", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: selectedRole.id,
        name: selectedRole.name,
        label_i18n: selectedRole.label_i18n,
        permissions: nextPerms,
      }),
    });
    if (res.ok) {
      toast.success(t("common.savedSuccess"));
      loadData();
    } else {
      toast.error(t("errors.forbidden"));
    }
  };

  const openCreateUser = () => {
    setEditingUser(null);
    setUserForm({
      name: "",
      username: "",
      phone: "",
      role_id: roles[0]?.id || "",
      pin: "",
      active: true,
      language: "ar",
    });
    setUserModalOpen(true);
  };

  const openEditUser = (u: StaffUser) => {
    setEditingUser(u);
    setUserForm({
      name: u.name,
      username: u.username,
      phone: u.phone || "",
      role_id: u.role_id,
      pin: "", // Never display existing PIN!
      active: u.active,
      language: u.language || "ar",
    });
    setUserModalOpen(true);
  };

  const saveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser && !/^\d{6}$/.test(userForm.pin)) {
      toast.error(t("auth.invalidPinFormat"));
      return;
    }
    if (editingUser && userForm.pin && !/^\d{6}$/.test(userForm.pin)) {
      toast.error(t("auth.invalidPinFormat"));
      return;
    }

    const res = await fetch("/api/users", {
      method: editingUser ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editingUser ? { id: editingUser.id, ...userForm } : userForm),
    });

    if (res.ok) {
      toast.success(t("common.savedSuccess"));
      setUserModalOpen(false);
      loadData();
    } else {
      const err = await res.json();
      toast.error(t(err.errorKey || "errors.serverError"));
    }
  };

  const unlockUser = async (u: StaffUser) => {
    const res = await fetch("/api/users", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: u.id,
        name: u.name,
        username: u.username,
        phone: u.phone,
        role_id: u.role_id,
        active: u.active,
        language: u.language,
        unlock: true,
      }),
    });
    if (res.ok) {
      toast.success(t("common.updatedSuccess"));
      loadData();
    }
  };

  const createRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/roles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newRoleForm.name.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_"),
        label_i18n: { en: newRoleForm.labelEn, ar: newRoleForm.labelAr },
        permissions: {},
      }),
    });
    if (res.ok) {
      toast.success(t("common.savedSuccess"));
      setRoleModalOpen(false);
      setNewRoleForm({ name: "", labelEn: "", labelAr: "" });
      loadData();
    } else {
      toast.error(t("errors.validationError"));
    }
  };

  return (
    <div className="space-y-6">
      {/* Staff Users */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold">{t("settings.users")}</h3>
          <Button size="sm" variant="accent" onClick={openCreateUser}>
            <UserPlus className="h-4 w-4" />
            {t("settings.addUser")}
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2.5 text-start font-medium">{t("customers.name")}</th>
                <th className="py-2.5 text-start font-medium">{t("auth.usernameOrPhone")}</th>
                <th className="py-2.5 text-start font-medium">Role</th>
                <th className="py-2.5 text-start font-medium">{t("common.status")}</th>
                <th className="py-2.5 text-end font-medium">{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => {
                const isLocked = u.locked_until && new Date(u.locked_until) > new Date();
                return (
                  <tr key={u.id}>
                    <td className="py-3 font-medium">{u.name}</td>
                    <td className="py-3 text-slate-500">
                      {u.username} {u.phone ? `· ${u.phone}` : ""}
                    </td>
                    <td className="py-3">
                      <Badge variant="info">{u.roles?.name || "—"}</Badge>
                    </td>
                    <td className="py-3">
                      {isLocked ? (
                        <Badge variant="danger">Locked</Badge>
                      ) : u.active ? (
                        <Badge variant="success">Active</Badge>
                      ) : (
                        <Badge variant="default">Inactive</Badge>
                      )}
                    </td>
                    <td className="py-3 text-end space-x-2">
                      {isLocked && (
                        <Button size="sm" variant="outline" onClick={() => unlockUser(u)}>
                          <Unlock className="h-3.5 w-3.5" />
                          {t("settings.unlockUser")}
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => openEditUser(u)}>
                        {t("common.edit")}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Roles Permission Matrix */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-[var(--oms-accent)]" />
            <h3 className="text-base font-semibold">{t("settings.rolesMatrix")}</h3>
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={selectedRoleId}
              onChange={(e) => setSelectedRoleId(e.target.value)}
              className="w-48"
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </Select>
            <Button size="sm" variant="outline" onClick={() => setRoleModalOpen(true)}>
              <Plus className="h-4 w-4" />
              {t("settings.addRole")}
            </Button>
          </div>
        </div>

        {selectedRole && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2 px-2 text-start font-semibold">Module</th>
                  {PERMISSION_ACTIONS.map((act) => (
                    <th key={act} className="py-2 px-1.5 text-center font-medium text-slate-500">
                      {act}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {PERMISSION_MODULES.map((mod) => (
                  <tr key={mod} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-2 font-medium capitalize">{mod}</td>
                    {PERMISSION_ACTIONS.map((act) => {
                      const checked =
                        selectedRole.name === "admin" ||
                        Boolean(selectedRole.permissions?.[mod]?.[act]);
                      return (
                        <td key={act} className="py-2.5 px-1.5 text-center">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={selectedRole.name === "admin"}
                            onChange={() => togglePerm(mod, act)}
                            className="h-4 w-4 accent-[var(--oms-accent)] cursor-pointer"
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* User Modal */}
      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title={editingUser ? t("common.edit") : t("settings.addUser")}
      >
        <form onSubmit={saveUser} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium">{t("customers.name")}</label>
              <Input
                value={userForm.name}
                onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Username</label>
              <Input
                value={userForm.username}
                onChange={(e) => setUserForm({ ...userForm, username: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">{t("customers.phone")}</label>
              <Input
                value={userForm.phone}
                onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Role</label>
              <Select
                value={userForm.role_id}
                onChange={(e) => setUserForm({ ...userForm, role_id: e.target.value })}
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium flex items-center gap-1.5">
              <KeyRound className="h-3.5 w-3.5" />
              {editingUser ? t("settings.setNewPin") : t("auth.pin")}
            </label>
            <Input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={userForm.pin}
              onChange={(e) =>
                setUserForm({ ...userForm, pin: e.target.value.replace(/\D/g, "").slice(0, 6) })
              }
              placeholder="••••••"
              required={!editingUser}
            />
          </div>

          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={userForm.active}
                onChange={(e) => setUserForm({ ...userForm, active: e.target.checked })}
                className="h-4 w-4 accent-[var(--oms-accent)]"
              />
              <span>Active</span>
            </label>
            <Select
              value={userForm.language}
              onChange={(e) => setUserForm({ ...userForm, language: e.target.value })}
              className="w-32"
            >
              <option value="ar">العربية</option>
              <option value="en">English</option>
            </Select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setUserModalOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" variant="accent">
              {t("common.save")}
            </Button>
          </div>
        </form>
      </Modal>

      {/* New Role Modal */}
      <Modal
        open={roleModalOpen}
        onClose={() => setRoleModalOpen(false)}
        title={t("settings.addRole")}
        size="sm"
      >
        <form onSubmit={createRole} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-medium">Role Key (lowercase)</label>
            <Input
              value={newRoleForm.name}
              onChange={(e) => setNewRoleForm({ ...newRoleForm, name: e.target.value })}
              placeholder="supervisor"
              required
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Name (English)</label>
            <Input
              value={newRoleForm.labelEn}
              onChange={(e) => setNewRoleForm({ ...newRoleForm, labelEn: e.target.value })}
              required
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Name (Arabic)</label>
            <Input
              value={newRoleForm.labelAr}
              onChange={(e) => setNewRoleForm({ ...newRoleForm, labelAr: e.target.value })}
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setRoleModalOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" variant="accent">
              {t("common.save")}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
