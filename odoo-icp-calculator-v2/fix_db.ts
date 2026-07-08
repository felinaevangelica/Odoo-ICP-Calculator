import Database from 'better-sqlite3';
import path from 'path';

const db = new Database(path.resolve(process.cwd(), 'icp_calculator.db'));

try {
  db.exec("ALTER TABLE users ADD COLUMN commission_roles TEXT DEFAULT '[]'");
  console.log("Added commission_roles column successfully.");
} catch (e) {
  console.error("ALTER failed:", e.message);
}
