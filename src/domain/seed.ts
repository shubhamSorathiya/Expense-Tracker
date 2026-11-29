import type { CatColor, CollectionKind } from './types';

export interface SeedCollection {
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
  { name: 'Food & Dining', icon: 'utensils', color: 'cat-2', kind: 'prebuilt' },
  { name: 'Transport & Logistics', icon: 'car', color: 'cat-1', kind: 'prebuilt' },
  { name: 'Rent', icon: 'home', color: 'cat-7', kind: 'prebuilt' },
  { name: 'Health & Care', icon: 'heart', color: 'cat-5', kind: 'prebuilt' },
  { name: 'Entertainment & Leisure', icon: 'film', color: 'cat-4', kind: 'prebuilt' },
  { name: 'Salary & Income', icon: 'trending-up', color: 'cat-6', kind: 'prebuilt' },
  { name: 'General', icon: 'grid', color: 'cat-3', kind: 'prebuilt' },
];

export const SETTINGS_KEYS = {
  profileName: 'profile.name',
  profileAvatar: 'profile.avatar',
  currency: 'settings.currency',
  seeded: 'settings.seeded',
  onboarded: 'settings.onboarded',
} as const;
