import { createRequire } from 'node:module';
import { Engine, loadSqlJsFromPath } from '../db/engine';
import { memoryAdapter } from '../db/persistence';
import type { PersistenceAdapter } from '../db/persistence';

const require = createRequire(import.meta.url);

export async function freshEngine(adapter: PersistenceAdapter = memoryAdapter()): Promise<Engine> {
  const wasm = require.resolve('sql.js/dist/sql-wasm.wasm');
  const SQL = await loadSqlJsFromPath(wasm);
  return Engine.open(adapter, SQL);
}
