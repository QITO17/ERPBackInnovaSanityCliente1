'use strict';

const { Op } = require('sequelize');
const { sequelize, Inspeccion, InspectorInspeccion, Usuario } = require('../../models');
const { ok, fail } = require('../../utils/response');

const includeInspector = [{
  model: Usuario,
  as: 'inspector',
  attributes: ['id', 'nombre', 'correo', 'estado'],
}];

exports.usuariosDisponibles = async (_req, res, next) => {
  try {
    const usuarios = await Usuario.findAll({
      where: { estado: true },
      attributes: ['id', 'nombre', 'correo'],
      order: [['nombre', 'ASC']],
    });
    return ok(res, usuarios);
  } catch (error) {
    return next(error);
  }
};

exports.listar = async (req, res, next) => {
  try {
    const asignaciones = await InspectorInspeccion.findAll({
      where: { inspeccionId: req.params.id, fechaRetiro: null },
      include: includeInspector,
      order: [['fechaAsignacion', 'ASC']],
    });
    return ok(res, asignaciones);
  } catch (error) {
    return next(error);
  }
};

exports.reemplazar = async (req, res, next) => {
  const transaction = await sequelize.transaction();
  try {
    const inspeccion = await Inspeccion.findByPk(req.params.id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!inspeccion) {
      await transaction.rollback();
      return fail(res, 'Inspección no encontrada', 404);
    }
    const ids = req.body.usuarioIds;
    if (new Set(ids).size !== ids.length) {
      await transaction.rollback();
      return fail(res, 'No se permiten inspectores duplicados', 422);
    }
    const usuarios = ids.length ? await Usuario.findAll({
      where: { id: { [Op.in]: ids }, estado: true },
      attributes: ['id'],
      transaction,
    }) : [];
    if (usuarios.length !== ids.length) {
      await transaction.rollback();
      return fail(res, 'Uno o más inspectores no existen o están inactivos', 422);
    }
    const actuales = await InspectorInspeccion.findAll({
      where: { inspeccionId: inspeccion.id, fechaRetiro: null },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    const deseados = new Set(ids);
    const actualesIds = new Set(actuales.map((a) => a.usuarioId));
    const ahora = new Date();
    for (const asignacion of actuales) {
      if (!deseados.has(asignacion.usuarioId)) {
        await asignacion.update({ retiradoPor: req.usuario.id, fechaRetiro: ahora }, { transaction });
      }
    }
    for (const usuarioId of ids) {
      if (!actualesIds.has(usuarioId)) {
        await InspectorInspeccion.create({
          inspeccionId: inspeccion.id,
          usuarioId,
          asignadoPor: req.usuario.id,
          fechaAsignacion: ahora,
        }, { transaction });
      }
    }
    await transaction.commit();
    const resultado = await InspectorInspeccion.findAll({
      where: { inspeccionId: inspeccion.id, fechaRetiro: null },
      include: includeInspector,
      order: [['fechaAsignacion', 'ASC']],
    });
    return ok(res, resultado, 'Inspectores actualizados');
  } catch (error) {
    await transaction.rollback();
    return next(error);
  }
};
