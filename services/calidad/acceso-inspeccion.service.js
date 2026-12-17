'use strict';

const { InspectorInspeccion, Usuario } = require('../../models');
const { fail } = require('../../utils/response');

// Quien puede reasignar inspectores necesita alcance global sobre la inspección
// para consultar su asignación actual. La capacidad de editar/cerrar no lo concede.
const puedeSupervisar = (req) =>
  req.permisos?.includes('inspecciones.supervisar') ||
  req.permisos?.includes('inspecciones.asignar');

const includeAsignaciones = (req, omitirFiltro = false) => [
  {
    model: InspectorInspeccion,
    as: 'asignacionesInspectores',
    where: { fechaRetiro: null },
    required: false,
    include: [{ model: Usuario, as: 'inspector', attributes: ['id', 'nombre', 'correo'] }],
  },
  ...(!puedeSupervisar(req) && !omitirFiltro ? [{
    model: InspectorInspeccion,
    as: 'alcanceInspector',
    where: { fechaRetiro: null, usuarioId: req.usuario.id },
    required: true,
    attributes: [],
  }] : []),
];

const tieneAcceso = async (req, inspeccionId, transaction) => {
  if (puedeSupervisar(req)) return true;
  return Boolean(await InspectorInspeccion.findOne({
    where: { inspeccionId, usuarioId: req.usuario.id, fechaRetiro: null },
    attributes: ['id'],
    transaction,
  }));
};

const exigirAcceso = async (req, res, next) => {
  try {
    if (!(await tieneAcceso(req, req.params.id))) {
      return fail(res, 'Inspección no encontrada', 404);
    }
    return next();
  } catch (error) {
    return next(error);
  }
};

const asignarCreador = (inspeccionId, usuarioId, transaction) =>
  InspectorInspeccion.create(
    {
      inspeccionId,
      usuarioId,
      asignadoPor: usuarioId,
      fechaAsignacion: new Date(),
    },
    { transaction },
  );

module.exports = { puedeSupervisar, includeAsignaciones, tieneAcceso, exigirAcceso, asignarCreador };
