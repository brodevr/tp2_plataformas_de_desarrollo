# MiBanco · Sistema de Home Banking

Proyecto académico del Grupo 5 de Plataformas de Desarrollo. Integrantes del TP: Azocar Aristides, Olcese Aldana y Soldani Maria Fernanda.

MiBanco permite seguir una transferencia desde que un cliente ingresa el alias del destinatario hasta que el importe aparece en la otra cuenta. El **cliente** consulta saldos y movimientos y envía transferencias. El **administrador** gestiona usuarios, ajusta saldos, define el límite de revisión, resuelve transferencias pendientes y consulta la auditoría.

## Cómo se conectan las partes

| Parte | Ubicación | Qué hace en una transferencia |
|---|---|---|
| Interfaz React | [frontend](frontend) | Muestra el formulario, consulta el destinatario y envía el importe a la API. |
| API Express | [backend](backend) | Identifica al cliente por su token, comprueba los permisos y el saldo y decide si acredita o retiene el dinero. |
| MySQL o MariaDB | [Esquema SQL](backend/src/schema.sql) | Guarda los saldos, los movimientos y la auditoría. La operación se confirma en una transacción para que esos cambios queden registrados juntos. |

Durante el desarrollo abrís **Vite** en el navegador, normalmente en el puerto **5173**. Cuando React solicita una ruta que empieza con `/api`, Vite reenvía esa solicitud a **Express** en el puerto **3001**. Express se conecta a **MySQL** en el puerto configurado, habitualmente **3306**. Postman puede llamar a Express directamente.

## Primera instalación en Windows

Necesitás **Node.js 24 con npm**, **MySQL o MariaDB con InnoDB** y dos terminales PowerShell. Si usás XAMPP, iniciá MySQL desde su panel. Podés ejecutar el SQL desde phpMyAdmin o desde un cliente SQL. Los comandos de terminal parten de la raíz del repositorio, donde están las carpetas `backend` y `frontend`.

### 1. Crear la base y darle acceso a Express

Para una instalación nueva, ejecutá este SQL con un usuario administrador de MySQL. Antes de ejecutarlo, reemplazá `CAMBIAR_ESTA_CLAVE` por una contraseña propia y guardala para el paso 2.

```sql
CREATE DATABASE mibanco CHARACTER SET utf8mb4;
CREATE USER 'mibanco'@'127.0.0.1' IDENTIFIED BY 'CAMBIAR_ESTA_CLAVE';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, REFERENCES
ON mibanco.* TO 'mibanco'@'127.0.0.1';
```

**Si ya tenés MiBanco instalado**, conservá tu base, tu usuario SQL y el archivo `backend/.env`. Si venís de la versión que guardaba todo en la tabla `banco`, detené la API anterior y comprobá que el usuario SQL tenga los permisos del `GRANT` de arriba. Al arrancar, la versión actual importa los datos a las tablas relacionales y conserva `banco` como respaldo de ese momento.

### 2. Configurar el backend

En la primera terminal ejecutá:

```powershell
cd backend
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

`npm.cmd ci` instala las versiones de las dependencias registradas en el proyecto. El archivo `.env` contiene la configuración privada de esa computadora. Podés abrirlo con `notepad .env`.

| Variables | Qué poner |
|---|---|
| `DB_HOST`, `DB_PORT` | La dirección y el puerto de tu servidor SQL. Para una instalación local típica son `127.0.0.1` y `3306`. |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Si seguiste el SQL anterior, la base y el usuario se llaman `mibanco`. En `DB_PASSWORD` va la contraseña que elegiste en `CREATE USER`. |
| `PORT` | Puerto donde escucha Express. La configuración del frontend espera `3001`. |
| `JWT_SECRET` | Clave privada con la que Express firma y verifica los tokens de sesión. Generala una sola vez por instalación. |
| `ADMIN_NOMBRE`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Datos del primer administrador de una **base nueva**. Elegí un correo y una contraseña de al menos 8 caracteres y hasta 72 bytes. Con ese correo y esa contraseña entrarás al sitio. |
| `LIMITE_REVISION` | Importe positivo en pesos para una **base nueva**. Por ejemplo, con `1000`, una transferencia de $1.000 se acredita directamente y una de $1.001 queda pendiente. Luego podés cambiarlo desde Administración. |

Para generar `JWT_SECRET`, ejecutá lo siguiente y copiá el resultado completo después de `JWT_SECRET=` en tu archivo. Si ya tiene un valor, conservalo.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

### 3. Iniciar Express y React

En la terminal que quedó en `backend`, ejecutá **`npm.cmd start`**. Esperá el mensaje `API MiBanco iniciada` y dejá esa terminal abierta. En una base nueva, este arranque crea el administrador y las siete tablas: `usuarios`, `cuentas`, `movimientos`, `contactos`, `sesiones`, `auditoria` y `configuracion`.

Abrí una **segunda terminal** en la raíz del proyecto y ejecutá:

```powershell
cd frontend
npm.cmd ci --include=dev
npm.cmd run dev
```

Abrí la dirección que imprima Vite e ingresá con el administrador de tu base. En los arranques siguientes alcanza con iniciar MySQL, ejecutar `npm.cmd start` en backend y `npm.cmd run dev` en frontend. Los saldos y movimientos persisten en SQL.

## Probar una transferencia y comprobar el resultado

1. **Cargá dos clientes.** En otra terminal, desde `backend`, ejecutá `npm.cmd run datos:prueba`. El lote `local` crea dos clientes, registra depósitos iniciales de $2.500 y $500 y envía $100 del primero al segundo. Repetir el mismo lote conserva los registros.
2. **Buscá las cuentas.** Entrá como administrador y abrí **Usuarios**. Los alias son `test.origen.local` y `test.destino.local`. Para entrar como cliente, generá una clave temporal desde su ficha y usala con el correo que figura allí.
3. **Comprobá la acreditación.** Con un límite de revisión de al menos $100, el lote deja $2.400 en origen y $600 en destino. Si el límite es inferior a $100, el origen queda en $2.400 y el destino sigue en $500 hasta que se apruebe la operación.
4. **Probá una revisión.** En una base de prueba, anotá el límite actual y cambialo a $100. Como cliente de origen, enviá $200 al alias de destino. Como administrador, abrí **Revisiones**. Si aprobás, el destino recibe $200. Si rechazás, los $200 vuelven al origen. Revisá el registro en **Auditoría** y restaurá el límite anterior.

También podés comprobar los saldos desde la pestaña SQL de phpMyAdmin:

```sql
SELECT u.nombre, c.alias, c.saldo
FROM mibanco.usuarios AS u
JOIN mibanco.cuentas AS c ON c.usuarioId = u.id
WHERE c.alias IN ('test.origen.local', 'test.destino.local');
```

## Probar la API con Postman

Con MySQL y Express activos, importá la [colección de MiBanco](docs/MiBanco.postman_collection.json). En **Variables** completá `baseUrl` con `http://127.0.0.1:3001/api` y cargá `adminEmail` y `adminPassword` como valores locales. Usá una base de prueba porque el recorrido crea usuarios y modifica temporalmente el límite.

Elegí **Run collection**, mantené el orden original y ejecutá una iteración. El resultado esperado es **30 solicitudes y 41 comprobaciones aprobadas**. Por ejemplo, la prueba de permisos espera un **403** cuando un cliente intenta cambiar la configuración. Ese rechazo confirma que Express aplicó el control de rol. La guía incluye un ejemplo de login manual y la ejecución equivalente con Newman. [Guía de Postman](docs/POSTMAN.md)

## Si algo falla

| Síntoma | Qué revisar |
|---|---|
| PowerShell dice que Vite no se reconoce | Desde `frontend`, ejecutá `npm.cmd ci --include=dev`. Si Windows informa `EPERM` sobre Rolldown, cerrá el Vite de ese proyecto con Ctrl+C antes de reinstalar. |
| Express muestra conexión rechazada o acceso denegado al arrancar | Verificá que MySQL esté iniciado, que el puerto coincida con `DB_PORT` y que el usuario y la contraseña del archivo `.env` correspondan a esa base. |
| La interfaz abre pero el login da error de conexión | Comprobá que la terminal de Express siga abierta. Si cambiaste su puerto, actualizá el destino del proxy en [vite.config.js](frontend/vite.config.js) y el `baseUrl` de Postman. |
| En phpMyAdmin aparece únicamente la tabla anterior `banco` | Verificá el servidor, el puerto y la base seleccionados. Iniciá el backend actual, revisá su terminal por errores de permisos y actualizá el árbol de tablas. |

Para ubicar una pantalla o una función, consultá la [guía del código archivo por archivo](docs/GUIA-DEL-CODIGO.md). Para ver los endpoints, las reglas de seguridad y las relaciones entre tablas, consultá la [documentación técnica](docs/TECNICA.md).

Para comprobar la compilación del frontend ejecutá `npm.cmd run build` desde `frontend`. Vite genera los archivos en `dist/`. Si servís esa carpeta desde otro servidor, configurá allí el reenvío de `/api` hacia Express.
