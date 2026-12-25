import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  datasource: {
    // Migrations need a direct connection when DATABASE_URL points at a pooler.
    // Empty is fine for `prisma generate`, which never connects.
    url: process.env.DIRECT_URL || process.env.DATABASE_URL || "",
  },
});
