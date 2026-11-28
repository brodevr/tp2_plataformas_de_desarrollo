# MiBanco · Sistema de Home Banking

Proyecto académico del Grupo 5 de Plataformas de Desarrollo. Integrantes según el TP: Azocar Aristides, Olcese Aldana y Soldani Maria Fernanda.

## Preparar la base

Usá Node.js 24, npm y un servidor local MySQL o MariaDB con InnoDB. En XAMPP iniciá MySQL desde el panel. En el cliente SQL, ejecutá lo siguiente con una cuenta que pueda crear bases y usuarios. Elegí una contraseña propia para el usuario de la aplicación.

```sql
CREATE DATABASE mibanco CHARACTER SET utf8mb4;
CREATE USER 'mibanco'@'127.0.0.1' IDENTIFIED BY 'CAMBIAR_ESTA_CLAVE';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, REFERENCES ON mibanco.* TO 'mibanco'@'127.0.0.1';
```

## Iniciar en Windows

Desde la raíz del repositorio, en una terminal PowerShell:

```powershell
cd backend
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

En `.env`, colocá el resultado del último comando en `JWT_SECRET` y completá `DB_PASSWORD` con la clave elegida en SQL. Verificá host, puerto, usuario y base. Si ya tenés un archivo configurado, conservá sus valores. Iniciá la API con `npm.cmd start`. Si la base es nueva, completá también ADMIN_NOMBRE, ADMIN_EMAIL, ADMIN_PASSWORD y LIMITE_REVISION en .env antes de iniciar. Express crea siete tablas y un único administrador. Si existe la tabla anterior banco con datos, importa esos registros con sus claves y saldos y conserva la tabla como respaldo. Detené la API anterior antes de migrar. Si el usuario SQL se creó con la guía anterior, ejecutá el GRANT actualizado antes del arranque.

En una segunda terminal desde la raíz:

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Abrí la dirección que muestra Vite, normalmente http://localhost:5173. El frontend envía las solicitudes a `/api` y Vite las reenvía a Express en el puerto 3001. Si cambiás ese puerto, actualizá también el proxy de Vite y la variable de Postman. Para una compilación estática ejecutá `npm.cmd run build` en frontend. Al servir los archivos de dist, configurá un proxy para `/api` hacia Express.

## Cargar datos de prueba y recorrer el sistema

Desde backend ejecutá `npm.cmd run datos:prueba`. El lote local crea dos clientes identificables por sus alias `test.origen.local` y `test.destino.local`, dos depósitos iniciales y una transferencia de 100 pesos. Se aplica el límite de revisión de la base. Repetir el mismo lote conserva sus registros. Para otro lote usá, por ejemplo, `npm.cmd run datos:prueba -- clase`.

Entrá con tu administrador y abrí Usuarios. Para iniciar sesión con uno de esos clientes, generá su clave temporal desde su ficha. Consultá sus movimientos, transferí al alias del otro cliente y comprobá el saldo o la revisión pendiente. La colección de Postman usa credenciales que configurás localmente.

[Guía del código](docs/GUIA-DEL-CODIGO.md) · [Tablas y API](docs/TECNICA.md) · [Guía de Postman](docs/POSTMAN.md) · [Colección](docs/MiBanco.postman_collection.json)
