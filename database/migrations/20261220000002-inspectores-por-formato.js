'use strict';
module.exports = {
  async up(q, S) {
    await q.sequelize.transaction(async (transaction) => {
      const usuario = {
        type: S.UUID,
        references: { model: 'usuarios', key: 'id' },
        onDelete: 'RESTRICT',
      };
      await q.createTable(
        'inspectores_formato',
        {
          id: { type: S.UUID, primaryKey: true, defaultValue: S.literal('gen_random_uuid()') },
          formato_calidad_id: {
            type: S.UUID,
            allowNull: false,
            references: { model: 'formatos_calidad', key: 'id' },
            onDelete: 'CASCADE',
          },
          usuario_id: { ...usuario, allowNull: false },
          asignado_por: { ...usuario, allowNull: false },
          fecha_asignacion: { type: S.DATE, allowNull: false, defaultValue: S.fn('NOW') },
          retirado_por: { ...usuario, allowNull: true },
          fecha_retiro: { type: S.DATE, allowNull: true },
          created_at: { type: S.DATE, allowNull: false, defaultValue: S.fn('NOW') },
          updated_at: { type: S.DATE, allowNull: false, defaultValue: S.fn('NOW') },
        },
        { transaction },
      );
      await q.sequelize.query(
        'CREATE UNIQUE INDEX inspectores_formato_activo_unique ON inspectores_formato(formato_calidad_id,usuario_id) WHERE fecha_retiro IS NULL',
        { transaction },
      );
      await q.addIndex('inspectores_formato', ['usuario_id', 'fecha_retiro'], { transaction });
      // Consolidar las asignaciones activas de cronogramas sin borrar sus históricos.
      await q.sequelize.query(
        `INSERT INTO inspectores_formato(formato_calidad_id,usuario_id,asignado_por,fecha_asignacion)
        SELECT DISTINCT ON (p.formato_calidad_id,a.usuario_id) p.formato_calidad_id,a.usuario_id,a.asignado_por,a.fecha_asignacion
        FROM inspectores_programacion a JOIN programaciones_formato p ON p.id=a.programacion_id
        WHERE a.fecha_retiro IS NULL ORDER BY p.formato_calidad_id,a.usuario_id,a.fecha_asignacion`,
        { transaction },
      );
    });
  },
  async down() {
    throw new Error(
      'Conservar la asignación por formato y su auditoría; revertir solo la aplicación.',
    );
  },
};
