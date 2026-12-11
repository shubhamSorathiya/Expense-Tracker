import type { CatColor, CollectionKind } from './types';

export interface SeedCollection {
  /**
   * Fixed, not random.
   *
   * Every install generates the same id for the same built-in collection, so
   * when two devices sync they recognise each other's "Food & Dining" as one
   * collection. With random ids the names collide instead, and a restored
   * device ends up with "Food & Dining" and "Food & Dining (2)".
   */
  id: string;
  name: string;
  icon: string;
  color: CatColor;
  kind: CollectionKind;
}

/**
 * The collections every new device starts with. They mirror the reference
 * app's built-ins; each takes a distinct slot from the validated ramp so the
 * Spending Overview is legible from the very first record.
 */
export const PREBUILT_COLLECTIONS: SeedCollection[] = [
  { id: 'col_builtin_food',          name: 'Food & Dining',           icon: 'utensils',     color: 'cat-2', kind: 'prebuilt' },
  { id: 'col_builtin_transport',     name: 'Transport & Logistics',   icon: 'car',          color: 'cat-1', kind: 'prebuilt' },
  { id: 'col_builtin_rent',          name: 'Rent',                    icon: 'home',         color: 'cat-7', kind: 'prebuilt' },
  { id: 'col_builtin_health',        name: 'Health & Care',           icon: 'heart',        color: 'cat-5', kind: 'prebuilt' },
  { id: 'col_builtin_entertainment', name: 'Entertainment & Leisure', icon: 'film',         color: 'cat-4', kind: 'prebuilt' },
  { id: 'col_builtin_salary',        name: 'Salary & Income',         icon: 'trending-up',  color: 'cat-6', kind: 'prebuilt' },
  { id: 'col_builtin_general',       name: 'General',                 icon: 'grid',         color: 'cat-3', kind: 'prebuilt' },
];

export const SETTINGS_KEYS = {
  profileName: 'profile.name',
  profileAvatar: 'profile.avatar',
  currency: 'settings.currency',
  seeded: 'settings.seeded',
  onboarded: 'settings.onboarded',
} as const;
