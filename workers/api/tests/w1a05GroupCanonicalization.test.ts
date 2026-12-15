import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveCanonicalGroupKey } from '../src/utils/groupCanonicalization';

function makeMockCatalogDb(rows: Array<{ id: string; group_name: string; faculty_id: string | null }>): D1Database {
  return {
    prepare(sql: string) {
      let bound: unknown[] = [];
      return {
        bind(...args: unknown[]) {
          bound = args;
          return this;
        },
        async first<T>() {
          if (sql.includes('WHERE id = ?')) {
            return (rows.find((r) => r.id === bound[0]) as unknown as T) ?? null;
          }
          return null;
        },
        async all<T>() {
          if (sql.includes('WHERE university_id = ?')) {
            return { results: rows as unknown as T[] };
          }
          return { results: [] as T[] };
        },
      };
    },
  } as unknown as D1Database;
}

describe('W1A-05 (V5-020): Safe Group Homoglyph Canonicalization', () => {
  const catalog = [
    { id: 'lnu:ФЕП-33с', group_name: 'ФЕП-33с', faculty_id: '1005' },
    { id: 'lnu:ПМІ-21', group_name: 'ПМІ-21', faculty_id: '1012' },
  ];

  it('resolves exact canonical group immediately without scanning', async () => {
    const db = makeMockCatalogDb(catalog);
    const res = await resolveCanonicalGroupKey(db, 'lnu', 'ФЕП-33с');
    assert.equal(res.matchedInCatalog, true);
    assert.equal(res.groupKey, 'lnu:ФЕП-33с');
    assert.equal(res.groupName, 'ФЕП-33с');
    assert.equal(res.facultyId, '1005');
  });

  it('canonicalizes Latin homoglyph ФЕП-33c -> lnu:ФЕП-33с against verified catalog', async () => {
    const db = makeMockCatalogDb(catalog);
    // Latin 'c' at end instead of Cyrillic 'с'
    const res = await resolveCanonicalGroupKey(db, 'lnu', 'ФЕП-33c');
    assert.equal(res.matchedInCatalog, true);
    assert.equal(res.groupKey, 'lnu:ФЕП-33с');
    assert.equal(res.groupName, 'ФЕП-33с');
    assert.equal(res.facultyId, '1005');
  });

  it('never blindly mutates unknown group names or opaque sentinel identifiers', async () => {
    const db = makeMockCatalogDb(catalog);
    const unknown = await resolveCanonicalGroupKey(db, 'lnu', 'CUSTOM-99x');
    assert.equal(unknown.matchedInCatalog, false);
    assert.equal(unknown.groupKey, 'lnu:CUSTOM-99x');
    assert.equal(unknown.groupName, 'CUSTOM-99x');

    const sentinel = await resolveCanonicalGroupKey(db, 'lnu', '__builtin__');
    assert.equal(sentinel.matchedInCatalog, false);
    assert.equal(sentinel.groupKey, 'lnu:__builtin__');
  });

  it('does not merge genuinely distinct groups when ambiguous', async () => {
    const ambiguousDb = makeMockCatalogDb([
      { id: 'lnu:АВ-11', group_name: 'АВ-11', faculty_id: '1001' },
      { id: 'lnu:AB-11', group_name: 'AB-11', faculty_id: '1002' },
    ]);
    const res = await resolveCanonicalGroupKey(ambiguousDb, 'lnu', 'AВ-11');
    assert.equal(res.matchedInCatalog, false, 'Ambiguous match must not arbitrarily merge distinct groups');
  });
});
