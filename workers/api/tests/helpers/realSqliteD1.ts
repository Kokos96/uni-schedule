import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

export interface SqliteD1Metrics {
  statementsExecuted: number;
  batchesExecuted: number;
  readStatements: number;
  writeStatements: number;
  totalRowsReturned: number;
  totalRowsChanged: number;
}

/**
 * Real SQLite 3 (via Node 22 built-in `node:sqlite`) D1-compatible test & benchmark adapter.
 * Executes actual SQLite SQL, constraints, triggers, transactions (`batch()`), and `EXPLAIN QUERY PLAN`.
 * Note: This exercises real SQLite 3 semantics locally, while still not replacing live Cloudflare D1 network latency.
 */
export class RealSqliteD1 {
  public readonly sqlite: DatabaseSync;
  private txChain: Promise<unknown> = Promise.resolve();
  public readonly metrics: SqliteD1Metrics = {
    statementsExecuted: 0,
    batchesExecuted: 0,
    readStatements: 0,
    writeStatements: 0,
    totalRowsReturned: 0,
    totalRowsChanged: 0,
  };

  constructor(filename: string = ':memory:') {
    this.sqlite = new DatabaseSync(filename);
    this.sqlite.exec('PRAGMA foreign_keys = ON;');
  }

  public applyMigrations(migrationsDir: string, upToPrefix?: string): string[] {
    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();
    const applied: string[] = [];
    for (const file of files) {
      if (upToPrefix && file > upToPrefix) break;
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      this.sqlite.exec(sql);
      applied.push(file);
    }
    return applied;
  }

  public resetMetrics(): void {
    this.metrics.statementsExecuted = 0;
    this.metrics.batchesExecuted = 0;
    this.metrics.readStatements = 0;
    this.metrics.writeStatements = 0;
    this.metrics.totalRowsReturned = 0;
    this.metrics.totalRowsChanged = 0;
  }

  public explainQueryPlan(sql: string, params: unknown[] = []): string[] {
    const stmt = this.sqlite.prepare(`EXPLAIN QUERY PLAN ${sql}`);
    const rows = stmt.all(...(params as SQLInputValue[])) as Array<{ detail?: string }>;
    return rows.map((r) => String(r.detail ?? JSON.stringify(r)));
  }

  public asD1(): D1Database {
    const self = this;
    const makeStatement = (sql: string, bound: unknown[] = []) => {
      const normalized = sql.trim().toUpperCase();
      const isWrite =
        normalized.startsWith('INSERT') ||
        normalized.startsWith('UPDATE') ||
        normalized.startsWith('DELETE') ||
        normalized.startsWith('REPLACE');

      const recordOp = (rowsReturned: number, rowsChanged: number) => {
        self.metrics.statementsExecuted += 1;
        if (isWrite) self.metrics.writeStatements += 1;
        else self.metrics.readStatements += 1;
        self.metrics.totalRowsReturned += rowsReturned;
        self.metrics.totalRowsChanged += rowsChanged;
      };

      const stmtObj = {
        __sql: sql,
        __bound: bound,
        bind(...args: unknown[]) {
          return makeStatement(sql, args);
        },
        async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
          const compiled = self.sqlite.prepare(sql);
          const row = compiled.get(...(bound as SQLInputValue[])) as Record<string, unknown> | undefined;
          recordOp(row ? 1 : 0, isWrite ? 1 : 0);
          if (!row) return null;
          if (colName) return (row[colName] as T) ?? null;
          return row as T;
        },
        async all<T = Record<string, unknown>>() {
          const compiled = self.sqlite.prepare(sql);
          const results = compiled.all(...(bound as SQLInputValue[])) as T[];
          recordOp(results.length, 0);
          return {
            results,
            success: true,
            meta: {
              duration: 0,
              changes: 0,
              last_row_id: 0,
              served_by: 'node-sqlite',
              rows_read: results.length,
              rows_written: 0,
              changed_db: false,
              size_after: 0,
            },
          };
        },
        async run() {
          const compiled = self.sqlite.prepare(sql);
          const info = compiled.run(...(bound as SQLInputValue[]));
          const changes = Number(info.changes ?? 0);
          recordOp(0, changes);
          return {
            results: [],
            success: true,
            meta: {
              duration: 0,
              changes,
              last_row_id: Number(info.lastInsertRowid ?? 0),
              served_by: 'node-sqlite',
              rows_read: 0,
              rows_written: changes,
              changed_db: changes > 0,
              size_after: 0,
            },
          };
        },
        async raw() {
          const compiled = self.sqlite.prepare(sql);
          const results = compiled.all(...(bound as SQLInputValue[])) as Record<string, unknown>[];
          recordOp(results.length, 0);
          return results.map((r) => Object.values(r));
        },
      };
      return stmtObj;
    };

    return {
      prepare(sql: string) {
        return makeStatement(sql, []) as unknown as D1PreparedStatement;
      },
      async batch(statements: D1PreparedStatement[]) {
        const execBatch = async () => {
          self.metrics.batchesExecuted += 1;
          // Real D1 executes batch() atomically inside a single serialized SQLite transaction on the primary.
          self.sqlite.exec('BEGIN IMMEDIATE');
          try {
            const results = [];
            for (const stmt of statements) {
              const s = stmt as unknown as { __sql: string; run: () => Promise<unknown>; all: () => Promise<unknown> };
              const upper = s.__sql.trim().toUpperCase();
              if (upper.startsWith('SELECT') || upper.includes('RETURNING')) {
                results.push(await s.all());
              } else {
                results.push(await s.run());
              }
            }
            self.sqlite.exec('COMMIT');
            return results;
          } catch (err) {
            self.sqlite.exec('ROLLBACK');
            throw err;
          }
        };
        const run = self.txChain.then(execBatch, execBatch);
        self.txChain = run.catch(() => {});
        return run;
      },
      async dump() {
        return new ArrayBuffer(0);
      },
      async exec(query: string) {
        self.sqlite.exec(query);
        return { count: 1, duration: 0 };
      },
    } as unknown as D1Database;
  }

  public close(): void {
    this.sqlite.close();
  }
}
