# Cómo funciona MiBanco

Para ubicar cada archivo y seguir el login o una transferencia, consultá la [guía del código](GUIA-DEL-CODIGO.md).

## Del formulario a la base

React mantiene las vistas de cliente y administrador en `frontend/src/pages`. `App.jsx` selecciona las pantallas según el rol y `BancoContext.jsx` traduce las acciones de la interfaz a solicitudes HTTP. Al entrar o recargar la página, el contexto obtiene la vista de la sesión. Después de cada cambio, Express devuelve la vista actualizada para quien hizo la operación. Para ver cambios realizados desde otra sesión, recargá la pantalla.

`backend/app.js` inicia Express en la interfaz local, configura JSON y monta `/api`. En `src/api.js` se definen los métodos HTTP, las validaciones y los permisos. `src/banco.js` concentra reglas de negocio como transferencias, ajustes y revisiones. `src/db.js` gestiona el pool de mysql2, las transacciones y la inicialización relacional.

## Persistencia y transacciones

El esquema está en `backend/src/schema.sql`. Todas las tablas usan InnoDB.

| Tabla | Contenido y relación |
|---|---|
| usuarios | Identidad, rol, hash de contraseña, bloqueo y fechas de cada usuario. |
| cuentas | Una cuenta por titular, con alias y CBU únicos y saldos DECIMAL. usuarioId referencia usuarios.id. |
| movimientos | Egresos, ingresos, ajustes y revisiones. usuarioId identifica la cuenta titular y destinoId permite reconocer destinos internos históricos. |
| contactos | Destinatarios frecuentes por cuenta. El par usuarioId y alias identifica cada contacto. |
| sesiones | Identificador del token activo y vencimiento por usuario. |
| auditoria | Historial de eventos con actor, tipo, detalle y fecha. |
| configuracion | Límite de revisión vigente. La API bloquea esta fila al escribir. |

La primera ejecución migra el documento de la tabla anterior `banco` en una transacción. Las ejecuciones posteriores usan las tablas nuevas. El respaldo refleja el momento de la migración. La API reconstruye la vista desde las relaciones y escribe las filas que cambiaron. Para consultar saldos desde phpMyAdmin:

```sql
SELECT u.nombre, c.alias, c.saldo
FROM usuarios u JOIN cuentas c ON c.usuarioId = u.id
ORDER BY u.nombre;
```

Una escritura lee con `SELECT … FOR UPDATE` dentro de una transacción. El cambio de saldo, el movimiento, la revisión y la entrada de auditoría se confirman juntos. Un error revierte la operación. Este modelo serializa las escrituras de todo el banco y es adecuado para la escala de la demo. Los importes HTTP se expresan en pesos, con hasta dos decimales.

Una transferencia interna aprobada debita al origen y acredita al destino. Si supera el límite, el origen queda debitado y el movimiento queda pendiente. Aprobar acredita al destino una sola vez. Rechazar devuelve el importe al origen. Se admiten destinatarios externos simulados, como en el parcial: un destino desconocido produce un movimiento de salida sin una cuenta interna receptora. Antes de confirmar, verificá el alias en pantalla. Un ajuste administrativo crea un movimiento con su motivo.

## Autenticación y acceso

El login compara la contraseña con su hash bcrypt y firma un JWT HS256 de 15 minutos. El servidor valida firma, vencimiento, sesión activa, estado actual y rol. El cierre de sesión revoca ese token. El bloqueo y el restablecimiento de contraseña revocan las sesiones del usuario. El cliente consulta su propia ficha y busca un destinatario por coincidencia exacta de alias o CBU. El administrador obtiene los datos del panel desde la vista administrativa. Los hashes y los identificadores internos de sesión se excluyen de las vistas.

## Referencia HTTP

Prefijo común `/api`. Enviar cuerpos JSON con `Content-Type: application/json`. Salvo el login, enviar `Authorization: Bearer <token>`.

| Método y recurso | Acceso | Entrada o resultado |
|---|---|---|
| POST /login | Público | email, password → token y vista |
| GET /sesion | Ambos | sesion, usuarios visibles, auditoria y config |
| POST /logout | Ambos | Revoca el token actual |
| GET /cuentas/mia | Cliente | Cuenta propia con saldo, movimientos y contactos |
| GET /destinatarios?q=alias | Cliente | cuenta con id, nombre y estado, o null |
| POST /transferencias | Cliente | destino y monto → movId, pendiente, nombreDestino |
| POST /usuarios | Admin | nombre, email, password, rol y, para cliente, alias y saldo inicial |
| PUT /usuarios/:id | Admin | nombre, email, rol, alias si corresponde y password opcional |
| DELETE /usuarios/:id | Admin | Baja sujeta a saldo, revisiones pendientes y protección de cuenta propia |
| PUT /usuarios/:id/bloqueo | Admin | bloqueado booleano y motivo opcional |
| POST /usuarios/:id/clave | Admin | Genera y devuelve una clave temporal |
| POST /usuarios/:id/ajustes | Admin | tipo credito o debito, monto y motivo |
| PUT /revisiones/:id | Admin | ID de movimiento y aprobar booleano |
| PUT /config | Admin | limiteRevision numérico positivo |

Las operaciones exitosas responden 200. Los errores devuelven un objeto con el campo `error`. Los códigos principales son 400 para datos inválidos, 401 para credenciales o sesión inválidas, 403 para acceso denegado, 404 para recurso ausente y 409 para conflictos de negocio. El frontend presenta el mensaje devuelto por la API.

## Diagnóstico local

- Si Express informa conexión rechazada, comprobá el servicio MySQL y el puerto en .env. Si informa acceso denegado, verificá usuario, clave y permisos de esa base.
- Si el navegador no obtiene datos, verificá ambas terminales y el destino del proxy de Vite. Probá el login en Postman para aislar el backend.
- Si venció el token, volvé a iniciar sesión. Si una cuenta está bloqueada, un administrador puede desbloquearla.
- Si perdés la respuesta a una transferencia, consultá los movimientos antes de volver a enviarla. Cada POST aceptado representa una orden independiente.
