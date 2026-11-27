import mysql from 'mysql2/promise';
export function createPool() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
  return mysql.createPool({uri:process.env.DATABASE_URL, connectionLimit:10, timezone:'Z'});
}

let pool;
export function getPool() {
  pool??=createPool();
  return pool;
}
