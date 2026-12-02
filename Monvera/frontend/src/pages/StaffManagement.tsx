import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, Plus, Save } from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import { useToast } from '../hooks/useToast';
import { authApi, extractApiError } from '../services/api';
import { AuthUser, StaffModule } from '../types';

const STAFF_MODULES: Array<{ id: StaffModule; label: string }> = [
  { id: 'products', label: 'Products & inventory' },
  { id: 'customers', label: 'Customers' },
  { id: 'orders', label: 'Orders' },
];

const DEFAULT_PERMISSIONS: StaffModule[] = ['products', 'customers', 'orders'];

export const StaffManagement: React.FC = () => {
  const { notify } = useToast();
  const [staff, setStaff] = useState<AuthUser[]>([]);
  const [draftPermissions, setDraftPermissions] = useState<
    Record<string, StaffModule[]>
  >({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newStaff, setNewStaff] = useState({
    fullName: '',
    email: '',
    password: '',
    passwordConfirm: '',
    permissions: [...DEFAULT_PERMISSIONS],
  });

  const fetchStaff = useCallback(async () => {
    setLoading(true);
    try {
      const users = await authApi.listStaff();
      setStaff(users);
      setDraftPermissions(
        Object.fromEntries(
          users.map((user) => [user._id, [...user.permissions]])
        )
      );
    } catch (error) {
      notify(extractApiError(error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void fetchStaff();
  }, [fetchStaff]);

  const togglePermission = (
    current: StaffModule[],
    permission: StaffModule,
    checked: boolean
  ) =>
    checked
      ? [...new Set([...current, permission])]
      : current.filter((value) => value !== permission);

  const createStaff = async (event: React.FormEvent) => {
    event.preventDefault();
    if (newStaff.password !== newStaff.passwordConfirm) {
      notify('Staff passwords do not match.', 'error');
      return;
    }
    if (newStaff.password.length < 8) {
      notify('Staff password must be at least 8 characters.', 'error');
      return;
    }
    if (newStaff.permissions.length === 0) {
      notify('Select at least one module for the staff account.', 'error');
      return;
    }

    setCreating(true);
    try {
      await authApi.register({
        fullName: newStaff.fullName.trim(),
        email: newStaff.email.trim(),
        password: newStaff.password,
        permissions: newStaff.permissions,
      });
      setNewStaff({
        fullName: '',
        email: '',
        password: '',
        passwordConfirm: '',
        permissions: [...DEFAULT_PERMISSIONS],
      });
      notify('Staff account created.', 'success');
      await fetchStaff();
    } catch (error) {
      notify(extractApiError(error).message, 'error');
    } finally {
      setCreating(false);
    }
  };

  const savePermissions = async (user: AuthUser) => {
    setSavingId(user._id);
    try {
      await authApi.updateStaffPermissions(
        user._id,
        draftPermissions[user._id] || []
      );
      notify(`Permissions updated for ${user.fullName}.`, 'success');
      await fetchStaff();
    } catch (error) {
      notify(extractApiError(error).message, 'error');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <MainLayout pageTitle="Staff management" breadcrumb="Team">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(340px,0.8fr)]">
        <section className="rounded-xl border border-[var(--color-border)] bg-white p-5 sm:p-7">
          <div className="mb-5">
            <h1 className="font-serif text-2xl font-medium text-[var(--color-forest)]">
              Staff accounts
            </h1>
            <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
              Assign each staff account access to the modules they need.
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[var(--color-ink-subtle)]">
              Creating or editing order contents requires Orders, Products &amp;
              Inventory, and Customers access. Orders-only staff can review
              requests and update fulfillment status.
            </p>
          </div>

          {loading ? (
            <p className="py-8 text-center text-sm text-[var(--color-ink-muted)]">
              Loading staff accounts...
            </p>
          ) : staff.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[var(--color-border-strong)] p-6 text-center text-sm text-[var(--color-ink-muted)]">
              No staff accounts have been created yet.
            </p>
          ) : (
            <div className="space-y-4">
              {staff.map((user) => {
                const permissions = draftPermissions[user._id] || [];
                const changed = permissions.length !== user.permissions.length ||
                  permissions.some((permission) => !user.permissions.includes(permission));
                return (
                  <article
                    key={user._id}
                    className="rounded-lg border border-[var(--color-border)] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="font-medium text-[var(--color-ink)]">
                          {user.fullName}
                        </h2>
                        <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                          {user.email}
                        </p>
                      </div>
                      <span className="rounded-full bg-[#E9E3D7] px-2.5 py-1 text-[11px] font-medium text-[#1E3B2F]">
                        Staff
                      </span>
                    </div>
                    <fieldset className="mt-4 grid gap-2 sm:grid-cols-2">
                      <legend className="sr-only">
                        Module permissions for {user.fullName}
                      </legend>
                      {STAFF_MODULES.map((module) => (
                        <label
                          key={module.id}
                          className="flex items-center gap-2 text-xs text-[var(--color-ink-muted)]"
                        >
                          <input
                            type="checkbox"
                            checked={permissions.includes(module.id)}
                            onChange={(event) =>
                              setDraftPermissions((current) => ({
                                ...current,
                                [user._id]: togglePermission(
                                  current[user._id] || [],
                                  module.id,
                                  event.target.checked
                                ),
                              }))
                            }
                            className="accent-[#1E3B2F]"
                          />
                          {module.label}
                        </label>
                      ))}
                    </fieldset>
                    <div className="mt-4 flex justify-end">
                      <button
                        type="button"
                        disabled={!changed || savingId === user._id}
                        onClick={() => void savePermissions(user)}
                        className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border-strong)] px-3 py-2 text-xs font-medium text-[var(--color-forest)] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {savingId === user._id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                        Save permissions
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="h-fit rounded-xl border border-[var(--color-border)] bg-white p-5 sm:p-7">
          <div className="mb-5">
            <h2 className="font-serif text-2xl font-medium text-[var(--color-forest)]">
              Create staff account
            </h2>
            <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
              Staff accounts never receive proprietor permissions.
            </p>
          </div>
          <form onSubmit={(event) => void createStaff(event)} className="space-y-4">
            <label className="block text-sm font-medium">
              Full name
              <input
                required
                minLength={2}
                maxLength={100}
                value={newStaff.fullName}
                onChange={(event) =>
                  setNewStaff((current) => ({
                    ...current,
                    fullName: event.target.value,
                  }))
                }
                className="mt-1.5 w-full rounded-lg border border-[var(--color-border)] px-3 py-2.5 text-sm outline-none focus:border-[#1E3B2F]"
              />
            </label>
            <label className="block text-sm font-medium">
              Email address
              <input
                required
                type="email"
                value={newStaff.email}
                onChange={(event) =>
                  setNewStaff((current) => ({
                    ...current,
                    email: event.target.value,
                  }))
                }
                className="mt-1.5 w-full rounded-lg border border-[var(--color-border)] px-3 py-2.5 text-sm outline-none focus:border-[#1E3B2F]"
              />
            </label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-sm font-medium">
                Password
                <input
                  required
                  minLength={8}
                  type="password"
                  autoComplete="new-password"
                  value={newStaff.password}
                  onChange={(event) =>
                    setNewStaff((current) => ({
                      ...current,
                      password: event.target.value,
                    }))
                  }
                  className="mt-1.5 w-full rounded-lg border border-[var(--color-border)] px-3 py-2.5 text-sm outline-none focus:border-[#1E3B2F]"
                />
              </label>
              <label className="block text-sm font-medium">
                Confirm password
                <input
                  required
                  minLength={8}
                  type="password"
                  autoComplete="new-password"
                  value={newStaff.passwordConfirm}
                  onChange={(event) =>
                    setNewStaff((current) => ({
                      ...current,
                      passwordConfirm: event.target.value,
                    }))
                  }
                  className="mt-1.5 w-full rounded-lg border border-[var(--color-border)] px-3 py-2.5 text-sm outline-none focus:border-[#1E3B2F]"
                />
              </label>
            </div>
            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-subtle)]">
                Module access
              </legend>
              {STAFF_MODULES.map((module) => (
                <label
                  key={module.id}
                  className="flex items-center gap-2 text-sm text-[var(--color-ink-muted)]"
                >
                  <input
                    type="checkbox"
                    checked={newStaff.permissions.includes(module.id)}
                    onChange={(event) =>
                      setNewStaff((current) => ({
                        ...current,
                        permissions: togglePermission(
                          current.permissions,
                          module.id,
                          event.target.checked
                        ),
                      }))
                    }
                    className="accent-[#1E3B2F]"
                  />
                  {module.label}
                </label>
              ))}
            </fieldset>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1E3B2F] px-4 py-3 text-sm font-medium text-[#F5F0E6] hover:bg-[#152B22] disabled:cursor-wait disabled:opacity-60"
            >
              {creating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {creating ? 'Creating account...' : 'Create staff account'}
            </button>
          </form>
        </section>
      </div>
    </MainLayout>
  );
};
