# Publicación definitiva y caché

Procedimiento preparado el 20 de diciembre de 2026. **No es evidencia de una publicación realizada.** La URL de producción que actualmente compila el frontend apunta a `https://back-bombones-elprincipe.onrender.com/api`; no fue cambiada.

## Evaluación del alojamiento gratuito

Según [Render — Free instances](https://render.com/docs/free), un servicio web gratuito puede suspenderse tras 15 minutos sin tráfico entrante y necesitar aproximadamente un minuto para reactivarse. Eso puede explicar una primera consulta lenta, pero no demuestra por sí solo la causa de cada desconexión: hacen falta métricas y logs del servicio.

El disco de esos servicios es efímero y no admite un disco persistente: los archivos locales pueden perderse al reiniciar, redesplegar o suspenderse. Este sistema guarda evidencias de Calidad, adjuntos de Recepción y documentos de proveedores en archivos. Deben respaldarse y trasladarse junto con la DB. Una instancia siempre activa y almacenamiento persistente resuelven condiciones distintas y deben planearse ambas. [Render — Free instances](https://render.com/docs/free), [Render — FAQ](https://render.com/docs/faq).

Medición puntual del endpoint público `/` el 20 de diciembre de 2026, aproximadamente a las 18:42 de Colombia: dos respuestas HTTP 200 consecutivas, en **18,76 s** y **0,24 s**. La diferencia confirma que en esa comprobación hubo una primera respuesta lenta; es compatible con activación inicial o carga, pero no identifica la causa ni mide disponibilidad sostenida. No se hicieron escrituras mediante esas peticiones. El registro local de la medición queda en `storage/medicion-salud-2026-12-20.json`.

También se debe revisar la capacidad del plan elegido con la concurrencia real, límites de conexiones PostgreSQL, timeouts, errores 5xx y solicitudes 429. Actualmente el limitador general está configurado en 300 solicitudes por 15 minutos y origen; la configuración del proxy y la IP real debe validarse antes de ajustar cuotas. No se cambiaron límites sin medir ni se atribuyó un porcentaje de disponibilidad al servidor.

## Definiciones por completar con Juan David

| Decisión | Información necesaria |
| --- | --- |
| Servidor | Plataforma/plan o servidor administrado y responsable de operación. |
| Direcciones | Dominio del frontend, dominio del API y HTTPS. |
| Base de datos | Mantener la actual o trasladarla, ventana, respaldo y prueba de restauración. |
| Archivos | Disco persistente o almacenamiento de objetos, respaldo y restauración de adjuntos existentes. |
| Publicación | Repositorios, rama/versión aprobada, responsable, ventana y reversión de aplicación. |
| Seguimiento | Logs, monitoreo de disponibilidad/errores, alertas y persona responsable. |

Estas definiciones pueden compartirse sin contraseñas. Las variables privadas se configuran en el gestor seguro del servidor.

## Preparación de la publicación

1. Revisar y registrar la versión de ambos repositorios. Respaldar DB y archivos; comprobar que puedan restaurarse.
2. Mantener estables los secretos JWT/refresh y la conexión DB al reiniciar. Usar variables seguras del servidor; no incluirlas en el frontend ni en Git.
3. Instalar dependencias con `npm ci` en cada repositorio. En el backend, ejecutar `npm run migrate` como paso previo al arranque de la nueva versión.
4. Comprobar estado de migraciones. La migración `20261220000001-aprobacion-novedades-recepcion.js` ya se aplicó en la DB configurada durante esta revisión; otras DB necesitan sus propias migraciones. No usar `sync({ force: true })`, borrar tablas o reiniciar consecutivos.
5. Configurar persistencia para `CALIDAD_EVIDENCIAS_DIR`, `CALIDAD_PROGRAMAS_DIR` y `PROVEEDORES_DOCUMENTOS_DIR`. Copiar archivos existentes conservando los nombres y permisos necesarios para leer/escribir. El código actual usa archivos locales: un disco persistente admite estas rutas; optar por almacenamiento de objetos requiere una integración adicional. No basta con copiar las filas de documentos en PostgreSQL.
6. Arrancar backend con `npm start`. La plataforma debe proporcionar `PORT`. El endpoint de salud actual es `/`; su respuesta no sustituye la verificación de DB y archivos. Validar proxy, HTTPS, CORS para el dominio aprobado y límites de solicitudes con las IP reales.
7. Confirmar la URL de API aprobada en `Front_Bombones_ElPrincipe/src/environments/environment.ts`. Desarrollo local usa su reemplazo `environment.development.ts`; no cambiar uno suponiendo que cambia al otro.
8. En frontend ejecutar `npm run build`, que verifica los manuales antes de compilar. Publicar el contenido de `dist/productos_de_pollo_el_principe/browser` con fallback de rutas Angular a `index.html`.
9. Publicar ambos repositorios de forma coordinada, configurar caché como se describe abajo y ejecutar las pruebas de aceptación de la revisión. Evitar recargas forzadas automáticas que puedan descartar formularios en edición.

## Cabeceras de caché que debe aplicar el hosting

| Recurso | Cabecera propuesta | Motivo |
| --- | --- | --- |
| HTML principal y respuesta HTML al abrir una ruta Angular | `Cache-Control: no-cache, max-age=0, must-revalidate` | Obtener/revalidar la entrada de la versión publicada. |
| JS/CSS cuyos nombres incluyen hash de Angular | `Cache-Control: public, max-age=31536000, immutable` | Los nombres cambian con el contenido; se pueden cachear sin confundir versiones. |
| `/manuales/contenido.json`, `/manuales/manifiesto.json` y PDF bajo `/manuales/` | `Cache-Control: no-cache, max-age=0, must-revalidate` | Sus nombres se conservan entre versiones. |
| `/api/auth/*` | `Cache-Control: no-store` | Ya implementado en el backend; no cachear tokens, perfil o permisos. |

No aplicar `immutable` a todo el sitio: dejaría viejos el HTML y los manuales. No incluir en la regla de larga duración archivos sin hash. En Render Static Sites las cabeceras se configuran en el servicio: [Render — HTTP response headers](https://render.com/docs/static-site-headers). En otro servidor deben aplicarse reglas equivalentes a sus respuestas reales, incluidas las rutas que terminan en el fallback Angular.

Verificar con herramientas de red del navegador o con una petición HTTP de cabeceras a: raíz del frontend, una ruta Angular abierta directamente, un JS/CSS con hash, el JSON del manual y un PDF. Desplegar una nueva versión y repetir sin Ctrl+F5. Confirmar manual 1.5 y versión visible del cambio. La configuración efectiva del hosting publicado queda pendiente.

## Reversión y aceptación

Si la aplicación publicada falla, se puede volver a una versión de aplicación previamente identificada mientras se conserva la migración aditiva. No ejecutar rollback de DB si ya hay decisiones auditadas: la migración lo protege y esos datos deben conservarse. No mezclar durante la operación las reglas de aprobación de un backend viejo con las de la versión nueva.

Aceptar la publicación solo después de verificar acceso por rol, recepción cárnica y adobos, alerta/aprobación de novedades, BPH/EPP y cierre posterior, OP/OS existentes, inventarios, descarga de informes y persistencia de adjuntos tras reinicio. Los errores originales sin detalle requieren todavía su reproducción con el usuario.
