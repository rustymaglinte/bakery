import pg from "pg";

// Return DATE columns as "YYYY-MM-DD" strings. The default converts them to
// JS Dates at the server's local midnight, which can shift the day.
const DATE_OID = 1082;
pg.types.setTypeParser(DATE_OID, (value) => value);

export function createPool(databaseUrl) {
  return new pg.Pool({ connectionString: databaseUrl, max: 10 });
}
