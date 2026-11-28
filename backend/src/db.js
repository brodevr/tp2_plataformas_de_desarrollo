import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { filas, leer, persistir } from './relaciones.js';

export const pool = mysql.createPool({
  host:process.env.DB_HOST, port:Number(process.env.DB_PORT || 3306), user:process.env.DB_USER,
  password:process.env.DB_PASSWORD, database:process.env.DB_NAME, decimalNumbers:true
});
async function estadoInicial(c) {
  const [existe] = await c.query("SELECT 1 FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='banco'");
  if (existe.length) {
    const [rows] = await c.query('SELECT datos FROM banco WHERE id=1 FOR UPDATE');
    if (rows.length) return JSON.parse(rows[0].datos);
  }
  const {ADMIN_EMAIL:email,ADMIN_PASSWORD:clave,ADMIN_NOMBRE:nombre,LIMITE_REVISION} = process.env;
  const limite = Number(LIMITE_REVISION);
  if (!nombre?.trim() || !/^\S+@\S+\.\S+$/.test(email || '') || !clave || clave.length < 8 || Buffer.byteLength(clave)>72 ||
      !Number.isFinite(limite) || limite<=0 || limite>1e12 || Number(limite.toFixed(2))!==limite) {
    throw Error('Para una base nueva configurá ADMIN_NOMBRE, ADMIN_EMAIL, ADMIN_PASSWORD (8 a 72 bytes) y LIMITE_REVISION positivo.');
  }
  return {usuarios:[{id:randomUUID(),nombre:nombre.trim(),email:email.trim().toLowerCase(),password:await bcrypt.hash(clave,10),rol:'admin',estado:'activo',alta:Date.now()}],auditoria:[],config:{limiteRevision:limite}};
}

export async function iniciar() {
  const c = await pool.getConnection();
  const lock = 'mibanco-init-'+process.env.DB_NAME;
  try {
    const [[{ok}]] = await c.execute('SELECT GET_LOCK(?,30) AS ok',[lock]);
    if (!ok) throw Error('Otra instancia está migrando la base');
    const sql = await readFile(new URL('./schema.sql',import.meta.url),'utf8');
    for (const ddl of sql.split(';').map(s=>s.trim()).filter(Boolean)) await c.query(ddl);
    await c.beginTransaction();
    const [rows] = await c.query('SELECT id FROM configuracion WHERE id=1 FOR UPDATE');
    if (!rows.length) await persistir(c,null,filas(await estadoInicial(c)));
    await c.commit();
  } catch (e) { await c.rollback(); throw e; }
  finally { try { await c.execute('SELECT RELEASE_LOCK(?)',[lock]); } finally {c.release();} }
}
export async function transaccion(escribir,fn) {
  const c = await pool.getConnection();
  try {
    await c.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    await c.beginTransaction();
    if (escribir) await c.query('SELECT id FROM configuracion WHERE id=1 FOR UPDATE');
    const b = await leer(c);
    const antes = escribir ? filas(b) : null;
    const resultado = await fn(b);
    if (escribir) await persistir(c,antes,filas(b));
    await c.commit();
    return resultado;
  } catch (e) { await c.rollback(); throw e; }
  finally {c.release();}
}
