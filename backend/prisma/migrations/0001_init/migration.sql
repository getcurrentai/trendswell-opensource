-- CreateTable
CREATE TABLE "Location" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "locationCode" INTEGER NOT NULL,
    "locationName" TEXT NOT NULL,
    "countryIsoCode" TEXT NOT NULL,
    "locationCodeParent" INTEGER,
    "locationType" TEXT NOT NULL,
    "languages" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "UserKeys" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "aiProvider" TEXT NOT NULL DEFAULT 'openai',
    "openaikey" TEXT,
    "openaiOrg" TEXT,
    "openrouterKey" TEXT,
    "dataSeoUsername" TEXT,
    "dataSeoPassword" TEXT,
    "rapidApiKey" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Webhook" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "url" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "lastStatus" TEXT,
    "lastMessage" TEXT,
    "lastAttemptAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "History" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "searchKeyword" TEXT NOT NULL,
    "aiProvider" TEXT,
    "aiModel" TEXT,
    "description" TEXT,
    "goal" TEXT,
    "aiStrength" TEXT,
    "region" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Graph" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "keyword" TEXT NOT NULL,
    "competition" TEXT,
    "pinned" BOOLEAN DEFAULT false,
    "cpc" TEXT,
    "volumeGrowth" REAL,
    "tagName" TEXT,
    "aiStrength" TEXT,
    "locationType" TEXT DEFAULT 'Country',
    "language" TEXT,
    "searchVolume" INTEGER,
    "trending" BOOLEAN NOT NULL DEFAULT false,
    "historyId" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Graph_historyId_fkey" FOREIGN KEY ("historyId") REFERENCES "History" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Like" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "graphId" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Like_graphId_fkey" FOREIGN KEY ("graphId") REFERENCES "Graph" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MonthlySearch" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "trending" BOOLEAN NOT NULL DEFAULT false,
    "searchVolume" TEXT,
    "graphId" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MonthlySearch_graphId_fkey" FOREIGN KEY ("graphId") REFERENCES "Graph" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Location_locationName_idx" ON "Location"("locationName");

-- CreateIndex
CREATE INDEX "Location_locationType_idx" ON "Location"("locationType");

-- CreateIndex
CREATE INDEX "Graph_historyId_idx" ON "Graph"("historyId");

-- CreateIndex
CREATE UNIQUE INDEX "Like_graphId_key" ON "Like"("graphId");

-- CreateIndex
CREATE INDEX "MonthlySearch_graphId_idx" ON "MonthlySearch"("graphId");

