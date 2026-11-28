import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { transaccion } from './db.js';
import { operaciones, registrar } from './banco.js';

export const api = express.Router();
const secreto = process.env.JWT_SECRET;
if (!secreto || secreto.length < 32) throw Error('Configurá JWT_SECRET con al menos 32 caracteres');

function exigir(condicion, mensaje, status = 400) {
  if (!condicion) throw Object.assign(new Error(mensaje), {status});
}
function texto(v, nombre, max = 150) {
  exigir(typeof v === 'string' && v.trim() && v.length <= max, 'Campo inválido: ' + nombre);
  return v.trim();
}
function importe(v, cero = false) {
  exigir(typeof v === 'number' && /^\d+(\.\d{1,2})?$/.test(String(v)) && v <= 1e12 && (cero || v > 0), 'Monto inválido');
  return v;
}
function publico(u) {
  const { password, sesiones, ...datos } = u;
  return datos;
}
function vista(b, u) {
  return { sesion: publico(u), config: b.config,
    usuarios: u.rol === 'admin' ? b.usuarios.map(publico) : [publico(u)],
    auditoria: u.rol === 'admin' ? b.auditoria : [] };
}
function log(b,u,accion) {
  Object.assign(b, registrar(b,u.nombre,accion,'','acceso'));
}
api.post('/login', async (req,res) => {
  const email = texto(req.body?.email,'email').toLowerCase();
  texto(req.body?.password,'password',72);
  const data = await transaccion(true, async b => {
    const u = b.usuarios.find(x => x.email === email);
    exigir(u && await bcrypt.compare(req.body.password,u.password),'Correo o contraseña incorrectos',401);
    exigir(u.estado === 'activo','Cuenta bloqueada',403);
    const id = randomUUID();
    u.sesiones = (u.sesiones || []).filter(s => s.exp > Date.now());
    u.sesiones.push({id,exp:Date.now()+900000});
    u.ultimoAcceso = Date.now();
    log(b,u,'Inicio de sesión');
    return { token: jwt.sign({},secreto,{subject:u.id,jwtid:id,expiresIn:'15m',algorithm:'HS256'}), vista:vista(b,u) };
  });
  res.json(data);
});
api.use((req,res,next) => {
  try {
    const token = /^Bearer (\S+)$/.exec(req.get('authorization') || '')?.[1];
    req.identidad = jwt.verify(token,secreto,{algorithms:['HS256']});
    next();
  } catch { res.status(401).json({error:'Iniciá sesión nuevamente'}); }
});

function ruta(metodo,path,rol,accion) {
  api[metodo](path,async (req,res) => {
    const escribir = metodo !== 'get';
    const resultado = await transaccion(escribir, b => {
      const u = b.usuarios.find(x => x.id === req.identidad.sub);
      exigir(u?.estado === 'activo' && u.sesiones?.some(s => s.id === req.identidad.jti && s.exp > Date.now()),'Sesión vencida',401);
      exigir(!rol || u.rol === rol,'Permiso insuficiente',403);
      const op = operaciones(b,u);
      const r = accion({b,u,op,req,body:req.body || {}}) || {};
      exigir(r.ok !== false,r.error,409);
      if (path === '/logout' || !escribir) return r;
      return {...r, vista:vista(b,b.usuarios.find(x => x.id === u.id))};
    });
    res.json(resultado);
  });
}
ruta('get','/sesion',null,({b,u}) => vista(b,u));
ruta('post','/logout',null,({b,u,req}) => {
  u.sesiones = u.sesiones.filter(s => s.id !== req.identidad.jti);
  log(b,u,'Cierre de sesión');
});
ruta('get','/cuentas/mia','cliente',({u}) => publico(u));
ruta('get','/destinatarios','cliente',({b,req}) => {
  const q = texto(req.query.q,'q').toLowerCase();
  const d = b.usuarios.find(x => x.rol === 'cliente' && (x.alias === q || x.cbu === q));
  return { cuenta:d ? {id:d.id,nombre:d.nombre,estado:d.estado} : null };
});
ruta('post','/transferencias','cliente',({op,body}) => op.transferir(texto(body.destino,'destino'),importe(body.monto)));
function usuario(b,id) {
  const u = b.usuarios.find(x => x.id === id);
  exigir(u,'Usuario inexistente',404);
  return u;
}
function datos(body,crear) {
  exigir(['cliente','admin'].includes(body.rol),'Rol inválido');
  const password = body.password ?? '';
  exigir(typeof password === 'string' && Buffer.byteLength(password) <= 72,'Contraseña inválida');
  return { nombre:texto(body.nombre,'nombre'),email:texto(body.email,'email'),rol:body.rol,password,
    alias:body.rol === 'cliente' ? texto(body.alias,'alias',20) : '', saldo:crear ? importe(body.saldo ?? 0,true) : 0 };
}
function sinPendientes(b,id) {
  exigir(!b.usuarios.some(u => u.movimientos?.some(m => m.estado === 'pendiente' && (u.id === id || m.destinoId === id))), 'Hay transferencias pendientes',409);
}
ruta('post','/usuarios','admin',({op,body}) => {
  const r = op.crearUsuario(datos(body,true));
  return r.ok ? {id:r.usuario.id} : r;
});
ruta('put','/usuarios/:id','admin',({b,req,op,body}) => {
  const u = usuario(b,req.params.id);
  if (u.rol !== body.rol) sinPendientes(b,u.id);
  if (body.password || u.rol !== body.rol) u.sesiones = [];
  return op.editarUsuario(u.id,datos(body,false));
});
ruta('delete','/usuarios/:id','admin',({b,req,op}) => {
  const u = usuario(b,req.params.id);
  sinPendientes(b,u.id);
  return op.eliminarUsuario(u.id);
});
ruta('put','/usuarios/:id/bloqueo','admin',({b,req,body,op}) => {
  const u = usuario(b,req.params.id);
  exigir(typeof body.bloqueado === 'boolean','Indicá bloqueado');
  if ((u.estado === 'bloqueado') === body.bloqueado) return {bloqueado:body.bloqueado};
  u.sesiones = [];
  return op.cambiarBloqueo(u.id,String(body.motivo || '').slice(0,200));
});
ruta('post','/usuarios/:id/clave','admin',({b,req,op}) => {
  const u = usuario(b,req.params.id);
  u.sesiones = [];
  return {clave:op.restablecerClave(u.id)};
});
ruta('post','/usuarios/:id/ajustes','admin',({b,req,op,body}) => {
  const u = usuario(b,req.params.id);
  exigir(u.rol === 'cliente' && ['credito','debito'].includes(body.tipo),'Ajuste inválido');
  return op.ajustarSaldo(u.id,body.tipo,importe(body.monto),texto(body.motivo,'motivo'));
});
ruta('put','/revisiones/:id','admin',({b,req,op,body}) => {
  exigir(typeof body.aprobar === 'boolean','Indicá aprobar');
  const u = b.usuarios.find(x => x.movimientos?.some(m => m.id === req.params.id));
  exigir(u,'Movimiento inexistente',404);
  const m = u.movimientos.find(m => m.id === req.params.id);
  if (body.aprobar && m.destinoId) exigir(usuario(b,m.destinoId).estado === 'activo','Destino bloqueado',409);
  return op.resolverTransferencia(u.id,m.id,body.aprobar);
});
ruta('put','/config','admin',({op,body}) => op.guardarConfig({limiteRevision:importe(body.limiteRevision)}));
