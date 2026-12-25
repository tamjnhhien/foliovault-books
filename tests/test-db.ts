import { execFileSync } from "node:child_process";
import pg from "pg";

const LOCAL = "postgresql://foliovault:foliovault@127.0.0.1:5446";

/** Tests empty their database, so its name must end in _test or _e2e. */
export function testDatabaseUrl(name: "foliovault_test" | "foliovault_e2e"): string {
  const variable = name === "foliovault_test" ? "TEST_DATABASE_URL" : "E2E_DATABASE_URL";
  const url = process.env[variable] || `${LOCAL}/${name}`;
  if (!/_(test|e2e)$/.test(new URL(url).pathname)) {
    throw new Error(`${variable} must name a database ending in _test or _e2e, because tests delete everything in it.`);
  }
  return url;
}

const run = (url: string, ...args: string[]) =>
  execFileSync("npx", ["prisma", ...args], {
    env: { ...process.env, DATABASE_URL: url, DIRECT_URL: "" },
    stdio: "pipe",
  });

/** Creates the database when it is missing and brings its tables up to date. */
export function migrate(url: string) {
  run(url, "migrate", "deploy");
}

export async function empty(url: string) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query('TRUNCATE "Book", "Shelf" CASCADE');
  } finally {
    await client.end();
  }
}

export function seed(url: string) {
  run(url, "db", "seed");
}
