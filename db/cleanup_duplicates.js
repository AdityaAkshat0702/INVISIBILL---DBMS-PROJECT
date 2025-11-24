/*
  One-time cleanup script to remove duplicate subscriptions per user.
  Keeps the earliest (smallest id) subscription for each (user_id, name) pair.

  Usage (in project root):
    node db/cleanup_duplicates.js

  Or inside the app container:
    docker-compose exec app node db/cleanup_duplicates.js
*/

const mysql = require('mysql2/promise');
require('dotenv').config();

const DB_HOST = process.env.DB_HOST || '127.0.0.1';
const DB_USER = process.env.DB_USER || 'root';
const DB_PASS = process.env.DB_PASS || '';
const DB_NAME = process.env.DB_NAME || 'invisibill';
const DB_PORT = process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 3306;

async function run() {
  const pool = await mysql.createPool({ host: DB_HOST, user: DB_USER, password: DB_PASS, database: DB_NAME, port: DB_PORT, connectionLimit: 5 });
  try {
    console.log('Scanning for duplicate subscriptions (same user_id + name)...');
    // find duplicate groups
    const [dupes] = await pool.query(`
      SELECT user_id, name, COUNT(*) AS cnt
      FROM subscriptions
      GROUP BY user_id, name
      HAVING COUNT(*) > 1
    `);

    if (dupes.length === 0) {
      console.log('No duplicate subscriptions found.');
      return;
    }

    console.log(`Found ${dupes.length} duplicated (user,name) groups. Cleaning up...`);
    for (const d of dupes) {
      const { user_id, name } = d;
      console.log(`Processing user_id=${user_id} name='${name}'`);
      // keep the smallest id, delete the rest
      const [keepRows] = await pool.query('SELECT id FROM subscriptions WHERE user_id = ? AND name = ? ORDER BY id ASC', [user_id, name]);
      if (keepRows.length <= 1) continue;
      const keepId = keepRows[0].id;
      const idsToDelete = keepRows.slice(1).map(r => r.id);
      console.log(` Keeping id=${keepId}, deleting ${idsToDelete.length} duplicate rows: [${idsToDelete.join(',')}]`);
      const [delRes] = await pool.query(`DELETE FROM subscriptions WHERE id IN (${idsToDelete.map(()=>'?').join(',')})`, idsToDelete);
      console.log(` Deleted ${delRes.affectedRows} rows.`);
    }

    console.log('Duplicate cleanup finished.');
  } catch (err) {
    console.error('Error during cleanup', err);
  } finally {
    await pool.end();
  }
}

run().catch(e => { console.error(e); process.exit(1); });
