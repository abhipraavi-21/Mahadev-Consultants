import {readFileSync} from 'node:fs';
import {z} from 'zod';
import {createPool} from './db.js';
import {hashPassword} from './security.js';
const email = z.email().parse(process.argv[2]?.toLowerCase());
const role = z.enum(['superadmin','admin','consultant','staff']).parse(process.argv[3] ?? 'superadmin');
const name = z.string().trim().min(2).max(120).parse(process.argv[4] ?? (role==='superadmin'?'Platform owner':role));
if (process.stdin.isTTY) throw new Error('Provide the password through protected standard input.');
const password = z.string().min(16).max(128).parse(readFileSync(0,'utf8').replace(/\r?\n$/, ''));
const pool = createPool();
try {
  await pool.execute('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)',[name,email,await hashPassword(password),role]);
  console.log(role+' account created.');
} finally {
  await pool.end();
}
