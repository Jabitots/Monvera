export const STAFF_MODULES = ['products', 'customers', 'orders'] as const;

export type StaffModule = (typeof STAFF_MODULES)[number];

export const DEFAULT_STAFF_MODULES: StaffModule[] = [...STAFF_MODULES];

export const isStaffModule = (value: unknown): value is StaffModule =>
  typeof value === 'string' &&
  STAFF_MODULES.some((module) => module === value);
