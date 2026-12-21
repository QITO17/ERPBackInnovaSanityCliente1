'use strict';
const { Inspeccion, VersionFormato, FormatoCalidad } = require('../../models');
const { includeAsignaciones } = require('../../services/calidad/acceso-inspeccion.service');
const { bloqueosCierre } = require('../../services/calidad/inspecciones.service');
const { ok } = require('../../utils/response');

exports.resumen = async (req, res, next) => {
  try {
    const { count, rows } = await Inspeccion.findAndCountAll({
      where: { estado: ['BORRADOR', 'EN_PROCESO', 'PENDIENTE_ACCION'] },
      attributes: ['id', 'estado', 'fechaInspeccion', 'fechaInicio', 'versionFormatoId'],
      include: [
        {
          model: VersionFormato,
          as: 'version',
          attributes: ['id', 'formatoCalidadId'],
          include: [
            { model: FormatoCalidad, as: 'formato', attributes: ['id', 'nombre', 'codigo'] },
          ],
        },
        ...includeAsignaciones(req),
      ],
      distinct: true,
      limit: 5,
      order: [
        ['fechaInspeccion', 'ASC'],
        ['fechaInicio', 'ASC'],
        ['id', 'ASC'],
      ],
    });
    const inspecciones = await Promise.all(
      rows.map(async (inspeccion) => {
        const bloqueos = await bloqueosCierre(inspeccion);
        return {
          id: inspeccion.id,
          estado: inspeccion.estado,
          fecha: inspeccion.fechaInspeccion,
          formato: inspeccion.version?.formato,
          responsables: (inspeccion.asignacionesInspectores ?? []).map((a) => ({
            id: a.usuarioId,
            nombre: a.inspector?.nombre || 'Usuario asignado',
          })),
          datosPendientes: bloqueos.pendientes.length,
          desviacionesAbiertas: bloqueos.desviacionesAbiertas,
          accionesAbiertas: bloqueos.accionesAbiertas,
          listaParaCerrar:
            !bloqueos.pendientes.length &&
            !bloqueos.desviacionesAbiertas &&
            !bloqueos.accionesAbiertas,
        };
      }),
    );
    res.set('Cache-Control', 'no-store');
    return ok(res, {
      total: count,
      inspecciones,
      puedeCerrar: req.permisos.includes('inspecciones.cerrar'),
    });
  } catch (error) {
    return next(error);
  }
};
