'use strict';
const { sequelize, FormatoCalidad } = require('../../models');
const asignacion = require('../../services/calidad/asignacion-formato.service');
const { ok, fail } = require('../../utils/response');
exports.listar = async (req, res, next) => {
  try {
    if (!(await FormatoCalidad.findByPk(req.params.formatoId)))
      return fail(res, 'Formato no encontrado', 404);
    return ok(res, await asignacion.listar(req.params.formatoId));
  } catch (error) {
    return next(error);
  }
};
exports.reemplazar = async (req, res, next) => {
  try {
    await sequelize.transaction((transaction) =>
      asignacion.reemplazar(req, req.params.formatoId, req.body.usuarioIds, transaction),
    );
    return ok(
      res,
      await asignacion.listar(req.params.formatoId),
      'Usuarios del formato actualizados',
    );
  } catch (error) {
    return next(error);
  }
};
