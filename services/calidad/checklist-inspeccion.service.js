const { Op } = require('sequelize');
const { ChecklistSeccion, SeccionFormato, ElementoInspeccion, ElementoChecklist, CategoriaElemento } = require('../../models');
const { ApiError } = require('../../utils/ApiError');

const alcanceElementos = (inspeccionId) => ({ [Op.or]: [{ inspeccionId: null }, { inspeccionId }] });

async function copiarElementosPorCategoria(inspeccion, transaction) {
  const checklists = await ChecklistSeccion.findAll({
    where: { estado: true, categoriaElementoId: { [Op.ne]: null } },
    include: [{
      model: SeccionFormato, as: 'seccion', required: true,
      where: { versionFormatoId: inspeccion.versionFormatoId, estado: true },
    }],
    transaction,
  });
  if (!checklists.length) return;
  const elementos = await ElementoInspeccion.findAll({
    where: { estado: true, categoriaElementoId: [...new Set(checklists.map(c => c.categoriaElementoId))] },
    include: [{ model: CategoriaElemento, as: 'categoria', where: { estado: true }, required: true }],
    order: [['orden', 'ASC'], ['nombre', 'ASC'], ['id', 'ASC']],
    transaction,
  });
  const filas = checklists.flatMap(checklist => {
    const activos = elementos.filter(e => e.categoriaElementoId === checklist.categoriaElementoId);
    if (!activos.length) throw new ApiError(`La lista «${checklist.nombre}» no tiene elementos activos en su categoría`, 422);
    return activos.map((elemento, i) => ({
      checklistSeccionId: checklist.id,
      inspeccionId: inspeccion.id,
      elementoInspeccionId: elemento.id,
      codigoSnapshot: elemento.codigo,
      nombreSnapshot: elemento.nombre,
      orden: i + 1,
      estado: true,
    }));
  });
  await ElementoChecklist.bulkCreate(filas, { transaction });
}

module.exports = { alcanceElementos, copiarElementosPorCategoria };
