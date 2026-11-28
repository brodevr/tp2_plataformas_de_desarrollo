import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import { crearSeed } from '../seed.js';

export const pool = mysql.createPool({
  host: process.env.DB_HOST, port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME
});

export async function iniciar() {
  await pool.query('CREATE TABLE IF NOT EXISTS banco (id INT PRIMARY KEY, datos LONGTEXT NOT NULL) ENGINE=InnoDB');
  const [rows] = await pool.query('SELECT id FROM banco WHERE id=1');
  if (rows.length) return;
  const banco = crearSeed();
  for (const u of banco.usuarios) u.password = await bcrypt.hash(u.password, 10);
  await pool.execute('INSERT IGNORE INTO banco (id,datos) VALUES (1,?)', [JSON.stringify(banco)]);
}

export async function transaccion(escribir, fn) {
  const c = await pool.getConnection();
  try {
    await c.beginTransaction();
    const [rows] = await c.query('SELECT datos FROM banco WHERE id=1' + (escribir ? ' FOR UPDATE' : ''));
    const banco = JSON.parse(rows[0].datos);
    const resultado = await fn(banco);
    if (escribir) await c.execute('UPDATE banco SET datos=? WHERE id=1', [JSON.stringify(banco)]);
    await c.commit();
    return resultado;
  } catch (error) {
    await c.rollback();
    throw error;
  } finally { c.release(); }
}
