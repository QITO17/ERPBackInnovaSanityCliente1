'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const options = { transaction };
      await queryInterface.sequelize.query(
        `INSERT INTO permissions
           (id,nombre,descripcion,modulo,estado,"createdAt","updatedAt")
         VALUES
           (gen_random_uuid(),'produccion.formulas.ver','Consultar fórmulas de producción','produccion',true,NOW(),NOW())
         ON CONFLICT (nombre) DO UPDATE
           SET descripcion=EXCLUDED.descripcion,modulo=EXCLUDED.modulo,estado=true,"updatedAt"=NOW()`,
        options,
      );

      // Conserva el acceso actual durante la transición. Desde la pantalla
      // de roles se puede retirar después exclusivamente a quien no corresponda.
      await queryInterface.sequelize.query(
        `INSERT INTO role_permissions (rol_id,permiso_id)
         SELECT rp.rol_id,nuevo.id
         FROM role_permissions rp
         INNER JOIN permissions anterior ON anterior.id=rp.permiso_id
         CROSS JOIN permissions nuevo
         WHERE anterior.nombre='produccion.ver'
           AND nuevo.nombre='produccion.formulas.ver'
         ON CONFLICT DO NOTHING`,
        options,
      );
      await queryInterface.sequelize.query(
        `INSERT INTO role_permissions (rol_id,permiso_id)
         SELECT r.id,p.id FROM roles r CROSS JOIN permissions p
         WHERE r.nombre='Administrador' AND p.nombre='produccion.formulas.ver'
         ON CONFLICT DO NOTHING`,
        options,
      );
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `DELETE FROM role_permissions WHERE permiso_id IN
         (SELECT id FROM permissions WHERE nombre='produccion.formulas.ver')`,
        { transaction },
      );
      await queryInterface.sequelize.query(
        `DELETE FROM permissions WHERE nombre='produccion.formulas.ver'`,
        { transaction },
      );
    });
  },
};
