// Las claves identifican una fila al comparar el estado anterior y el nuevo.
const claves = {
  usuarios:['id'], cuentas:['usuarioId'], movimientos:['id'], contactos:['usuarioId','alias'],
  sesiones:['id'], auditoria:['id'], configuracion:['id']
};
const camposUsuario = ['id','nombre','email','password','rol','estado','alta','ultimoAcceso','motivoBloqueo'];
const camposCuenta = ['alias','cbu','saldo','dolares','reservas','inversiones'];
const camposMovimiento = ['id','ts','titulo','monto','estado','destino','destinoId','ajuste','revisadoPor','revisadoTs'];
const elegir = (obj,campos) => Object.fromEntries(campos.map(k => [k,obj[k] ?? null]));
export function filas(b) {
  const tablas = Object.fromEntries(Object.keys(claves).map(k => [k,[]]));
  tablas.configuracion.push({id:1,limiteRevision:b.config.limiteRevision});
  for (const u of b.usuarios) {
    tablas.usuarios.push(elegir(u,camposUsuario));
    if (u.cbu) {
      tablas.cuentas.push({usuarioId:u.id,...elegir(u,camposCuenta)});
      (u.movimientos || []).forEach((m,posicion) => tablas.movimientos.push({usuarioId:u.id,posicion,...elegir(m,camposMovimiento)}));
      (u.contactos || []).forEach((c,posicion) => tablas.contactos.push({usuarioId:u.id,posicion,...elegir(c,['nombre','alias'])}));
    }
    for (const s of u.sesiones || []) tablas.sesiones.push({usuarioId:u.id,...elegir(s,['id','exp'])});
  }
  b.auditoria.forEach((a,posicion) => tablas.auditoria.push({...a,posicion}));
  return tablas;
}
export async function leer(c) {
  const consultar = async (tabla,orden='') => (await c.query('SELECT * FROM '+tabla+orden))[0];
  const [config] = await consultar('configuracion');
  const usuarios = await consultar('usuarios',' ORDER BY alta,id');
  const porId = new Map(usuarios.map(u => [u.id,u]));
  for (const {usuarioId,...cuenta} of await consultar('cuentas')) {
    Object.assign(porId.get(usuarioId),cuenta,{movimientos:[],contactos:[]});
  }
  for (const {usuarioId,posicion,...m} of await consultar('movimientos',' ORDER BY posicion')) {
    if (m.ajuste != null) m.ajuste = Boolean(m.ajuste);
    porId.get(usuarioId).movimientos.push(m);
  }
  for (const {usuarioId,posicion,...contacto} of await consultar('contactos',' ORDER BY posicion')) porId.get(usuarioId).contactos.push(contacto);
  for (const {usuarioId,...s} of await consultar('sesiones')) (porId.get(usuarioId).sesiones ??= []).push(s);
  const auditoria = (await consultar('auditoria',' ORDER BY posicion')).map(({posicion,...a}) => a);
  return {usuarios,auditoria,config:{limiteRevision:config.limiteRevision}};
}

export async function persistir(c,antes,despues) {
  const nombres = Object.keys(claves);
  const indice = (tabla,rows) => new Map(rows.map(r => [JSON.stringify(claves[tabla].map(k => r[k])),r]));
  const prev = {}, sig = {};
  for (const t of nombres) {
    prev[t] = indice(t,antes?.[t] || []);
    sig[t] = indice(t,despues[t]);
  }
  for (const t of [...nombres].reverse()) {
    for (const [id,r] of prev[t]) if (!sig[t].has(id)) {
      await c.execute('DELETE FROM '+t+' WHERE '+claves[t].map(k=>k+'=?').join(' AND '),claves[t].map(k=>r[k]));
    }
  }
  for (const t of nombres) for (const [id,r] of sig[t]) {
    const old = prev[t].get(id);
    if (!old) {
      const campos = Object.keys(r);
      await c.execute('INSERT INTO '+t+' ('+campos.join(',')+') VALUES ('+campos.map(()=>'?').join(',')+')',Object.values(r));
    } else {
      const cambios = Object.keys(r).filter(k => old[k] !== r[k]);
      if (cambios.length) await c.execute('UPDATE '+t+' SET '+cambios.map(k=>k+'=?').join(',')+' WHERE '+claves[t].map(k=>k+'=?').join(' AND '),[...cambios,...claves[t]].map(k=>r[k]));
    }
  }
}
