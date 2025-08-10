-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_BetSession" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" DATETIME,
    "estado" TEXT NOT NULL DEFAULT 'PENDIENTE'
);
INSERT INTO "new_BetSession" ("closedAt", "createdAt", "id", "isActive", "name") SELECT "closedAt", "createdAt", "id", "isActive", "name" FROM "BetSession";
DROP TABLE "BetSession";
ALTER TABLE "new_BetSession" RENAME TO "BetSession";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
