CREATE TABLE "CatalogMetric" (
    "day" DATE NOT NULL,
    "event" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "dimension" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "CatalogMetric_pkey" PRIMARY KEY ("day", "event", "source", "dimension")
);
