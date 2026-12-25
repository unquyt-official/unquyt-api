// Prisma config — loads .env so the CLI sees DATABASE_URL / DIRECT_URL.
// Connection URLs are declared in prisma/schema.prisma (url + directUrl for Supabase).
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "node prisma/seed.mts",
  },
});
