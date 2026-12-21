const { Router } = require('express');

const auth = require('../../middleware/auth');
const permiso = require('../../middleware/permiso');
const validar = require('../../middleware/validar');
const formula = require('../../controllers/produccion/formula.controller');
const orden = require('../../controllers/produccion/orden-produccion.controller');
const control = require('../../controllers/produccion/control-produccion.controller');
const calidadProduccion = require('../../controllers/calidad/inspeccion-produccion.controller');
const validacionCalidad = require('../../validators/calidad/produccion.validator');
const dashboard = require('../../controllers/produccion/dashboard-produccion.controller');
const { resumenValidator } = require('../../validators/produccion/dashboard-produccion.validator');
const {
  productoTerminadoIdValidator,
  guardarFormulaValidator,
} = require('../../validators/produccion/formula.validator');
const {
  cancelarOrdenValidator,
  cambiarLoteValidator,
  guardarOrdenValidator,
  idOrdenValidator,
  listarOrdenesValidator,
  loteSimulacionValidator,
} = require('../../validators/produccion/orden-produccion.validator');
const {
  iniciarProduccionValidator,
  registrarParcialValidator,
  cerrarProduccionValidator,
  guardarMermaValidator,
  guardarResultadosValidator,
  idOrdenControlValidator,
  listarControlValidator,
  mermaIdValidator,
} = require('../../validators/produccion/control-produccion.validator');

const router = Router();

router.use(auth);
// Cada módulo exige su propia consulta, además del permiso de cada operación.
router.use('/formulas', permiso('produccion.formulas.ver'));
router.use('/ordenes', permiso('produccion.ver'));
router.use('/control', permiso('produccion.control.ver'));
// La solicitud pertenece al flujo PCC: no requiere permisos de ejecución de Calidad.
router.get(
  '/control/ordenes/:ordenId/calidad',
  permiso('produccion.control.ver'),
  validacionCalidad.ordenValidator,
  validar,
  calidadProduccion.contexto,
);
router.post(
  '/control/ordenes/:ordenId/calidad/solicitudes',
  permiso('produccion.control.ver'),
  validacionCalidad.iniciarValidator,
  validar,
  calidadProduccion.solicitar,
);
router.use(require('./solicitudes-mp.routes'));

/**
 * @swagger
 * /api/produccion/dashboard/resumen:
 *   get:
 *     tags: [Producción - Control]
 *     summary: Órdenes registradas y terminadas del mes, y producción activa actual
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: anio
 *         required: true
 *         schema: { type: integer, minimum: 1900, maximum: 2200 }
 *       - in: query
 *         name: mes
 *         required: true
 *         schema: { type: integer, minimum: 1, maximum: 12 }
 *     responses:
 *       200:
 *         description: Totales OP y OS de producción
 */
router.get(
  '/dashboard/resumen',
  permiso('produccion.ver', 'produccion.control.ver'),
  resumenValidator,
  validar,
  dashboard.resumen,
);

/**
 * @swagger
 * tags:
 *   name: Producción - Fórmulas
 *   description: Parametrización de recetas para productos terminados
 */

/**
 * @swagger
 * /api/produccion/formulas/catalogos:
 *   get:
 *     tags: [Producción - Fórmulas]
 *     summary: Obtener PT y componentes disponibles agrupados por categoría
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Catálogos para construir fórmulas
 */
router.get('/formulas/catalogos', permiso('produccion.formulas.ver'), formula.catalogos);

/**
 * @swagger
 * /api/produccion/formulas/producto/{productoTerminadoId}:
 *   get:
 *     tags: [Producción - Fórmulas]
 *     summary: Obtener la fórmula activa de un PT
 *     security:
 *       - bearerAuth: []
 *   put:
 *     tags: [Producción - Fórmulas]
 *     summary: Crear o reemplazar la fórmula activa de un PT
 *     security:
 *       - bearerAuth: []
 */
router.get(
  '/formulas/producto/:productoTerminadoId',
  permiso('produccion.formulas.ver'),
  productoTerminadoIdValidator,
  validar,
  formula.obtener,
);

router.put(
  '/formulas/producto/:productoTerminadoId',
  permiso('produccion.formulas.ver'),
  permiso('produccion.formulas.editar'),
  guardarFormulaValidator,
  validar,
  formula.guardar,
);

/**
 * @swagger
 * /api/produccion/ordenes/catalogos:
 *   get:
 *     tags: [Producción - Órdenes]
 *     summary: Listar productos terminados disponibles para una orden
 *     security:
 *       - bearerAuth: []
 */
router.get('/ordenes/catalogos', permiso('produccion.ver'), orden.catalogos);

/**
 * @swagger
 * /api/produccion/ordenes:
 *   get:
 *     tags: [Producción - Órdenes]
 *     summary: Listar órdenes de producción
 *     security:
 *       - bearerAuth: []
 *   post:
 *     tags: [Producción - Órdenes]
 *     summary: Crear una orden en borrador
 *     security:
 *       - bearerAuth: []
 */
router.get('/ordenes', permiso('produccion.ver'), listarOrdenesValidator, validar, orden.listar);
router.post('/ordenes', permiso('produccion.crear'), guardarOrdenValidator, validar, orden.crear);

/**
 * @swagger
 * /api/produccion/ordenes/{id}:
 *   get:
 *     tags: [Producción - Órdenes]
 *     summary: Consultar una orden con su simulación
 *     security:
 *       - bearerAuth: []
 *   put:
 *     tags: [Producción - Órdenes]
 *     summary: Actualizar una orden en borrador
 *     security:
 *       - bearerAuth: []
 *   delete:
 *     tags: [Producción - Órdenes]
 *     summary: Eliminar una orden en borrador
 *     security:
 *       - bearerAuth: []
 */
router.get('/ordenes/:id', permiso('produccion.ver'), idOrdenValidator, validar, orden.obtener);
router.put(
  '/ordenes/:id',
  permiso('produccion.editar'),
  [...idOrdenValidator, ...guardarOrdenValidator],
  validar,
  orden.actualizar,
);
router.delete(
  '/ordenes/:id',
  permiso('produccion.editar'),
  idOrdenValidator,
  validar,
  orden.eliminar,
);

/**
 * @swagger
 * /api/produccion/ordenes/{id}/cancelar:
 *   patch:
 *     tags: [Producción - Órdenes]
 *     summary: Cancelar una OT que todavía no ha generado salida de materias primas
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [motivoCancelacion]
 *             properties:
 *               motivoCancelacion:
 *                 type: string
 *     responses:
 *       200:
 *         description: Orden cancelada correctamente
 *       409:
 *         description: La orden ya no admite cancelación o tiene salida de MP
 */
router.patch(
  '/ordenes/:id/cancelar',
  permiso('produccion.orden.cancelar'),
  cancelarOrdenValidator,
  validar,
  orden.cancelar,
);

/**
 * @swagger
 * /api/produccion/ordenes/{id}/simular:
 *   post:
 *     tags: [Producción - Órdenes]
 *     summary: Explotar fórmulas, consultar stock y guardar sugerencias FEFO
 *     security:
 *       - bearerAuth: []
 */
router.post(
  '/ordenes/:id/simular',
  permiso('produccion.editar'),
  idOrdenValidator,
  validar,
  orden.simular,
);
/**
 * @swagger
 * /api/produccion/ordenes/{id}/confirmar-salida-mp:
 *   post:
 *     tags: [Producción - Órdenes]
 *     summary: Confirmar los lotes simulados y generar el movimiento SA
 *     security:
 *       - bearerAuth: []
 */
router.post(
  '/ordenes/:id/confirmar-salida-mp',
  permiso('produccion.confirmar_salida_mp'),
  idOrdenValidator,
  validar,
  orden.confirmarSalida,
);
router.get(
  '/ordenes/:id/simulacion',
  permiso('produccion.ver'),
  idOrdenValidator,
  validar,
  orden.obtenerSimulacion,
);
router.get(
  '/ordenes/:id/simulacion/lotes/:loteSimulacionId/disponibles',
  permiso('produccion.ver'),
  loteSimulacionValidator,
  validar,
  orden.lotesDisponibles,
);
router.patch(
  '/ordenes/:id/simulacion/lotes/:loteSimulacionId',
  permiso('produccion.editar'),
  cambiarLoteValidator,
  validar,
  orden.cambiarLote,
);

/**
 * @swagger
 * tags:
 *   name: Producción - Control
 *   description: Producción real y mermas de órdenes en producción
 */

/**
 * @swagger
 * /api/produccion/control/ordenes:
 *   get:
 *     tags: [Producción - Control]
 *     summary: Listar órdenes en producción o finalizadas según el filtro de estado
 *     security:
 *       - bearerAuth: []
 */
router.get(
  '/control/ordenes',
  permiso('produccion.control.ver'),
  listarControlValidator,
  validar,
  control.listarOrdenes,
);

/**
 * @swagger
 * /api/produccion/control/ordenes/{id}:
 *   get:
 *     tags: [Producción - Control]
 *     summary: Consultar el detalle operativo, resultados y mermas de una OT
 *     security:
 *       - bearerAuth: []
 */
router.get(
  '/control/ordenes/:id',
  permiso('produccion.control.ver'),
  idOrdenControlValidator,
  validar,
  control.obtenerDetalle,
);

/**
 * @swagger
 * /api/produccion/control/ordenes/{id}/cierre/preparar:
 *   post:
 *     tags: [Producción - Control]
 *     summary: Preparar la revisión final, lotes y vencimientos de la OT
 *     security:
 *       - bearerAuth: []
 */
router.post(
  '/control/ordenes/:id/cierre/preparar',
  permiso('produccion.cerrar'),
  idOrdenControlValidator,
  validar,
  control.prepararCierre,
);

/**
 * @swagger
 * /api/produccion/control/ordenes/{id}/cerrar:
 *   post:
 *     tags: [Producción - Control]
 *     summary: Generar la entrada real de PT y finalizar la OT
 *     security:
 *       - bearerAuth: []
 */
router.post(
  '/control/ordenes/:id/cerrar',
  permiso('produccion.cerrar'),
  cerrarProduccionValidator,
  validar,
  control.cerrarProduccion,
);

/**
 * @swagger
 * /api/produccion/control/ordenes/{id}/resultados:
 *   put:
 *     tags: [Producción - Control]
 *     summary: Guardar o actualizar la producción real de los PT
 *     security:
 *       - bearerAuth: []
 */
router.put(
  '/control/ordenes/:id/resultados',
  permiso('produccion.control.editar'),
  guardarResultadosValidator,
  validar,
  control.guardarResultados,
);

/**
 * @swagger
 * /api/produccion/control/ordenes/{id}/mermas:
 *   get:
 *     tags: [Producción - Control]
 *     summary: Listar las mermas registradas para la OT
 *     security:
 *       - bearerAuth: []
 *   post:
 *     tags: [Producción - Control]
 *     summary: Registrar una merma de MP o PT
 *     security:
 *       - bearerAuth: []
 */
router.get(
  '/control/ordenes/:id/mermas',
  permiso('produccion.control.ver'),
  idOrdenControlValidator,
  validar,
  control.listarMermas,
);
router.post(
  '/control/ordenes/:id/mermas',
  permiso('produccion.mermas.registrar'),
  guardarMermaValidator,
  validar,
  control.crearMerma,
);

/**
 * @swagger
 * /api/produccion/control/ordenes/{id}/mermas/{mermaId}:
 *   put:
 *     tags: [Producción - Control]
 *     summary: Editar una merma mientras la OT esté EN_PRODUCCION
 *     security:
 *       - bearerAuth: []
 *   delete:
 *     tags: [Producción - Control]
 *     summary: Eliminar una merma mientras la OT esté EN_PRODUCCION
 *     security:
 *       - bearerAuth: []
 */
router.put(
  '/control/ordenes/:id/mermas/:mermaId',
  permiso('produccion.mermas.registrar'),
  [...mermaIdValidator, ...guardarMermaValidator.slice(1)],
  validar,
  control.actualizarMerma,
);
router.delete(
  '/control/ordenes/:id/mermas/:mermaId',
  permiso('produccion.mermas.registrar'),
  mermaIdValidator,
  validar,
  control.eliminarMerma,
);

router.post(
  '/control/ordenes/:id/iniciar',
  permiso('produccion.control.editar'),
  iniciarProduccionValidator,
  validar,
  control.iniciarProduccion,
);
router.post(
  '/control/ordenes/:id/parciales',
  permiso('produccion.control.editar'),
  registrarParcialValidator,
  validar,
  control.registrarParcial,
);
module.exports = router;
