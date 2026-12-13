import pg from "pg";

// Creates the test database on first run, so production databases never
// need a test database created alongside them.
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) return; // helpers.js explains what to set

  const target = new URL(url);
  const name = decodeURIComponent(target.pathname.slice(1));
  if (!/test/i.test(name) || !/^[A-Za-z0-9_]+$/.test(name)) return;

  const probe = new pg.Client({ connectionString: url });
  try {
    await probe.connect();
    return; // already exists
  } catch (err) {
    if (err.code !== "3D000") throw err; // anything but "database does not exist"
  } finally {
    await probe.end().catch(() => {});
  }

  const adminUrl = new URL(url);
  adminUrl.pathname = "/postgres";
  const admin = new pg.Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${name}"`);
    console.log(`Created test database ${name}`);
  } finally {
    await admin.end();
  }
}
