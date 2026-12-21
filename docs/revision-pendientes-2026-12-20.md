# Revisión funcional, visual y técnica — 20 de diciembre de 2026

Se revisaron los repositorios actuales y se consultó la base configurada antes de editar. Ambos repositorios estaban limpios en la rama `Olarte`. Las consultas de diagnóstico no modificaron registros operativos. Después de validar los cambios se ejecutó únicamente la nueva migración aditiva de aprobación de novedades. No se publicaron versiones ni se enviaron mensajes a terceros.

## Resultado de los 18 puntos

| N.º | Tema | Hallazgo y resultado |
| --- | --- | --- |
| 1 | Lugar o Área en Recepción | Retirado de creación y edición. La columna y las relaciones históricas se conservan; el detalle muestra el nombre histórico. Editar otros datos ya no exige que ese lugar antiguo siga activo. |
| 2 | Recepción cárnica | La categoría MP-CAR exige lote, vencimiento y temperatura; sus productos activos tienen condición térmica. Las pruebas de registro/validación/finalización cárnica pasan, incluidos rechazos por temperatura y recepción parcial. No se reprodujo el inconveniente original: falta el mensaje, producto y paso exactos. No se alteraron requisitos para hacer pasar datos incompletos. |
| 3 | Alertas para Mariana y Edison | No existía un canal funcional de notificaciones en la app. Se implementó **Calidad · Recepción**, con contador de novedades pendientes y acceso a la recepción en su pestaña Acciones de mejora. Actualiza cada 30 segundos, al volver a la ventana y manualmente. Consulta datos persistidos; una caída no descarta las novedades conocidas. Es una alerta dentro de la aplicación. |
| 4 | Aprobar inconsistencias | Nuevo permiso **Recepcion.AprobarInconsistencias**, exigido por backend y frontend. Crear/editar no concede aprobación. La decisión registra justificación, usuario y fecha por separado; conserva la observación original, bloquea una segunda decisión y protege los datos fuente ya revisados. La decisión se confirma en DB antes de responder éxito. |
| 5 | Cierre posterior de inspecciones | Corregido. Consultar una inspección antigua pendiente de acciones ya no la cierra de oficio al resolverse sus novedades. Un revisor autorizado puede cerrarla después, incluso desde Cerrada incompleta si sus respuestas realmente están completas. Siguen siendo obligatorias las respuestas y la resolución de desviaciones/acciones. Se conserva fecha, inicio y respuestas originales; se registra el cierre por separado. |
| 6 | Ana diligencia / Edison cierra | Ya existía la separación de permisos y asignaciones. Ana tiene ver/crear/editar inspecciones y no cerrar; Edison tiene cierre y supervisión. Se mantuvo esa separación. La programación o inspección debe tener a Ana asignada. Falta la aceptación operativa con sus sesiones reales. |
| 7 | Diligenciamiento BPH y EPP | Se identificó el formato combinado FO-BPH-13-01 y se corrigió el día operativo UTC: el bloqueo diario ahora usa Colombia en backend y frontend. Evita que el día cambie a las 19:00 locales. No se afirma que este fuera el error originalmente reportado: faltan mensaje y secuencia para reproducirlo. |
| 8 | Tablet, Recepción y Calidad | Ajustadas rejillas para que puedan reducirse con el menú abierto. La inspección usa también el ancho real del contenedor para reorganizar metadatos, checklist y parámetros. Pendiente validación visual en tablet real. |
| 9 | Tablas desbordadas | Reforzados anchos máximos y desplazamiento horizontal de los contenedores usados en los módulos. Pendiente confirmar visualmente todos los tamaños y menú abierto/cerrado. |
| 10 | Tablas uniformes | Ya existían estilos compartidos. Se reforzaron tamaño de texto de celdas, contenedores y alineación de estados; se conservaron las reglas comunes de encabezados y columnas de acciones. Pendiente aceptación visual general. |
| 11 | Botones fuera del contenedor | Ajustadas barras de acciones y encabezados para admitir varias filas; reorganizadas acciones de inspección en espacios reducidos. Pendiente aceptación visual. |
| 12 | Buscadores | Unificada la presentación de los buscadores de listados comunes, con ancho máximo adaptable y la misma tipografía. Se mantuvieron los filtros y contratos de cada módulo. Los selectores de producto ya tienen componente compartido con búsqueda. No se realizó una reescritura general de filtros; la revisión visual y de interacción de todos los módulos sigue pendiente. |
| 13 | Títulos | Reforzada la escala y ajuste de línea de encabezados comunes y del detalle de inspección. Pendiente revisión visual completa. |
| 14 | PENDIENTE_ACCION | Inspecciones muestra **Pendiente de acción** y **Cerrada incompleta**; se centra y ajusta la etiqueta dentro de la celda. También se humanizó el estado del detalle. |
| 15 | Navegación y permisos | Las guardas, menús por permiso y alcance por asignación ya estaban implementados; el backend consulta permisos actuales en cada petición. No hay concesión por llamarse Administrador. Se validó la correspondencia de permisos frontend/backend y se protegieron los nuevos botones de aprobación. Se corrigieron dos configuraciones antiguas de pruebas, sin flexibilizar las guardas. Falta aceptación visual de todas las combinaciones de roles reales. |
| 16 | Sesiones | Corregida renovación concurrente, renovación al recargar con token vencido, retorno al login si ya no hay credencial renovable y tratamiento de fallos de red/servidor. Un error de negocio tras renovar no borra la sesión. Fallos temporales de DB ya no se disfrazan de 401. El perfil rechazado o rol inactivo sí termina la sesión. |
| 17 | Caché y cambios publicados | Angular ya genera archivos con hash y no usa Service Worker. Ahora usuario/permisos se actualizan al volver a la ventana y cada minuto visible, y las respuestas de autenticación llevan no-store. Falta aplicar y verificar las cabeceras de HTML, manuales y archivos estáticos en el hosting publicado; no puede confirmarse sin acceso/configuración de ese despliegue. |
| 18 | Servidor definitivo | Endpoint público comprobado: HTTP 200, primera respuesta 18,76 s y siguiente 0,24 s. Medición puntual, sin atribuir todavía causa o disponibilidad. Evaluación y procedimiento de publicación documentados en `despliegue-definitivo.md`. Falta definir con Juan David servidor, dominio, persistencia, responsable y ventana. No se cambió el destino público ni se realizó publicación. |

## Migración y comprobación de roles

**Aplicada en la base configurada:** `20261220000001-aprobacion-novedades-recepcion.js`.

- Añade `justificacion`, `gestionado_por` y `fecha_gestion`, todos inicialmente anulables, sin reescribir históricos.
- Añade el permiso de aprobación. Lo asigna únicamente a roles que ya consultan Recepción y supervisan inspecciones. No asigna permisos por nombres de personas.
- Se verificó después: `eposada` y `mvalencia` pueden aprobar; `abuitrago` no puede aprobar ni cerrar inspecciones.
- No inventa autor o fecha para decisiones históricas. Tampoco reconstruye observaciones que una versión anterior hubiera sobrescrito.
- El rollback se niega a retirar la auditoría si ya hay decisiones con responsable.
- Estado final de migraciones: todas aplicadas. Auditoría: ningún permiso de ruta falta en DB ni en la correspondencia frontend/backend. Se conservaron cinco permisos antiguos adicionales por compatibilidad.

Para otros entornos, antes de arrancar el backend nuevo:

```powershell
npm run migrate
```

La publicación debe incluir **ambos repositorios**. Un backend antiguo sigue aplicando las reglas de su propia versión, aunque la DB ya tenga la nueva migración.

## Validaciones realizadas

- Frontend: 165 pruebas funcionales aprobadas en 26 archivos. La suite incluye sesión, guardas, alertas, aprobación y protección de los controles revisados. También se ejecutó la suite de 10 pruebas de sesión/guardas por separado.
- Backend: 72 pruebas de recepción, condiciones térmicas, calidad, permisos, consistencia y nueva migración aprobadas; 2 pruebas adicionales de arranque de rutas/asociaciones aprobadas.
- Migración probada primero sobre PostgreSQL aislado (PGlite): conservación de históricos, permisos limitados, clave foránea y protección de rollback.
- Compatibilidad verificada con novedades antiguas cuyo reporte era vacío: la nueva justificación permite finalizar sin sobrescribir ese histórico. Las nuevas verificaciones No cumple generan un reporte del control afectado, aun si el formulario no envía texto.
- Consulta real, solo lectura, del nuevo listado de novedades: exitosa; una novedad pendiente en una recepción al momento de la comprobación.
- `npm run build`: correcto. Se mantienen dos avisos previos: tamaño del SCSS de Control de producción y dependencia CommonJS de SweetAlert2. No se modificaron esas dependencias ni presupuestos.
- Manual 1.5: contenido, PDF completo y siete capítulos regenerados; integridad verificada por el prebuild. Revisadas visualmente las páginas modificadas de Administración, Calidad y Recepción.
- La comprobación visual de la app no se completó porque el navegador integrado no pudo conectarse. Esto no se presenta como validación visual de tablet.

## Pruebas manuales de aceptación

Realizar las pruebas que generan movimientos o cierran documentos en un ambiente de pruebas. Consultar primero un registro antes de repetir un guardado que haya fallado por conexión.

1. **Lugar histórico:** abrir una recepción antigua con lugar, comprobar su texto histórico, editar observaciones y guardar. El lugar debe permanecer; una nueva recepción no debe pedirlo.
2. **Cárnica y adobos:** registrar una recepción de cada tipo. En cárnica verificar lote/vencimiento, unidad del producto, bodega, condición térmica y temperatura. Guardar todas las secciones y finalizar con datos conformes. Si reaparece el problema, guardar mensaje exacto, producto, hora y botón usado.
3. **Alertas:** con Mariana y Edison abrir la app y la alerta Calidad · Recepción. Entrar a la recepción, comprobar que abre Acciones de mejora, aprobar o rechazar con justificación. Deben verse el reporte original, la decisión, el nombre del revisor y la fecha. La novedad debe desaparecer del contador al actualizar.
4. **Permiso de aprobación:** con un rol de consulta/edición sin aprobación, comprobar que no aparece la alerta ni los botones Recibir/No recibir. Una llamada directa al endpoint de decisión debe ser rechazada con 403. No debe permitir cambiar una decisión ya guardada ni borrar su medición/producto revisado.
5. **Ana / Edison:** asignar BPH/EPP a Ana, diligenciar Cumple y No cumple con sus observaciones y guardar. Ana no debe ver Cerrar inspección ni poder cerrarla por API. Edison debe ver los resultados y poder revisar/cerrar cuando no haya bloqueos.
6. **Cierre posterior:** usar una inspección antigua completa pendiente de acciones. Concluir sus acciones, abrirla con el revisor y cerrar. Comparar respuestas, fecha e inicio antes/después. Probar también un registro incompleto y otro con una acción abierta: ambos deben seguir bloqueados para cierre.
7. **Cambio de día:** en pruebas, verificar que una inspección del día aún permite los cambios autorizados después de las 19:00 de Colombia. Tras medianoche local, las respuestas originales deben bloquearse; el cierre del revisor sigue el flujo del punto anterior.
8. **Tablet:** en vertical/horizontal, probar 768 y 1024 px, con menú abierto y cerrado, Recepción, creación/detalle, Inspecciones y diligenciamiento. Confirmar que el scroll horizontal pertenece a la tabla y que Guardar/Cerrar, buscadores, títulos y estados siguen visibles. Recorrer también Inventarios, Producción, Maestros e Informes con tablas largas y textos extensos.
9. **Sesión:** con vigencia corta en pruebas, esperar a que venza el acceso y consultar/recargar: debe renovar. Desconectar la red durante una renovación y volver: debe conservar credenciales. Rechazar el refresh: debe mostrar el login. Un 409/422 de negocio tras renovar no debe cerrar sesión.
10. **Permisos en vivo:** cambiar un permiso con otra sesión autorizada; volver a la ventana y comprobar la actualización del menú/botón. Intentar la URL directa: backend y guarda deben seguir rechazando accesos no autorizados.
11. **Publicación:** con la nueva versión desplegada, revisar cabeceras según el procedimiento de despliegue, navegar y descargar el manual 1.5 sin Ctrl+F5. Confirmar conservación de adjuntos tras reiniciar el servicio.

## Información pendiente

- Error exacto y secuencia originales de recepción cárnica y BPH/EPP. No se recibió respuesta durante esta revisión.
- Definición del servidor/dominio definitivo y acceso de despliegue con Juan David. No se solicitaron ni publicaron contraseñas o claves en el chat.
- Aceptación visual en tablet y por rol después de publicar ambos repositorios.
