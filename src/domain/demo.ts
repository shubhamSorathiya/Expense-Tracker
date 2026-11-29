import type { Engine } from '../db/engine';
import { createRecord, listCollections } from '../data/repo';

interface Template {
  collection: string;
  type: 'in' | 'out';
  description: string;
  min: number;
  max: number;
  /** Rough chance this appears on any given day. */
  frequency: number;
}

const TEMPLATES: Template[] = [
  { collection: 'Food & Dining', type: 'out', description: 'Breakfast', min: 40, max: 160, frequency: 0.55 },
  { collection: 'Food & Dining', type: 'out', description: 'Lunch', min: 90, max: 340, frequency: 0.7 },
  { collection: 'Food & Dining', type: 'out', description: 'Coffee', min: 60, max: 220, frequency: 0.4 },
  { collection: 'Food & Dining', type: 'out', description: 'Groceries', min: 400, max: 2400, frequency: 0.16 },
  { collection: 'Transport & Logistics', type: 'out', description: 'Auto fare', min: 40, max: 180, frequency: 0.5 },
  { collection: 'Transport & Logistics', type: 'out', description: 'Cab ride', min: 150, max: 620, frequency: 0.3 },
  { collection: 'Transport & Logistics', type: 'out', description: 'Fuel', min: 800, max: 2600, frequency: 0.08 },
  { collection: 'Entertainment & Leisure', type: 'out', description: 'Streaming', min: 149, max: 799, frequency: 0.06 },
  { collection: 'Entertainment & Leisure', type: 'out', description: 'Cinema', min: 250, max: 900, frequency: 0.07 },
  { collection: 'Health & Care', type: 'out', description: 'Pharmacy', min: 120, max: 900, frequency: 0.1 },
  { collection: 'Health & Care', type: 'out', description: 'Gym', min: 900, max: 2200, frequency: 0.03 },
  { collection: 'General', type: 'out', description: 'Stationery', min: 60, max: 480, frequency: 0.15 },
  { collection: 'General', type: 'out', description: 'Household', min: 200, max: 1400, frequency: 0.12 },
];

function pick(min: number, max: number): number {
  return Math.round(min + Math.random() * (max - min));
}

/**
 * Fill the ledger with ~3 months of plausible activity.
 *
 * Only ever called from Settings, never on first run — a brand new install
 * should show a real empty state, not someone else's spending.
 */
export function loadDemoData(engine: Engine, days = 95): number {
  const byName = new Map(listCollections(engine).map((c) => [c.name, c.id]));
  const rent = byName.get('Rent');
  const salary = byName.get('Salary & Income');
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let written = 0;

  engine.tx(() => {
    for (let back = days; back >= 0; back -= 1) {
      const day = new Date(today);
      day.setDate(day.getDate() - back);

      // Salary on the 1st, rent on the 3rd.
      if (day.getDate() === 1 && salary) {
        day.setHours(10, 5, 0, 0);
        createRecord(engine, {
          collectionId: salary,
          type: 'in',
          amountMinor: 8_200_000 + pick(0, 400_000),
          description: 'Monthly salary',
          occurredAt: day.getTime(),
        });
        written += 1;
      }
      if (day.getDate() === 3 && rent) {
        day.setHours(9, 30, 0, 0);
        createRecord(engine, {
          collectionId: rent,
          type: 'out',
          amountMinor: 2_400_000,
          description: 'House rent',
          occurredAt: day.getTime(),
        });
        written += 1;
      }

      for (const t of TEMPLATES) {
        if (Math.random() > t.frequency) continue;
        const collectionId = byName.get(t.collection);
        if (!collectionId) continue;
        const when = new Date(day);
        when.setHours(7 + Math.floor(Math.random() * 15), Math.floor(Math.random() * 60), 0, 0);
        createRecord(engine, {
          collectionId,
          type: t.type,
          amountMinor: pick(t.min, t.max) * 100,
          description: t.description,
          occurredAt: when.getTime(),
        });
        written += 1;
      }
    }
  });

  return written;
}
