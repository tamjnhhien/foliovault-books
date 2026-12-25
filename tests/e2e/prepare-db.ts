import { empty, migrate, seed, testDatabaseUrl } from "../test-db";

const url = testDatabaseUrl("foliovault_e2e");
migrate(url);
empty(url).then(() => seed(url));
