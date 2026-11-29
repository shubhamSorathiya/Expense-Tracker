/**
 * Icon registry. Every glyph is a 24×24 stroked path set drawn with
 * currentColor, so a collection's colour and the theme both flow in from CSS.
 */
export interface IconDef {
  key: string;
  label: string;
  paths: string[];
  circles?: Array<{ cx: number; cy: number; r: number }>;
  fills?: string[];
}

export const ICONS: IconDef[] = [
  { key: 'utensils', label: 'Food', paths: ['M3 2v7a3 3 0 0 0 3 3v10', 'M7 2v6', 'M11 2v7a3 3 0 0 1-3 3', 'M18 2c-1.5 2-2 4-2 7v5h4V9c0-3-.5-5-2-7Z', 'M18 14v8'] },
  { key: 'car', label: 'Transport', paths: ['M5 13 6.6 8.4A2 2 0 0 1 8.5 7h7a2 2 0 0 1 1.9 1.4L19 13', 'M3 13h18v5a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-1H6v1a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5Z'], circles: [{ cx: 7, cy: 16, r: 1 }, { cx: 17, cy: 16, r: 1 }] },
  { key: 'home', label: 'Home', paths: ['M3 10.5 12 3l9 7.5', 'M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5', 'M10 21v-6h4v6'] },
  { key: 'heart', label: 'Health', paths: ['M12 20s-7-4.6-7-9.4A4.1 4.1 0 0 1 12 8a4.1 4.1 0 0 1 7 2.6C19 15.4 12 20 12 20Z'] },
  { key: 'film', label: 'Entertainment', paths: ['M3 5h18v14H3z', 'M7 5v14', 'M17 5v14', 'M3 12h18', 'M3 8.5h4', 'M3 15.5h4', 'M17 8.5h4', 'M17 15.5h4'] },
  { key: 'trending-up', label: 'Income', paths: ['M3 17 9.5 10.5l4 4L21 7', 'M15 7h6v6'] },
  { key: 'trending-down', label: 'Outgoing', paths: ['M3 7 9.5 13.5l4-4L21 17', 'M15 17h6v-6'] },
  { key: 'grid', label: 'General', paths: ['M4 4h7v7H4z', 'M13 4h7v7h-7z', 'M4 13h7v7H4z', 'M13 13h7v7h-7z'] },
  { key: 'shopping-bag', label: 'Shopping', paths: ['M5 7h14l-1 13H6L5 7Z', 'M9 10V6a3 3 0 0 1 6 0v4'] },
  { key: 'coffee', label: 'Cafe', paths: ['M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Z', 'M17 9h2a2.5 2.5 0 0 1 0 5h-2', 'M6 2.5V5', 'M10 2.5V5', 'M14 2.5V5'] },
  { key: 'book', label: 'Education', paths: ['M4 4.5A1.5 1.5 0 0 1 5.5 3H19v15H5.5A1.5 1.5 0 0 0 4 19.5Z', 'M4 19.5A1.5 1.5 0 0 0 5.5 21H19v-3'] },
  { key: 'plane', label: 'Travel', paths: ['M10.5 3.5a1.5 1.5 0 0 1 3 0V9l7 4v2.2l-7-2V18l2.2 1.7V21L12 20l-3.7 1v-1.3L10.5 18v-4.8l-7 2V13l7-4Z'] },
  { key: 'gift', label: 'Gifts', paths: ['M3 11h18v3H3z', 'M4.5 14h15v7h-15z', 'M12 11v10', 'M12 11S9.5 11 8.2 9.8A2.3 2.3 0 0 1 11.4 6.6C12.4 7.6 12 11 12 11Z', 'M12 11s2.5 0 3.8-1.2a2.3 2.3 0 0 0-3.2-3.2C11.6 7.6 12 11 12 11Z'] },
  { key: 'phone', label: 'Phone & Internet', paths: ['M7 2.5h10a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 20V4A1.5 1.5 0 0 1 7 2.5Z', 'M10.5 18.5h3'] },
  { key: 'zap', label: 'Utilities', paths: ['M13 2 4.5 13.5H11L10 22l8.5-11.5H12L13 2Z'] },
  { key: 'dumbbell', label: 'Fitness', paths: ['M3 9v6', 'M6 6.5v11', 'M18 6.5v11', 'M21 9v6', 'M6 12h12'] },
  { key: 'piggy-bank', label: 'Savings', paths: ['M4 12.5A6.5 6.5 0 0 1 10.5 6h3a6.5 6.5 0 0 1 6.3 5H21v3.5h-1.6A6.5 6.5 0 0 1 17 17.6V20h-3v-1.6h-3V20H8v-2.6a6.5 6.5 0 0 1-4-4.9Z', 'M9 6.2C9 4.4 10.4 3 12.2 3', 'M16.5 11.5h.01'] },
  { key: 'wallet', label: 'Wallet', paths: ['M3 7.5A2.5 2.5 0 0 1 5.5 5H18v3', 'M3 7.5V18a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1H5a2 2 0 0 1-2-1.5Z', 'M16.5 13.5h.01'] },
  { key: 'briefcase', label: 'Work', paths: ['M3 8.5h18V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.5Z', 'M9 8.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v2.5', 'M3 13h18'] },
  { key: 'paw', label: 'Pets', paths: ['M12 13.5c2.3 0 4 1.6 4 3.6 0 1.6-1.2 2.4-2.6 2.4h-2.8C9.2 19.5 8 18.7 8 17.1c0-2 1.7-3.6 4-3.6Z'], circles: [{ cx: 7, cy: 11, r: 1.8 }, { cx: 10, cy: 7.5, r: 1.8 }, { cx: 14, cy: 7.5, r: 1.8 }, { cx: 17, cy: 11, r: 1.8 }] },
  { key: 'droplet', label: 'Water & Fuel', paths: ['M12 3s6 6.4 6 10.3A6 6 0 0 1 6 13.3C6 9.4 12 3 12 3Z'] },
  { key: 'scissors', label: 'Personal Care', paths: ['M8 8.5 20 19', 'M16 8.5 4 19'], circles: [{ cx: 6, cy: 6, r: 2.5 }, { cx: 18, cy: 6, r: 2.5 }] },
  { key: 'tag', label: 'Other', paths: ['M3 11.5V4.5A1.5 1.5 0 0 1 4.5 3h7L21 12.5 12.5 21 3 11.5Z', 'M7.5 7.5h.01'] },
];

export const ICON_KEYS = ICONS.map((i) => i.key);

const BY_KEY = new Map(ICONS.map((i) => [i.key, i]));

export function getIcon(key: string): IconDef {
  return BY_KEY.get(key) ?? BY_KEY.get('tag')!;
}
