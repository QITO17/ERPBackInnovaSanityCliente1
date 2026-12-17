'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable('inspectores_programacion', {
        id: { type: Sequelize.UUID, primaryKey: true, defaultValue: Sequelize.literal('gen_random_uuid()') },
        programacion_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'programaciones_formato', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
        usuario_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'usuarios', key: 'id' }, onDelete: 'RESTRICT', onUpdate: 'CASCADE' },
        asignado_por: { type: Sequelize.UUID, allowNull: false, references: { model: 'usuarios', key: 'id' }, onDelete: 'RESTRICT', onUpdate: 'CASCADE' },
        fecha_asignacion: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
        retirado_por: { type: Sequelize.UUID, allowNull: true, references: { model: 'usuarios', key: 'id' }, onDelete: 'RESTRICT', onUpdate: 'CASCADE' },
        fecha_retiro: { type: Sequelize.DATE, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      }, { transaction });
      await queryInterface.addIndex('inspectores_programacion', ['programacion_id'], { transaction });
      await queryInterface.addIndex('inspectores_programacion', ['usuario_id', 'fecha_retiro'], { transaction });
      await queryInterface.sequelize.query(
        'CREATE UNIQUE INDEX inspectores_programacion_activo_unique ON inspectores_programacion (programacion_id,usuario_id) WHERE fecha_retiro IS NULL',
        { transaction },
      );
    });
  },
  async down(queryInterface) { await queryInterface.dropTable('inspectores_programacion'); },
};
