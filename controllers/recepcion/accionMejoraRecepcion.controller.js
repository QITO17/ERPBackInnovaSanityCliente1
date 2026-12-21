const {
  sequelize,
  Recepcion,
  AccionMejoraRecepcion,
  DetalleRecepcion,
  Producto,
  Usuario,
} = require('../../models');
const { ok, fail } = require('../../utils/response');
const { ApiError } = require('../../utils/ApiError');

exports.listar = async (req, res, next) => {
  try {
    const recepcion = await Recepcion.findByPk(req.params.recepcionId);
    if (!recepcion) return fail(res, 'Recepción no encontrada', 404);
    const acciones = await AccionMejoraRecepcion.findAll({
      where: { recepcionId: recepcion.id },
      include: [
        { model: Usuario, as: 'gestor', attributes: ['id', 'nombre', 'usuario'] },
        {
          model: DetalleRecepcion,
          as: 'detalleRecepcion',
          include: [{ model: Producto, as: 'producto' }],
        },
      ],
      order: [['createdAt', 'ASC']],
    });
    return ok(res, acciones);
  } catch (error) {
    return next(error);
  }
};

exports.actualizar = async (req, res, next) => {
  try {
    const resultado = await sequelize.transaction(async (transaction) => {
      // Mismo orden de bloqueo que la finalización: recepción antes de novedad.
      const recepcion = await Recepcion.findByPk(req.params.recepcionId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!recepcion) throw new ApiError('Recepción no encontrada', 404);
      if (recepcion.estado !== 'EN_PROCESO')
        throw new ApiError('La recepción finalizada es de solo lectura', 409);

      const accion = await AccionMejoraRecepcion.findOne({
        where: {
          id: req.params.id,
          recepcionId: req.params.recepcionId,
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!accion) throw new ApiError('Acción de mejora no encontrada', 404);
      if (accion.estado !== 'PENDIENTE')
        throw new ApiError('La novedad ya tiene una decisión registrada', 409);

      await accion.update(
        {
          justificacion: req.body.observacion.trim(),
          decision: req.body.decision,
          estado: 'GESTIONADA',
          gestionadoPor: req.usuario.id,
          fechaGestion: new Date(),
        },
        { transaction },
      );
      return accion;
    });
    return ok(res, resultado, 'Acción de mejora gestionada');
  } catch (error) {
    return next(error);
  }
};

exports.pendientes = async (_req, res, next) => {
  try {
    const recepciones = await Recepcion.findAll({
      where: { estado: 'EN_PROCESO' },
      attributes: ['id', 'numero', 'fechaRecepcion', 'createdAt'],
      include: [
        {
          model: AccionMejoraRecepcion,
          as: 'accionesMejora',
          where: { estado: 'PENDIENTE' },
          required: true,
          attributes: ['id', 'origen', 'observacion', 'createdAt'],
        },
      ],
      order: [['createdAt', 'DESC']],
      limit: 25,
    });
    const total = await AccionMejoraRecepcion.count({
      where: { estado: 'PENDIENTE' },
      include: [
        { model: Recepcion, as: 'recepcion', where: { estado: 'EN_PROCESO' }, required: true },
      ],
    });
    return ok(res, { total, recepciones });
  } catch (error) {
    return next(error);
  }
};
