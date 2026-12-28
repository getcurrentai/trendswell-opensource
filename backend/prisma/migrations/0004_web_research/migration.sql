-- Web research that Claude did itself (its own web search) and saved in
-- TrendSwell through the add-on. It appears in Search History like a search;
-- "kind" tells the two apart: "search" (keyword volumes) or "web" (research).

ALTER TABLE "History" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'search';

-- The web searches Claude ran
CREATE TABLE "ResearchQuery" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "historyId" INTEGER NOT NULL,
    "query" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "ResearchQuery_historyId_fkey" FOREIGN KEY ("historyId") REFERENCES "History" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "ResearchQuery_historyId_idx" ON "ResearchQuery"("historyId");

-- The web pages Claude found relevant
CREATE TABLE "ResearchSource" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "historyId" INTEGER NOT NULL,
    "url" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "snippet" TEXT,
    "query" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "ResearchSource_historyId_fkey" FOREIGN KEY ("historyId") REFERENCES "History" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "ResearchSource_historyId_idx" ON "ResearchSource"("historyId");

-- Keywords and topics Claude took from the research
CREATE TABLE "ResearchKeyword" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "historyId" INTEGER NOT NULL,
    "keyword" TEXT NOT NULL,
    "note" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "ResearchKeyword_historyId_fkey" FOREIGN KEY ("historyId") REFERENCES "History" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "ResearchKeyword_historyId_idx" ON "ResearchKeyword"("historyId");
