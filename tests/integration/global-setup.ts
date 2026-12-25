import { migrate, testDatabaseUrl } from "../test-db";

export default function setup() {
  const url = testDatabaseUrl("foliovault_test");
  migrate(url);
  process.env.DATABASE_URL = url;
}
