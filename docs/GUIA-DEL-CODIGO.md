# MiBanco por dentro

Para seguir una operación de principio a fin, empezá por los recorridos. Para encontrar dónde cambiar algo, usá el índice por archivo. Las rutas de cada sección son relativas a la carpeta indicada.

## Tres recorridos para leer el código

1. **Entrar y recargar.** Login entrega correo y clave al contexto. El cliente HTTP llama a `POST /api/login`. Express verifica el hash y registra la sesión en la base. La respuesta trae un token y los datos que puede ver ese usuario. React guarda el token en `sessionStorage` y la vista en memoria. Al refrescar, el contexto reconstruye la pantalla con `GET /api/sesion`.
2. **Transferir y revisar.** Con un saldo de 200.000 y un límite de 150.000, enviar 160.000 deja 40.000 disponibles y un egreso pendiente. El administrador lo encuentra en Revisiones. Si aprueba, una cuenta interna receptora recibe 160.000; si rechaza, el origen vuelve a 200.000. La revisión, los movimientos, los saldos y la auditoría se confirman juntos. Un segundo intento de resolver el mismo movimiento recibe 409.
3. **Probar sin la interfaz.** Postman envía el mismo método, dirección, token y cuerpo que React. La colección inicia sesión con ambos roles, guarda los identificadores devueltos y comprueba permisos y saldos. Una respuesta 403 en la prueba donde un cliente intenta cambiar el límite significa que el control funcionó.

## Vocabulario para seguir los recorridos

| Concepto | Qué significa en MiBanco |
|---|---|
| Componente, JSX y props | Una función describe la interfaz con JSX. Las props son datos o funciones que el padre entrega al componente, como los movimientos de una tabla o la acción de un botón. |
| Estado, efecto y contexto | El estado conserva valores entre renders. Un efecto sincroniza React con algo externo, como una consulta o un temporizador. El contexto comparte la sesión y las acciones entre muchas pantallas. |
| Endpoint y middleware | Un endpoint es una combinación de método y ruta. Un middleware es una función que interviene en la petición antes de la respuesta, por ejemplo para validar el token. |
| Autenticación y autorización | El login identifica a la persona. El rol, la sesión vigente y el estado actual de la cuenta determinan qué operación puede realizar. |
| Hash y token | bcrypt permite comparar contraseñas con un hash almacenado. El JWT firmado identifica temporalmente la sesión en cada petición. La firma protege su integridad; el contenido puede leerse. |
| Transacción, commit y rollback | La base agrupa cambios que deben persistir juntos. Commit los confirma y rollback los revierte. El bloqueo de fila evita que dos escrituras calculen desde el mismo saldo anterior. |
| Alias, CBU y movimiento | Alias y CBU identifican un destino. El movimiento registra el importe con signo y su estado. El saldo disponible ya refleja un egreso pendiente. |

## Raíz y documentación

| Archivo | Responsabilidad y funcionamiento |
|---|---|
| [README.md](../README.md) | Punto de entrada para instalar el proyecto, configurar la base, arrancar los dos procesos y recorrer la demo con las cuentas del TP. |
| [.gitignore](../.gitignore) | Define qué archivos locales Git debe omitir, como `.env`, `node_modules`, `dist` y los logs. Permite compartir la configuración de ejemplo sin subir claves locales. |
| [docs/GUIA-DEL-CODIGO.md](../docs/GUIA-DEL-CODIGO.md) | Esta guía relaciona los archivos con las acciones que se pueden observar en la aplicación. |
| [docs/TECNICA.md](../docs/TECNICA.md) | Referencia del modelo de almacenamiento, los permisos, las transacciones y el contrato HTTP. Consultala para conocer el cuerpo y los resultados de cada endpoint. |
| [docs/POSTMAN.md](../docs/POSTMAN.md) | Explica cómo importar y ejecutar la colección, probar una petición manual y repetir el recorrido con Newman. |
| [docs/MiBanco.postman_collection.json](../docs/MiBanco.postman_collection.json) | Prueba ejecutable. Los scripts previos generan identificadores para la corrida y los posteriores verifican respuestas y guardan tokens e IDs para la siguiente petición. El recorrido crea dos clientes, verifica saldos y permisos y restaura el límite al terminar. |

## Servidor y persistencia

Carpeta `backend/`.

| Archivo | Responsabilidad y funcionamiento |
|---|---|
| [package.json](../backend/package.json) | Declara los módulos de Node, las dependencias Express, mysql2, bcryptjs y jsonwebtoken, y los comandos `start` y `dev`. Ambos leen `.env`; `dev` también reinicia el servidor cuando cambia el código. |
| [package-lock.json](../backend/package-lock.json) | Fija las versiones concretas del backend y de sus dependencias indirectas. `npm ci` reproduce esa instalación. |
| [.env.example](../backend/.env.example) | Plantilla para la configuración local. `DB_HOST` y `DB_PORT` ubican el servidor SQL; `DB_USER`, `DB_PASSWORD` y `DB_NAME` identifican la conexión. `PORT` selecciona el puerto HTTP y `JWT_SECRET` es la clave con la que se firman y verifican los tokens. |
| [app.js](../backend/app.js) | Punto de entrada de Node. Crea la aplicación Express, habilita cuerpos JSON con un límite de 16 KB, monta el router bajo `/api` e indica que las respuestas privadas no se guarden en caché. Inicializa la base antes de escuchar en localhost. Al final traduce las rutas desconocidas y los errores a respuestas JSON. |
| [datos-prueba.js](../backend/datos-prueba.js) | Carga opcionalmente un lote de clientes, depósitos y una transferencia. Se ejecuta por consola y usa las operaciones reales del banco. |
| [src/schema.sql](../backend/src/schema.sql) | Define las siete tablas, claves primarias, claves foráneas y tipos decimales de los saldos. |
| [src/relaciones.js](../backend/src/relaciones.js) | Reconstruye usuarios y sus cuentas desde las tablas; compara filas anteriores y nuevas y persiste altas, cambios y bajas en orden de dependencia. |
| [src/db.js](../backend/src/db.js) | `pool` reutiliza conexiones SQL. `iniciar()` crea el esquema, migra los datos anteriores o inicializa el administrador configurado. `transaccion(escribir, fn)` reconstruye el estado desde las relaciones, ejecuta la función recibida y confirma el resultado. Para escribir bloquea la fila con `FOR UPDATE`; ante un error revierte y siempre libera la conexión. |
| [src/api.js](../backend/src/api.js) | Es la frontera HTTP. `texto`, `importe` y `datos` validan entradas. El login verifica la clave con bcrypt y emite el JWT. El middleware verifica su firma; `ruta` comprueba además sesión activa, usuario y rol dentro de la transacción. Las rutas llaman a `operaciones`. `publico` quita hashes y sesiones internas; `vista` arma los datos visibles para el solicitante. |
| [src/banco.js](../backend/src/banco.js) | Implementa las reglas del banco. `operaciones(estado, sesion)` reúne las funciones que actúan con la identidad validada. `transferir` debita, registra el egreso y decide si corresponde acreditar o retener. `resolverTransferencia` acredita o devuelve el importe. `ajustarSaldo` registra créditos y débitos administrativos. Las demás operaciones crean, editan, bloquean o eliminan usuarios, restablecen claves y cambian el límite. `registrar` agrega la entrada de auditoría. |

## Arranque y estado de React

Carpeta `frontend/`.

| Archivo | Responsabilidad y funcionamiento |
|---|---|
| [package.json](../frontend/package.json) | Declara React y React DOM para la interfaz, Vite para desarrollo y compilación, y Oxlint para el análisis estático. `dev`, `build`, `preview` y `lint` son los comandos disponibles. |
| [package-lock.json](../frontend/package-lock.json) | Fija el árbol de dependencias del navegador y sus herramientas de compilación. Se instala desde la carpeta frontend. |
| [.oxlintrc.json](../frontend/.oxlintrc.json) | Configura las comprobaciones de React, entre ellas el orden de los hooks y las exportaciones compatibles con la recarga de componentes. |
| [vite.config.js](../frontend/vite.config.js) | Activa el plugin React. En desarrollo, Vite sirve la interfaz y reenvía `/api` a Express en el puerto 3001. La lista de hosts permite abrir la demo desde un subdominio temporal de Cloudflare. |
| [index.html](../frontend/index.html) | Documento que recibe el navegador. Declara el favicon, crea el contenedor `root` y carga `src/main.jsx` como módulo. |
| [src/main.jsx](../frontend/src/main.jsx) | Busca `root`, monta el árbol React con `createRoot`, importa los estilos en orden y envuelve `App` en `StrictMode` para las comprobaciones de desarrollo. |
| [src/App.jsx](../frontend/src/App.jsx) | Elige Login o el layout según la sesión. `irA` cambia la pantalla mediante estado de React y puede llevar parámetros como `usuarioId`. `PERMITIDAS` determina las vistas del menú por rol. También centraliza avisos, cierre de sesión y resaltado del movimiento recién creado. |
| [src/context/api.js](../frontend/src/context/api.js) | `pedir` envía solicitudes con `fetch`, serializa el cuerpo a JSON, adjunta el token Bearer y convierte errores HTTP en excepciones. `buscarCuenta` codifica el texto de búsqueda y consulta `/destinatarios`. |
| [src/context/BancoContext.jsx](../frontend/src/context/BancoContext.jsx) | `BancoProvider` comparte la vista y las acciones entre pantallas. Al recargar intenta recuperar `/sesion` con el token de la pestaña. `enviar` evita superponer mutaciones en esa interfaz, actualiza la vista con la respuesta y limpia la sesión al recibir 401. `useBanco()` permite consumir el contexto. La lista de pendientes se deriva de los movimientos visibles. |
| [src/utils.js](../frontend/src/utils.js) | Funciones compartidas de presentación: formatean pesos, importes con signo, fechas e iniciales. `normalizar` facilita comparar texto y `generarAlias` sugiere un alias para el formulario. El archivo conserva generadores auxiliares del TP; las altas y claves efectivas se resuelven en el servidor. |
| [src/hooks/useCountUp.js](../frontend/src/hooks/useCountUp.js) | Hook de animación. Guarda el valor anterior en una referencia y usa `requestAnimationFrame` para interpolar hasta el objetivo. Cancela la animación al cambiar el objetivo o desmontar el componente. Solo afecta el número dibujado. |

## Pantallas

Carpeta `frontend/src/pages/`.

| Archivo | Responsabilidad y funcionamiento |
|---|---|
| [Login.jsx](../frontend/src/pages/Login.jsx) | Gestiona correo, contraseña, espera y errores. Al enviarlo llama a `login` del contexto; una respuesta exitosa cambia la sesión y `App` muestra la pantalla del rol. |
| [cliente/Home.jsx](../frontend/src/pages/cliente/Home.jsx) | Lee los importes de la sesión y presenta el resumen de cuenta, accesos a operaciones y movimientos recientes. El estado de ocultación cambia cómo se muestran los importes. |
| [cliente/Alias.jsx](../frontend/src/pages/cliente/Alias.jsx) | Muestra titular, alias y CBU de la cuenta actual. El botón de copia usa `navigator.clipboard`; la confirmación visual también aparece si el navegador deniega la copia. |
| [cliente/Movimientos.jsx](../frontend/src/pages/cliente/Movimientos.jsx) | Filtra los movimientos de la sesión por texto y por ingresos, egresos o pendientes. Pasa la lista resultante a `MovimientosTabla`; cambiar un filtro se resuelve en el navegador. |
| [cliente/Transferir.jsx](../frontend/src/pages/cliente/Transferir.jsx) | Espera 200 ms antes de consultar el destino y descarta respuestas de búsquedas anteriores. Muestra saldo disponible, contactos y advertencia de revisión. Al confirmar llama a `transferir`; `App` usa el identificador recibido para resaltar la operación. |
| [admin/Panel.jsx](../frontend/src/pages/admin/Panel.jsx) | Calcula indicadores a partir de usuarios y movimientos visibles. La custodia suma saldos de clientes y el volumen diario suma valores absolutos de movimientos de hoy que no estén rechazados. Una transferencia interna puede aportar débito y crédito a ese indicador. |
| [admin/Usuarios.jsx](../frontend/src/pages/admin/Usuarios.jsx) | Presenta y filtra el listado administrativo. Desde una fila se abre la ficha o una acción de gestión. Usa el mismo componente de acciones que la pantalla de detalle. |
| [admin/UsuarioDetalle.jsx](../frontend/src/pages/admin/UsuarioDetalle.jsx) | Busca al usuario por `usuarioId` en la vista administrativa. Muestra la ficha y los movimientos; el formulario envía tipo, importe y motivo a `ajustarSaldo` y refleja la respuesta del servidor. |
| [admin/UsuarioForm.jsx](../frontend/src/pages/admin/UsuarioForm.jsx) | Formulario compartido de alta y edición. Inicializa los campos desde el usuario cuando existe, sugiere alias y respeta una edición manual. Al guardar convierte el saldo a número y muestra el error que devuelve `onGuardar`. |
| [admin/AccionesUsuario.jsx](../frontend/src/pages/admin/AccionesUsuario.jsx) | Coordina qué modal se abre para crear, editar, bloquear, eliminar o generar una clave. Espera el resultado de la acción del contexto antes de informar éxito o error. La clave temporal se muestra al administrador tras la respuesta. |
| [admin/Revisiones.jsx](../frontend/src/pages/admin/Revisiones.jsx) | Lista las transferencias pendientes y las últimas resueltas. Envía el ID del movimiento y la decisión a la API. El servidor comprueba de nuevo que esté pendiente para impedir una segunda resolución. |
| [admin/Configuracion.jsx](../frontend/src/pages/admin/Configuracion.jsx) | Permite editar el límite de revisión. Valida que sea positivo, envía `guardarConfig` y comunica el resultado. |
| [admin/Auditoria.jsx](../frontend/src/pages/admin/Auditoria.jsx) | Presenta las entradas de auditoría de la vista de administrador. Organiza la consulta por tipo y página con 25 registros por página. Cada registro identifica actor, acción, detalle y momento. |

## Componentes reutilizables

Carpeta `frontend/src/components/`.

| Archivo | Responsabilidad y funcionamiento |
|---|---|
| [Layout.jsx](../frontend/src/components/Layout.jsx) | Arma la estructura compartida con menús por rol, pantalla activa, título, avisos y cierre de sesión. Recibe el contenido de la página mediante `children`. |
| [Buscador.jsx](../frontend/src/components/Buscador.jsx) | Campo de búsqueda controlado. Muestra el `valor` que recibe y notifica el cambio al padre para que este filtre sus datos. |
| [Segmento.jsx](../frontend/src/components/Segmento.jsx) | Dibuja opciones de selección única, marca la activa y llama a `onChange` con el identificador elegido. |
| [MovimientosTabla.jsx](../frontend/src/components/MovimientosTabla.jsx) | Convierte movimientos en filas con fecha, detalle, estado e importe. Puede resaltar una operación y agregar la columna de cliente con navegación a su ficha. |
| [EstadoBadge.jsx](../frontend/src/components/EstadoBadge.jsx) | Traduce el código de estado recibido a una etiqueta visual. Permite reconocer estados de cuenta y de operación usando la misma convención en varias pantallas. |
| [StatCard.jsx](../frontend/src/components/StatCard.jsx) | Tarjeta configurable para un indicador. Recibe icono, etiqueta, valor y detalle; admite una acción al pulsarla. |
| [Icon.jsx](../frontend/src/components/Icon.jsx) | Busca la geometría por nombre en `PATHS` y genera un SVG con el tamaño solicitado. Centraliza los iconos usados por los componentes. |
| [Modal.jsx](../frontend/src/components/Modal.jsx) | Muestra un diálogo con contenido recibido. Escape, el fondo y el botón de cierre llaman a `onCerrar`. El efecto retira su listener cuando el diálogo se desmonta. |
| [ConfirmDialog.jsx](../frontend/src/components/ConfirmDialog.jsx) | Compone un `Modal` con mensaje y acciones de cancelar o confirmar. El componente padre suministra el callback que realiza el cambio. |

## Estilos y recursos

Carpeta `frontend/`.

| Archivo | Responsabilidad y funcionamiento |
|---|---|
| [src/index.css](../frontend/src/index.css) | Reglas globales mínimas para dimensiones, cuerpo y botones. `main.jsx` carga después las hojas especializadas. |
| [src/styles/base.css](../frontend/src/styles/base.css) | Estilos base compartidos por las pantallas; define la apariencia común que luego especializan las demás hojas. |
| [src/styles/app.css](../frontend/src/styles/app.css) | Estilos de la aplicación de home banking, su distribución y elementos de las vistas de cliente. |
| [src/styles/admin.css](../frontend/src/styles/admin.css) | Estilos de paneles, fichas, tablas y controles del área administrativa. |
| [src/styles/login.css](../frontend/src/styles/login.css) | Estilos de la pantalla de acceso, el formulario y la presentación del fondo. |
| [public/favicon.svg](../frontend/public/favicon.svg) | Icono de pestaña referenciado desde el HTML. Vite sirve los archivos de `public` desde la raíz. |
| [public/icons.svg](../frontend/public/icons.svg) | Recurso vectorial disponible en la carpeta pública. Los componentes actuales dibujan sus iconos con `Icon.jsx`. |
| [src/assets/login-fondo.webp](../frontend/src/assets/login-fondo.webp) | Imagen que importa la pantalla de acceso para su fondo principal. |
| [src/assets/login-fondo-800.webp](../frontend/src/assets/login-fondo-800.webp) | Variante de menor resolución que Login entrega a los estilos para el fondo adaptable. |
| [src/assets/hero.png](../frontend/src/assets/hero.png) | Recurso gráfico conservado en el proyecto. No se encontró una referencia directa desde las pantallas, estilos o HTML actuales. |
| [src/assets/manos-entrelazadas.jpg](../frontend/src/assets/manos-entrelazadas.jpg) | Recurso gráfico conservado en el proyecto. No se encontró una referencia directa desde las pantallas, estilos o HTML actuales. |
| [src/assets/react.svg](../frontend/src/assets/react.svg) | Recurso gráfico conservado en el proyecto. No se encontró una referencia directa desde las pantallas, estilos o HTML actuales. |
| [src/assets/vite.svg](../frontend/src/assets/vite.svg) | Recurso gráfico conservado en el proyecto. No se encontró una referencia directa desde las pantallas, estilos o HTML actuales. |

## Archivos que aparecen al trabajar

`backend/.env` es la configuración privada de cada equipo. Cada `node_modules/` contiene dependencias instaladas con npm y `frontend/dist/` es la salida generada por Vite. El estado de las cuentas se guarda en el servidor SQL configurado. El túnel de Cloudflare, cuando está activo, es un proceso externo que reenvía tráfico hacia Vite.
