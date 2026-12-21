const { sequelize } = require('../../models');
const { created, ok } = require('../../utils/response');
const {
  formatosPublicados,
  iniciar,
  listarInspecciones,
  obtenerContexto,
  solicitar,
  listarSolicitudes,
  atenderSolicitud,
} = require('../../services/calidad/inspecciones-produccion.service');

exports.formatos = async (_req, res, next) => {
  try {
    return ok(res, await formatosPublicados());
  } catch (error) {
    return next(error);
  }
};

exports.contexto = async (req, res, next) => {
  try {
    return ok(res, await obtenerContexto(req.params.ordenId, {
      usuarioId: req.usuario.id,
      puedeSupervisar: req.permisos.includes('inspecciones.supervisar'),
    }));
  } catch (error) {
    return next(error);
  }
};

exports.inspecciones = async (req, res, next) => {
  try {
    return ok(res, await listarInspecciones(req.params.ordenId, {
      usuarioId: req.usuario.id,
      puedeSupervisar: req.permisos.includes('inspecciones.supervisar'),
    }));
  } catch (error) {
    return next(error);
  }
};

exports.iniciar = async (req, res, next) => {
  try {
    const inspeccion = await sequelize.transaction((transaction) =>
      iniciar({
        permisos: req.permisos,
        ordenId: req.params.ordenId,
        formatoId: req.body.formatoId,
        productoId: req.body.productoId || null,
        lote: req.body.lote || null,
        usuarioId: req.usuario.id,
        transaction,
      }),
    );
    return created(res, inspeccion, 'Inspección de producción iniciada');
  } catch (error) {
    return next(error);
  }
};

exports.solicitar = async (req, res, next) => {
  try {
    const solicitud = await sequelize.transaction((transaction) =>
      solicitar({
        ordenId: req.params.ordenId,
        formatoId: req.body.formatoId,
        productoId: req.body.productoId || null,
        usuarioId: req.usuario.id,
        transaction,
      }),
    );
    return ok(res, solicitud, 'La inspección ya fue solicitada al área de Calidad');
  } catch (error) {
    return next(error);
  }
};
exports.solicitudes = async (req, res, next) => {
  try {
    return ok(res, await listarSolicitudes(undefined, req));
  } catch (error) {
    return next(error);
  }
};
exports.atender = async (req, res, next) => {
  try {
    const inspeccion = await sequelize.transaction((transaction) =>
      atenderSolicitud(req.params.solicitudId, req.usuario.id, transaction, req.permisos),
    );
    return ok(res, inspeccion, 'Inspección iniciada por Calidad');
  } catch (error) {
    return next(error);
  }
};
