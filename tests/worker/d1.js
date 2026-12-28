// D1 จำลองบน SQLite ของ Node (คืน null ถ้า Node เก่าไม่มี SQLite)
export function fakeD1() {
  const sqlite = process.getBuiltinModule?.("node:sqlite");
  if (!sqlite) return null;
  const db = new sqlite.DatabaseSync(":memory:");
  const wrap = (sql, args = []) => ({
    sql, args,
    bind: (...a) => wrap(sql, a),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args).map((r) => ({ ...r })) }),
    run: async () => { db.prepare(sql).run(...args); return { success: true }; },
  });
  return { raw: db, prepare: (sql) => wrap(sql), batch: async (list) => { for (const s of list) await s.run(); } };
}
