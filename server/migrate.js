import {readFile,readdir} from 'node:fs/promises';
import {createPool} from './db.js';
import {seedCatalogue} from './seed-catalogue.js';
const pool = createPool();
const directory = new URL('../db/',import.meta.url);
try {
  const files = (await readdir(directory)).filter(file => /^\d+_.+\.sql$/.test(file)).sort();
  for (const file of files) {
    const sql = await readFile(new URL(file,directory),'utf8');
    for (const statement of sql.split(';').map(item => item.trim()).filter(Boolean)) await pool.query(statement);
    console.log('Applied '+file);
  }
  await seedCatalogue(pool);
} finally {
  await pool.end();
}
