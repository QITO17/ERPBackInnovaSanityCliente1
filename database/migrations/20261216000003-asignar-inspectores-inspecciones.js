'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        'inspectores_inspeccion',
        {
          id: { type: Sequelize.UUID, primaryKey: true, defaultValue: Sequelize.literal('gen_random_uuid()') },
          inspeccion_id: {
            type: Sequelize.UUID, allowNull: false,
            references: { model: 'inspecciones', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE',
          },
          usuario_id: {
            type: Sequelize.UUID, allowNull: false,
            references: { model: 'usuarios', key: 'id' }, onDelete: 'RESTRICT', onUpdate: 'CASCADE',
          },
          asignado_por: {
            type: Sequelize.UUID, allowNull: false,
            references: { model: 'usuarios', key: 'id' }, onDelete: 'RESTRICT', onUpdate: 'CASCADE',
          },
          fecha_asignacion: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
          retirado_por: {
            type: Sequelize.UUID, allowNull: true,
            references: { model: 'usuarios', key: 'id' }, onDelete: 'RESTRICT', onUpdate: 'CASCADE',
          },
          fecha_retiro: { type: Sequelize.DATE, allowNull: true },
          created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
          updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
        },
        { transaction },
      );
      await queryInterface.addIndex('inspectores_inspeccion', ['inspeccion_id'], { transaction });
      await queryInterface.addIndex('inspectores_inspeccion', ['usuario_id', 'fecha_retiro'], { transaction });
      await queryInterface.sequelize.query(
        `CREATE UNIQUE INDEX inspectores_inspeccion_activo_unique
         ON inspectores_inspeccion (inspeccion_id, usuario_id) WHERE fecha_retiro IS NULL`,
        { transaction },
      );

      for (const [nombre, descripcion] of [
        ['inspecciones.supervisar', 'Consultar todas las inspecciones sin restricción de asignación'],
        ['inspecciones.asignar', 'Asignar o retirar inspectores de una inspección'],
      ]) {
        await queryInterface.sequelize.query(
          `INSERT INTO permissions (id,nombre,descripcion,modulo,estado,"createdAt","updatedAt")
           VALUES (gen_random_uuid(),:nombre,:descripcion,'inspecciones',true,NOW(),NOW())
           ON CONFLICT (nombre) DO UPDATE SET estado=true,"updatedAt"=NOW()`,
          { transaction, replacements: { nombre, descripcion } },
        );
      }
      await queryInterface.sequelize.query(
        `INSERT INTO role_permissions (rol_id,permiso_id)
         SELECT r.id,p.id FROM roles r CROSS JOIN permissions p
         WHERE r.nombre='Administrador' AND p.nombre IN ('inspecciones.supervisar','inspecciones.asignar')
         ON CONFLICT DO NOTHING`,
        { transaction },
      );

      // Transición conservadora: solo el iniciador activo queda asignado.
      // Inspecciones sin iniciador válido permanecen visibles a supervisores.
      await queryInterface.sequelize.query(
        `INSERT INTO inspectores_inspeccion
           (id,inspeccion_id,usuario_id,asignado_por,fecha_asignacion,created_at,updated_at)
         SELECT gen_random_uuid(),i.id,i.iniciada_por,i.iniciada_por,COALESCE(i.fecha_inicio,NOW()),NOW(),NOW()
         FROM inspecciones i INNER JOIN usuarios u ON u.id=i.iniciada_por AND u.estado=true
         ON CONFLICT DO NOTHING`,
        { transaction },
      );
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `DELETE FROM role_permissions WHERE permiso_id IN
         (SELECT id FROM permissions WHERE nombre IN ('inspecciones.supervisar','inspecciones.asignar'))`,
        { transaction },
      );
      await queryInterface.sequelize.query(
        `DELETE FROM permissions WHERE nombre IN ('inspecciones.supervisar','inspecciones.asignar')`,
        { transaction },
      );
      await queryInterface.dropTable('inspectores_inspeccion', { transaction });
    });
  },
};
