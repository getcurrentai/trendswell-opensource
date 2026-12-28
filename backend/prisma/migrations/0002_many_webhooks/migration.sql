-- Several webhooks instead of one. The table is rebuilt so that new rows get
-- their own id; a webhook saved earlier is kept as the first entry.

-- RedefineTables
CREATE TABLE "new_Webhook" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL DEFAULT '',
    "url" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "lastStatus" TEXT,
    "lastMessage" TEXT,
    "lastAttemptAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Webhook" ("id", "name", "url", "enabled", "lastStatus", "lastMessage", "lastAttemptAt", "createdAt", "updatedAt")
SELECT "id", 'My webhook', "url", "enabled", "lastStatus", "lastMessage", "lastAttemptAt", "createdAt", "updatedAt" FROM "Webhook";
DROP TABLE "Webhook";
ALTER TABLE "new_Webhook" RENAME TO "Webhook";
