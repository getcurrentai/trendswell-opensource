// Creates and upgrades the SQLite database on the user's computer.
//
// The Prisma command-line tool is a development tool and is not shipped inside
// the desktop app, so the SQL files in prisma/migrations are applied here with
// Node's built-in SQLite module. Each migration runs once, inside a
// transaction, and is recorded in the "_app_migrations" table.
//
// The SQL comes only from files that ship with the app. Nothing a user types
// ever reaches this code.

const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const MIGRATIONS_DIR = path.join(__dirname, '..', 'prisma', 'migrations');
const LOCATIONS_SEED = path.join(
  __dirname,
  '..',
  'prisma',
  'seed',
  'locations.tsv'
);

const applyMigrations = (sqlite) => {
  sqlite.exec(
    'CREATE TABLE IF NOT EXISTS "_app_migrations" ("name" TEXT PRIMARY KEY, "appliedAt" TEXT NOT NULL)'
  );
  const done = new Set(
    sqlite
      .prepare('SELECT "name" FROM "_app_migrations"')
      .all()
      .map((row) => row.name)
  );

  const pending = fs
    .readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
    .filter((name) => !done.has(name));

  const record = sqlite.prepare(
    'INSERT INTO "_app_migrations" ("name", "appliedAt") VALUES (?, ?)'
  );

  pending.forEach((name) => {
    const sql = fs.readFileSync(
      path.join(MIGRATIONS_DIR, name, 'migration.sql'),
      'utf8'
    );
    sqlite.exec('BEGIN');
    try {
      sqlite.exec(sql);
      record.run(name, new Date().toISOString());
      sqlite.exec('COMMIT');
    } catch (error) {
      sqlite.exec('ROLLBACK');
      throw new Error(`Database migration "${name}" failed: ${error.message}`);
    }
  });

  return pending;
};

// The location and language lists the search form needs. They are public
// DataForSEO reference data and ship with the app as a tab-separated file.
const seedLocations = (sqlite) => {
  const { count } = sqlite
    .prepare('SELECT COUNT(*) AS "count" FROM "Location"')
    .get();
  if (count > 0) return 0;

  const lines = fs.readFileSync(LOCATIONS_SEED, 'utf8').split('\n');
  const insert = sqlite.prepare(
    'INSERT INTO "Location" ("locationCode", "locationName", "countryIsoCode", "locationCodeParent", "locationType", "languages") VALUES (?, ?, ?, ?, ?, ?)'
  );

  let inserted = 0;
  sqlite.exec('BEGIN');
  try {
    // line 0 is the header
    for (let i = 1; i < lines.length; i += 1) {
      const line = lines[i];
      if (line) {
        const [code, name, iso, parent, type, languages] = line.split('\t');
        insert.run(
          Number(code),
          name,
          iso,
          parent ? Number(parent) : null,
          type,
          JSON.stringify(languages ? languages.split('|') : [])
        );
        inserted += 1;
      }
    }
    sqlite.exec('COMMIT');
  } catch (error) {
    sqlite.exec('ROLLBACK');
    throw new Error(`Loading the location list failed: ${error.message}`);
  }
  return inserted;
};

const prepareDatabase = (dbPath) => {
  const sqlite = new DatabaseSync(dbPath);
  try {
    // readable by the current user only (no effect on Windows, where the
    // user profile folder is already private)
    try {
      fs.chmodSync(dbPath, 0o600);
    } catch (error) {
      // not fatal
    }
    sqlite.exec('PRAGMA journal_mode = WAL');
    sqlite.exec('PRAGMA foreign_keys = ON');
    const applied = applyMigrations(sqlite);
    const seeded = seedLocations(sqlite);
    return { applied, seeded };
  } finally {
    sqlite.close();
  }
};

module.exports = { prepareDatabase };
