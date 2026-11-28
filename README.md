# MiBanco · Sistema de Home Banking

Proyecto académico del Grupo 5 de Plataformas de Desarrollo. Integrantes según el TP: Azocar Aristides, Olcese Aldana y Soldani Maria Fernanda.

## Preparar la base

Usá Node.js 24, npm y un servidor local MySQL o MariaDB con InnoDB. En XAMPP iniciá MySQL desde el panel. En el cliente SQL, ejecutá lo siguiente con una cuenta que pueda crear bases y usuarios. Elegí una contraseña propia para el usuario de la aplicación.

```sql
CREATE DATABASE mibanco CHARACTER SET utf8mb4;
CREATE USER 'mibanco'@'127.0.0.1' IDENTIFIED BY 'CAMBIAR_ESTA_CLAVE';
GRANT SELECT, INSERT, UPDATE, CREATE ON mibanco.* TO 'mibanco'@'127.0.0.1';
```

## Iniciar en Windows

Desde la raíz del repositorio, en una terminal PowerShell:

```powershell
cd backend
npm.cmd ci
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

En `.env`, colocá el resultado del último comando en `JWT_SECRET` y completá `DB_PASSWORD` con la clave elegida en SQL. Verificá host, puerto, usuario y base. Si ya tenés un archivo configurado, conservá sus valores. Iniciá la API con `npm.cmd start`. En el primer arranque crea la tabla y carga las cuentas de demostración. Los siguientes arranques recuperan los datos guardados.

En una segunda terminal desde la raíz:

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Abrí la dirección que muestra Vite, normalmente http://localhost:5173. El frontend envía las solicitudes a `/api` y Vite las reenvía a Express en el puerto 3001. Si cambiás ese puerto, actualizá también el proxy de Vite y la variable de Postman. Para una compilación estática ejecutá `npm.cmd run build` en frontend. Al servir los archivos de dist, configurá un proxy para `/api` hacia Express.

| Perfil de demo | Correo | Contraseña |
|---|---|---|
| Administrador | admin@demo.com | 123456 |
| Carlos | carlos@demo.com | abcdef |
| Martina | martina@demo.com | 123456 |

Las credenciales de demostración son públicas. Usá esta configuración con datos ficticios en localhost.

## Recorrido desde la pantalla

1. Entrá como Carlos. Consultá saldo, movimientos, alias y CBU.
2. Transferí 100 a `martina.rios`. Cerrá sesión e ingresá como Martina para ver la acreditación.
3. Con Carlos, enviá un importe superior al límite e inferior a su saldo. El límite inicial es 150000. Verificá la retención.
4. Como administrador, abrí Revisiones y rechazá la transferencia de Carlos. Consultá Auditoría. Volvé a entrar como Carlos y verificá la devolución del importe.
5. En Administración también podés crear un cliente, ajustar saldo, editarlo y bloquearlo. Comprobá el bloqueo intentando ingresar con su correo.

[Guía del código, archivo por archivo](docs/GUIA-DEL-CODIGO.md) · [Arquitectura y contrato HTTP](docs/TECNICA.md) · [Guía de Postman](docs/POSTMAN.md) · [Colección importable](docs/MiBanco.postman_collection.json)

## Subir la rama

Desde la raíz, comprobá la rama y el destino antes del push.

```powershell
git status -sb
git remote -v
git push -u origin backend-express
```

En GitHub abrí el pull request desde esa rama hacia `main`.
