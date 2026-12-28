// One shared Prisma client for the whole app.
// The database file lives in the user's app-data folder, never in the repo.

let prisma = null;

const toFileUrl = (dbPath) =>
  // Prisma wants forward slashes, also on Windows. One connection avoids
  // "database is locked" errors, because SQLite allows a single writer.
  `file:${dbPath.replace(/\\/g, '/')}?connection_limit=1`;

const initDb = (dbPath) => {
  // eslint-disable-next-line global-require
  const { PrismaClient } = require('../generated/prisma');
  prisma = new PrismaClient({ datasourceUrl: toFileUrl(dbPath) });
  return prisma;
};

const db = () => {
  if (!prisma) throw new Error('Database is not initialised yet');
  return prisma;
};

const closeDb = async () => {
  if (prisma) {
    await prisma.$disconnect();
    prisma = null;
  }
};

module.exports = { initDb, db, closeDb };
