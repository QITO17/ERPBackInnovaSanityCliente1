# Alcance de inspecciones por asignación

## Política

La autorización combina dos controles independientes:

1. El middleware `permiso` valida la acción (`inspecciones.ver`, `crear`, `editar` o `cerrar`).
2. `acceso-inspeccion.service` valida el alcance sobre el registro. Un usuario normal necesita una asignación activa; `inspecciones.supervisar` permite consultar todas. `inspecciones.asignar` también da alcance global para que el responsable de asignación pueda administrar cualquier inspección.

Los accesos directos no autorizados responden 404 sin revelar si el registro existe. Los listados se filtran mediante un `INNER JOIN` a `inspectores_inspeccion`, no en memoria.

La asignación no concede permisos de acción ni acceso a formatos, reglas, usuarios u otros módulos. Las tareas de acciones correctivas conservan su autorización propia para no bloquear a sus responsables.

## Auditoría y permisos

`inspectores_inspeccion` conserva el usuario y fecha de asignación y, al retirar, el usuario y fecha de retiro. Los registros se retiran lógicamente y no se borran. Un índice parcial impide dos asignaciones activas del mismo usuario a la misma inspección.

Permisos nuevos:

- `inspecciones.supervisar`: consultar todas las inspecciones.
- `inspecciones.asignar`: asignar y retirar inspectores.

La migración concede inicialmente ambos permisos sólo al rol existente `Administrador`. Otros roles deben recibirlos mediante la administración normal de roles y permisos, de acuerdo con la responsabilidad real de supervisión.

## Transición de datos

La migración `20261216000003-asignar-inspectores-inspecciones.js` asigna una inspección histórica a su iniciador exclusivamente cuando ese usuario existe y está activo. No inventa responsables. Las inspecciones sin iniciador válido quedan sin asignar y sólo son visibles para supervisores o asignadores, quienes podrán regularizarlas.

Antes de producción, aplicar en una copia de pruebas:

```powershell
cd backend-api
npm.cmd run migrate
node --test tests/acceso-inspecciones.test.js
```

Revisar después las inspecciones sin asignación con una consulta controlada a `inspecciones`/`inspectores_inspeccion`. La migración no fue ejecutada automáticamente contra ninguna base de producción.
