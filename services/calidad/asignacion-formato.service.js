'use strict';
const { Op } = require('sequelize');
const { FormatoCalidad, InspectorFormato, InspectorInspeccion, Usuario } = require('../../models');
const { ApiError } = require('../../utils/ApiError');
const { puedeSupervisar } = require('./acceso-inspeccion.service');

const includeInspectores = {
  model: InspectorFormato,
  as: 'inspectoresAsignados',
  where: { fechaRetiro: null },
  required: false,
  include: [{ model: Usuario, as: 'inspector', attributes: ['id', 'nombre', 'correo', 'estado'] }],
};
const listar = (formatoCalidadId, transaction) =>
  InspectorFormato.findAll({
    where: { formatoCalidadId, fechaRetiro: null },
    include: includeInspectores.include,
    order: [['fechaAsignacion', 'ASC']],
    transaction,
  });
const puedeUsar = (req, asignaciones) =>
  puedeSupervisar(req) ||
  !asignaciones.length ||
  asignaciones.some((a) => a.usuarioId === req.usuario.id && a.inspector?.estado !== false);

const reemplazar = async (req, formatoCalidadId, ids, transaction) => {
  if (!req.permisos?.includes('inspecciones.asignar'))
    throw new ApiError('No tienes permiso para asignar usuarios a formatos', 403);
  if (!Array.isArray(ids) || new Set(ids).size !== ids.length)
    throw new ApiError('Selecciona usuarios sin duplicados', 422);
  const formato = await FormatoCalidad.findByPk(formatoCalidadId, {
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!formato) throw new ApiError('Formato no encontrado', 404);
  const usuarios = ids.length
    ? await Usuario.findAll({
        where: { id: { [Op.in]: ids }, estado: true },
        attributes: ['id'],
        transaction,
      })
    : [];
  if (usuarios.length !== ids.length)
    throw new ApiError('Uno o más usuarios no existen o están inactivos', 422);
  const actuales = await listar(formatoCalidadId, transaction);
  const deseados = new Set(ids),
    existentes = new Set(actuales.map((a) => a.usuarioId)),
    ahora = new Date();
  for (const asignacion of actuales)
    if (!deseados.has(asignacion.usuarioId)) {
      await asignacion.update({ fechaRetiro: ahora, retiradoPor: req.usuario.id }, { transaction });
    }
  for (const usuarioId of ids)
    if (!existentes.has(usuarioId)) {
      await InspectorFormato.create(
        { formatoCalidadId, usuarioId, asignadoPor: req.usuario.id, fechaAsignacion: ahora },
        { transaction },
      );
    }
};

const validarInicio = async (req, formatoCalidadId, transaction) => {
  await FormatoCalidad.findByPk(formatoCalidadId, { transaction, lock: transaction.LOCK.UPDATE });
  const asignaciones = await listar(formatoCalidadId, transaction);
  if (!puedeUsar(req, asignaciones)) throw new ApiError('No estás asignado a este formato', 403);
  return asignaciones;
};
const asignarInspeccion = async (inspeccionId, formatoCalidadId, usuarioId, transaction) => {
  const asignaciones = await listar(formatoCalidadId, transaction);
  const ids = asignaciones.length
    ? asignaciones.filter((a) => a.inspector?.estado !== false).map((a) => a.usuarioId)
    : [usuarioId];
  if (!ids.length)
    throw new ApiError(
      'El formato no tiene usuarios asignados activos; solicita su actualización',
      409,
    );
  await InspectorInspeccion.bulkCreate(
    [...new Set(ids)].map((id) => ({
      inspeccionId,
      usuarioId: id,
      asignadoPor: usuarioId,
      fechaAsignacion: new Date(),
    })),
    { transaction },
  );
};
module.exports = {
  includeInspectores,
  listar,
  reemplazar,
  puedeUsar,
  validarInicio,
  asignarInspeccion,
};
