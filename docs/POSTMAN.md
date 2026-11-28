# Probar la API en Postman

1. Arrancá MySQL y Express según el README. Para estas pruebas alcanza con el backend.
2. En Postman de escritorio elegí **Import** y seleccioná `docs/MiBanco.postman_collection.json`.
3. En **Variables** de la colección comprobá que `baseUrl` sea `http://127.0.0.1:3001/api`. Completá adminEmail y adminPassword con un administrador de la base de prueba como valores locales. Los scripts cargan automáticamente los tokens, alias e identificadores durante la ejecución.
4. Abrí **Run collection**, seleccioná todas las peticiones en su orden original y ejecutá una iteración. Los controles posteriores a cada respuesta aparecen en **Test Results**. El recorrido incluye respuestas 400, 401, 403 y 409 que deben figurar como pruebas aprobadas.
5. Revisá especialmente las pruebas de saldo en origen y destino después de aprobar y rechazar. En una ejecución completa se crean dos clientes de prueba, se eliminan al final y se restaura el límite anterior. La auditoría conserva el historial.

Usá una base de demo exclusiva y ejecutá una colección a la vez. El recorrido modifica temporalmente el límite global a 50. Si lo interrumpís, restaurá el valor original en Administración → Configuración y revisá los usuarios creados por esa ejecución.

## Probar una petición a mano

Enviá `POST {{baseUrl}}/login` con **Body → raw → JSON**:

```json
{"email":"{{clienteEmail}}","password":"{{clientePassword}}"}
```

Definí clienteEmail y clientePassword con una cuenta cliente existente antes de enviar la petición. Copiá el valor de `token`. En una petición nueva, elegí **Authorization → Bearer Token**, pegalo y enviá `GET {{baseUrl}}/cuentas/mia`. Esperá HTTP 200 y verificá que el correo corresponda a tu cliente. Para probar un permiso, con ese mismo token enviá `PUT {{baseUrl}}/config` con `{"limiteRevision":500}`. El resultado esperado es 403.

## Ejecutar la misma colección desde consola

Con Express activo, desde la raíz del proyecto:

```powershell
npx.cmd --yes newman run docs/MiBanco.postman_collection.json -e entorno-local.json
```

Exportá un entorno privado con adminEmail y adminPassword como entorno-local.json y guardalo fuera de Git. Si usás otro puerto, agregá `--env-var "baseUrl=http://127.0.0.1:OTRO_PUERTO/api"`. Ejecutá la colección de nuevo desde el inicio para generar usuarios y tokens nuevos.
