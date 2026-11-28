import { randomBytes } from 'node:crypto';
import { iniciar,pool,transaccion } from './src/db.js';
import { operaciones } from './src/banco.js';

// Este comando es optativo. Cada lote es una operación atómica y repetible.
const lote = process.argv[2] || 'local';
if (!/^[a-z0-9]{1,9}$/.test(lote)) throw Error('Usá un lote de 1 a 9 letras minúsculas o dígitos');
try {
  await iniciar();
  const resultado = await transaccion(true,b => {
    const emails = ['origen','destino'].map(tipo => tipo+'.'+lote+'@example.test');
    const existentes = emails.map(email => b.usuarios.find(u => u.email === email));
    if (existentes.every(Boolean)) return 'El lote ya existe.';
    if (existentes.some(Boolean)) throw Error('Lote incompleto: elegí otro nombre para evitar modificar cuentas existentes.');
    const admin = b.usuarios.find(u => u.rol==='admin' && u.estado==='activo');
    if (!admin) throw Error('Hace falta un administrador activo');

    const clientes = [];
    for (const [i,tipo] of ['origen','destino'].entries()) {
      const r = operaciones(b,admin).crearUsuario({nombre:'Prueba '+tipo+' '+lote,email:emails[i],alias:'test.'+tipo+'.'+lote,
        rol:'cliente',saldo:i===0?2500:500,password:randomBytes(18).toString('base64url')});
      if (!r.ok) throw Error(r.error);
      clientes.push(r.usuario);
    }
    const r = operaciones(b,clientes[0]).transferir(clientes[1].alias,100);
    if (!r.ok) throw Error(r.error);
    return 'Clientes creados: '+emails.join(', ')+'. Movimiento: '+r.movId;
  });
  console.log(resultado);
} finally { await pool.end(); }
