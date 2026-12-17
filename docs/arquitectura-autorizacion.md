# Arquitectura de autorización

## Diagnóstico verificado

La autorización ocurre en dos pasos por cada petición protegida:

1. `middleware/auth.js` valida el JWT, consulta el usuario y su rol, obtiene de
   `permissions` los permisos activos asociados mediante `role_permissions` y
   los guarda en `req.permisos`. Los permisos se consultan en cada petición;
   no existe caché local que conserve una autorización revocada.
2. `middleware/permiso.js` compara `req.permisos` con los permisos declarados
   por la ruta. Cuando una ruta declara varios, basta uno de ellos. Una ausencia
   devuelve HTTP 403; una petición sin autenticación devuelve HTTP 401.

El JWT identifica al usuario, pero no contiene los permisos. Por ello una
modificación de rol no requiere emitir otro token. El backend vuelve a resolver
el rol y los permisos del usuario en cada petición. Esto también evita
inconsistencias entre varias instancias del backend.

El middleware no recibe información sobre la pantalla que originó la llamada.
La autorización depende de la ruta solicitada y de sus permisos declarados.
Antes de esta refactorización, Recepción invocaba directamente:

| Petición desde Recepción | Permiso exigido anteriormente |
| --- | --- |
| `GET /api/proveedores` | `Proveedores.Ver` |
| `GET /api/productos` | `Productos.Ver` |
| `GET /api/unidad-medida` | `UnidadMedida.Ver` |
| `GET /api/vehiculos` | `Vehiculos.Ver` |
| `GET /api/bodegas` | `Bodegas.Ver` |
| `GET /api/lugar-area` | `LugarArea.Ver` |
| `GET /api/categoria-producto` | `CategoriaProducto.Ver` |

Por tanto, un rol con `Recepcion.Ver` recibía 403 al cargar esos catálogos.
El rechazo era correcto respecto a la ruta, pero la ruta utilizada no
representaba el contexto funcional real.

La auditoría global también encontró que
`POST /api/calidad/acciones-correctivas/:id/cerrar` solo heredaba autenticación.
Ahora exige `acciones_correctivas.editar`. Además,
`produccion.cambiar_bodega_destino` se comprobaba dentro del controlador pero
no era detectado por el sincronizador; ahora pertenece al catálogo central de
permisos internos.

## Modelo vigente

La unidad de autorización es `Módulo.Recurso.Acción`; para recursos que
coinciden con el módulo se conserva el formato compatible `Módulo.Acción`.
Los nombres existentes no se renombran para evitar dejar roles sin acceso.

- Los CRUD administrativos mantienen permisos independientes `Ver`, `Crear`,
  `Editar` y `Eliminar`.
- Las acciones de negocio mantienen permisos propios, por ejemplo
  `Inventario.Ajustar`, `produccion.cerrar` y
  `ventas.pedidos.confirmar`.
- Una dependencia entre módulos usa endpoints bajo el módulo consumidor y los
  permisos normales de ese módulo. No se agrega el permiso del módulo proveedor
  como alternativa a su ruta administrativa.

Recepción protege sus referencias con cualquiera de `Recepcion.Ver`,
`Recepcion.Crear` o `Recepcion.Editar`. El mismo patrón se aplica a Productos,
Vehículos y Usuarios. Esto evita administrar permisos técnicos adicionales.
Los siete endpoints `GET /api/recepciones/referencias/*` reutilizan las consultas
de los catálogos, no habilitan POST, PUT, PATCH o DELETE, ni autorizan
`GET /api/proveedores`, `GET /api/productos` u otras pantallas maestras.

Toda dependencia futura debe exponerse mediante una ruta contextual del módulo
consumidor y cubrirse con pruebas de aislamiento.

## Inventario de módulos y familias de permisos

| Módulo/recurso | Acciones |
| --- | --- |
| Administración: Usuarios, Roles, Permisos, Menus | Ver, Crear, Editar, Eliminar |
| Maestros: Cargos, Proveedores, Terceros, Clientes, Productos, Categorías, Materias primas, Unidades, Vehículos, Lugares, Bodegas | Ver, Crear, Editar, Eliminar |
| Recepción | Ver, Crear, Editar, Eliminar |
| Inventario | Ver, Ajustar, Contar, Trasladar, congelar/liberar lotes y consultar bloqueos |
| Calidad | Ver, Crear, Editar, Eliminar |
| Inspecciones | Ver, Crear, Editar, Cerrar |
| Acciones correctivas | Ver, Editar |
| Desviaciones | Ver, Editar, Cerrar |
| Reglas | Ver, Crear, Editar, Eliminar |
| Producción | Ver, Crear, Editar, cerrar, cancelar, confirmar salida, control y mermas |
| Ventas/Pedidos | Ver, Crear, Editar, Confirmar, Cancelar |
| Reportes | Trazabilidad de producto y de calidad |

El inventario exacto y actualizado se obtiene con `npm run audit:permisos`.
Actualmente contiene 106 permisos: 105 declarados por rutas y
`produccion.cambiar_bodega_destino`, evaluado dentro del flujo de cierre.
La coherencia con las comprobaciones del frontend se valida con
`npm run audit:permisos:frontend`.

Los nombres históricos mezclan `PascalCase.Accion` y nombres minúsculos con
varios segmentos. Se mantienen como identificadores estables para no romper
roles. Todo permiso nuevo debe seguir `modulo.recurso.accion` en minúsculas;
una normalización de los existentes requiere una migración de alias y no debe
hacerse mediante renombrado directo.

## Backend y frontend

El backend es la autoridad definitiva. `SessionService` mantiene en memoria los
permisos efectivos entregados por login/perfil. `PermissionGuard` protege las
rutas Angular y las pantallas/acciones consultan `hasPermission`,
`hasAnyPermission` o `hasAllPermissions`. Las tarjetas principales se filtran
con el mismo servicio. Estas comprobaciones solo mejoran la interfaz; no
sustituyen el middleware.

## Compatibilidad

La migración `20261216000002-restaurar-permisos-internos.js` garantiza que los
permisos evaluados dentro de controladores no sean eliminados por una
sincronización basada solamente en rutas. Recupera asignaciones desde las tablas
de respaldo creadas por la migración anterior y asigna estos permisos al rol
Administrador. No elimina datos en `up` ni en `down`.

Debe validarse primero contra una copia de la base de datos con:

```sh
npm run migrate
npm run audit:permisos
```

## Regla para nuevas dependencias

1. Identificar consumidor, recurso y operación mínima.
2. Crear una ruta contextual de solo lectura o acción específica.
4. No reutilizar el endpoint administrativo ni aceptar permisos globales.
5. Probar autorización positiva, 403 directo, aislamiento CRUD y revocación.
