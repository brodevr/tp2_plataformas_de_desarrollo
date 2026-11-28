import { createContext, useContext, useEffect, useRef, useState } from "react";

import { pedir, clave } from "./api";

const BancoContext = createContext(null);
const vacio = { sesion:null, usuarios:[], auditoria:[], config:{} };


export function BancoProvider({children}) {
  const [vista,setVista] = useState(vacio);
  const ocupado = useRef(false);
  const limpiar = () => { sessionStorage.removeItem(clave); setVista(vacio); };
  useEffect(() => {
    const token = sessionStorage.getItem(clave);
    if (!token) return;
    let activo = true;
    pedir("/sesion","GET",undefined,token).then(v => {
      if (activo && sessionStorage.getItem(clave) === token) setVista(v);
    }).catch(() => { if (activo && sessionStorage.getItem(clave) === token) limpiar(); });
    return () => { activo = false; };
  }, []);
  async function enviar(path,method,body) {
    if (ocupado.current) return {ok:false,error:"Esperá a que termine la operación actual"};
    ocupado.current = true;
    try {
      const r = await pedir(path,method,body,sessionStorage.getItem(clave));
      if (r.token) sessionStorage.setItem(clave,r.token);
      if (r.vista) setVista(r.vista);
      return {...r,ok:true};
    } catch (e) {
      if (e.status === 401) limpiar();
      return {ok:false,error:e.message || "No se pudo contactar con el banco"};
    } finally { ocupado.current = false; }
  }
  const pendientes = vista.usuarios.flatMap(u => (u.movimientos || [])
    .filter(m => m.estado === "pendiente").map(m => ({...m,usuario:u}))).sort((a,b) => a.ts-b.ts);
  const valor = {...vista,pendientes,
    login:(email,password) => enviar("/login","POST",{email,password}),
    logout:async () => { await enviar("/logout","POST"); limpiar(); },
    transferir:(destino,monto) => enviar("/transferencias","POST",{destino,monto}),
    crearUsuario:datos => enviar("/usuarios","POST",datos),
    editarUsuario:(id,datos) => enviar("/usuarios/"+id,"PUT",datos),
    eliminarUsuario:id => enviar("/usuarios/"+id,"DELETE"),
    cambiarBloqueo:(id,motivo) => enviar("/usuarios/"+id+"/bloqueo","PUT",{
      motivo,bloqueado:vista.usuarios.find(u => u.id === id).estado === "activo"}),
    restablecerClave:id => enviar("/usuarios/"+id+"/clave","POST"),
    ajustarSaldo:(id,tipo,monto,motivo) => enviar("/usuarios/"+id+"/ajustes","POST",{tipo,monto,motivo}),
    resolverTransferencia:(_,id,aprobar) => enviar("/revisiones/"+id,"PUT",{aprobar}),
    guardarConfig:datos => enviar("/config","PUT",datos)
  };
  return <BancoContext.Provider value={valor}>{children}</BancoContext.Provider>;
}
// eslint-disable-next-line react/only-export-components
export const useBanco = () => useContext(BancoContext);
