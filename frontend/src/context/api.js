export const clave = "mibanco-token";

export async function pedir(path, method, body, token) {
  const respuesta = await fetch("/api" + path, {
    method,
    headers: { "Content-Type":"application/json", ...(token ? { Authorization:"Bearer " + token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const datos = await respuesta.json();
  if (!respuesta.ok) throw Object.assign(new Error(datos.error), {status:respuesta.status});
  return datos;
}

export const buscarCuenta = async q => (await pedir("/destinatarios?q="+encodeURIComponent(q),"GET",undefined,sessionStorage.getItem(clave))).cuenta;
