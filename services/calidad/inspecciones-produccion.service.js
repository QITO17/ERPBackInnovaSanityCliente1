const { copiarElementosPorCategoria } = require('./checklist-inspeccion.service');
const {
  Desviacion,
  FormatoCalidad,
  Inspeccion,
  OrdenProduccion,
  OrdenProduccionDetalle,
  Producto,
  ResultadoProduccion,
  TipoInspeccion,
  UnidadMedida,
  Usuario,
  VersionFormato,
  SolicitudInspeccionProduccion,
  InspectorInspeccion,
} = require('../../models');
const { obtenerEstadoCalidad } = require('../produccion/estado-calidad.service');
const { ApiError } = require('../../utils/ApiError');
const { fechaActual } = require('./bloqueo-diario.service');

const usuarioPublico = ['id', 'nombre', 'correo'];

const obtenerOrden = async (ordenId, transaction, bloquear = false, soloEnProduccion = false) => {
  const orden = await OrdenProduccion.findByPk(ordenId, {
    transaction,
    ...(bloquear ? { lock: transaction.LOCK.UPDATE } : {}),
  });
  if (!orden) throw new ApiError('Orden de producción no encontrada', 404);
  if (
    (soloEnProduccion && orden.estado !== 'EN_PRODUCCION') ||
    !['LISTA_PRODUCCION', 'EN_PRODUCCION', 'FINALIZADA'].includes(orden.estado)
  ) {
    throw new ApiError('La pestaña Calidad solo está disponible para OT en producción', 409);
  }
  const detalles = await OrdenProduccionDetalle.findAll({
    where: { ordenProduccionId: orden.id },
    include: [
      {
        model: Producto,
        as: 'productoTerminado',
        include: [{ model: UnidadMedida, as: 'unidadMedida' }],
      },
    ],
    transaction,
  });
  orden.setDataValue('detalles', detalles);
  orden.detalles = detalles;
  return orden;
};

const formatosPublicados = async () => {
  const formatos = await FormatoCalidad.findAll({
    where: { estado: true },
    include: [
      {
        model: TipoInspeccion,
        as: 'tipoInspeccion',
        where: { codigo: 'PRODUCCION', estado: true },
        required: true,
      },
      {
        model: VersionFormato,
        as: 'versiones',
        where: { estadoVersion: 'PUBLICADO' },
        required: true,
      },
    ],
    order: [['nombre', 'ASC']],
  });
  return formatos.map((formato) => {
    const data = formato.toJSON();
    data.versionPublicada = data.versiones[0];
    delete data.versiones;
    return data;
  });
};

const listarInspecciones = async (ordenId, alcance = {}) => {
  await obtenerOrden(ordenId);
  const restringir = Boolean(alcance.usuarioId) && !alcance.puedeSupervisar;
  const inspecciones = await Inspeccion.findAll({
    where: { ordenProduccionId: ordenId },
    include: [
      {
        model: VersionFormato,
        as: 'version',
        include: [{ model: FormatoCalidad, as: 'formato' }],
      },
      { model: Producto, as: 'producto', include: [{ model: UnidadMedida, as: 'unidadMedida' }] },
      { model: Usuario, as: 'iniciador', attributes: usuarioPublico },
      { model: Desviacion, as: 'desviaciones', attributes: ['id'], required: false },
      {
        model: InspectorInspeccion,
        as: 'asignacionesInspectores',
        where: {
          fechaRetiro: null,
          ...(restringir ? { usuarioId: alcance.usuarioId } : {}),
        },
        required: restringir,
      },
    ],
    order: [['fechaInicio', 'DESC']],
  });
  return inspecciones.map((registro) => {
    const data = registro.toJSON();
    data.resultado =
      data.estado === 'CERRADA' ? (data.desviaciones?.length ? 'NO_CUMPLE' : 'CUMPLE') : null;
    return data;
  });
};

const obtenerContexto = async (ordenId, alcance = {}) => {
  const [orden, formatos, inspecciones] = await Promise.all([
    obtenerOrden(ordenId),
    formatosPublicados(),
    listarInspecciones(ordenId, alcance),
  ]);
  const resultados = await ResultadoProduccion.findAll({ where: { ordenProduccionId: ordenId } });
  const productos = orden.detalles.map((detalle) => ({
    ...detalle.productoTerminado.toJSON(),
    lotes: resultados
      .filter((r) => r.productoTerminadoId === detalle.productoTerminadoId && r.lotePt)
      .map((r) => ({ lote: r.lotePt, fechaVencimiento: r.fechaVencimientoFinal })),
  }));
  const resumenFormatos = formatos.map((formato) => {
    const ejecuciones = inspecciones.filter(
      (inspeccion) => inspeccion.version?.formato?.id === formato.id,
    );
    const abiertas = ejecuciones.some((inspeccion) => inspeccion.estado !== 'CERRADA');
    return {
      ...formato,
      cantidadInspecciones: ejecuciones.length,
      estadoEjecucion: !ejecuciones.length ? 'PENDIENTE' : abiertas ? 'EN_PROCESO' : 'COMPLETADA',
    };
  });
  const [solicitudes, estadoCalidad] = await Promise.all([
    listarSolicitudes(ordenId),
    obtenerEstadoCalidad(ordenId),
  ]);
  return { orden, productos, formatos: resumenFormatos, inspecciones, solicitudes, estadoCalidad };
};

const prepararInspeccion = async ({ ordenId, formatoId, productoId, lote, transaction }) => {
  const orden = await obtenerOrden(ordenId, transaction, true, true);
  const version = await VersionFormato.findOne({
    where: { formatoCalidadId: formatoId, estadoVersion: 'PUBLICADO' },
    include: [
      {
        model: FormatoCalidad,
        as: 'formato',
        where: { estado: true },
        include: [
          {
            model: TipoInspeccion,
            as: 'tipoInspeccion',
            where: { codigo: 'PRODUCCION', estado: true },
            required: true,
          },
        ],
      },
    ],
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!version) throw new ApiError('El formato no tiene una versión PUBLICADA de Producción', 409);

  let producto = null;
  if (productoId) {
    const idsValidos = new Set(orden.detalles.map((detalle) => detalle.productoTerminadoId));
    if (!idsValidos.has(productoId)) {
      throw new ApiError('El producto seleccionado no pertenece a esta OT', 422);
    }
    producto = orden.detalles.find(
      (detalle) => detalle.productoTerminadoId === productoId,
    )?.productoTerminado;
  }
  const resultado = producto
    ? await ResultadoProduccion.findOne({
        where: { ordenProduccionId: ordenId, productoTerminadoId: producto.id },
        transaction,
      })
    : null;
  if (lote && lote !== resultado?.lotePt)
    throw new ApiError('El lote no pertenece al PT de esta OT', 422);
  return { orden, version, producto, resultado };
};

const iniciar = async (args) => {
  const { orden, version, producto, resultado } = await prepararInspeccion(args);
  const { usuarioId, transaction } = args;
  const asignacion = require('./asignacion-formato.service');
  await asignacion.validarInicio({ usuario: { id: usuarioId }, permisos: args.permisos ?? [] }, version.formatoCalidadId, transaction);
  const inspeccion = await Inspeccion.create(
    {
      versionFormatoId: version.id,
      lugarInspeccionId: null,
      ordenProduccionId: orden.id,
      productoId: producto?.id ?? null,
      lote: resultado?.lotePt || null,
      fechaVencimiento: resultado?.fechaVencimientoFinal || null,
      fechaInspeccion: await fechaActual(transaction),
      estado: 'EN_PROCESO',
      iniciadaPor: usuarioId,
      fechaInicio: new Date(),
    },
    { transaction },
  );
  await copiarElementosPorCategoria(inspeccion, transaction);
  await asignacion.asignarInspeccion(inspeccion.id, version.formatoCalidadId, usuarioId, transaction);
  return inspeccion;
};

const incluirSolicitud = [
  { model: OrdenProduccion, as: 'orden', attributes: ['id', 'numero', 'tipoOrden', 'estado'] },
  { model: FormatoCalidad, as: 'formato', attributes: ['id', 'codigo', 'nombre'] },
  { model: Producto, as: 'producto', attributes: ['id', 'codigo', 'nombre'] },
  { model: Usuario, as: 'solicitante', attributes: usuarioPublico },
  {
    model: Inspeccion,
    as: 'inspeccion',
    attributes: ['id', 'estado', 'fechaInicio', 'fechaCierre'],
  },
];
const listarSolicitudes = async (ordenId, req) => {
  const asignacion = require('./asignacion-formato.service');
  const solicitudes = await SolicitudInspeccionProduccion.findAll({
    where: ordenId ? { ordenProduccionId: ordenId } : { inspeccionId: null },
    include: req ? incluirSolicitud.map(i => i.as === 'formato' ? { ...i, include: [asignacion.includeInspectores] } : i) : incluirSolicitud,
    order: [['fechaSolicitud', 'ASC']],
  });
  return req ? solicitudes.filter(s => asignacion.puedeUsar(req, s.formato?.inspectoresAsignados ?? [])) : solicitudes;
};

const solicitar = async (args) => {
  const { orden, producto } = await prepararInspeccion(args);
  const solicitudes = await SolicitudInspeccionProduccion.findAll({
    where: {
      ordenProduccionId: orden.id,
      formatoCalidadId: args.formatoId,
      productoId: producto?.id || null,
    },
    include: [{ model: Inspeccion, as: 'inspeccion' }],
    transaction: args.transaction,
  });
  const pendiente = solicitudes.find((s) => !s.inspeccionId || s.inspeccion?.estado !== 'CERRADA');
  if (pendiente) return pendiente;
  return SolicitudInspeccionProduccion.create(
    {
      ordenProduccionId: orden.id,
      formatoCalidadId: args.formatoId,
      productoId: producto?.id || null,
      solicitadaPor: args.usuarioId,
      fechaSolicitud: new Date(),
    },
    { transaction: args.transaction },
  );
};

const atenderSolicitud = async (id, usuarioId, transaction, permisos = []) => {
  const previa = await SolicitudInspeccionProduccion.findByPk(id, { transaction });
  if (!previa) throw new ApiError('Solicitud de inspección no encontrada', 404);
  // Mismo orden de bloqueos que solicitar/cerrar: primero la orden, luego la solicitud.
  await obtenerOrden(previa.ordenProduccionId, transaction, true, true);
  const solicitud = await SolicitudInspeccionProduccion.findByPk(id, {
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (solicitud.inspeccionId) {
    const acceso = require('./acceso-inspeccion.service');
    if (!(await acceso.tieneAcceso({ permisos, usuario: { id: usuarioId } }, solicitud.inspeccionId, transaction)))
      throw new ApiError('Inspección no encontrada', 404);
    return Inspeccion.findByPk(solicitud.inspeccionId, { transaction });
  }
  const inspeccion = await iniciar({
    ordenId: solicitud.ordenProduccionId,
    formatoId: solicitud.formatoCalidadId,
    permisos,
    productoId: solicitud.productoId,
    usuarioId,
    transaction,
  });
  await solicitud.update({ inspeccionId: inspeccion.id }, { transaction });
  return inspeccion;
};

module.exports = {
  formatosPublicados,
  listarInspecciones,
  obtenerContexto,
  iniciar,
  solicitar,
  listarSolicitudes,
  atenderSolicitud,
};
