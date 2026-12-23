'use strict';

const bcrypt = require('bcryptjs');

module.exports = {
  async up(queryInterface) {
    const transaction = await queryInterface.sequelize.transaction();
    try {
      const [[rol]] = await queryInterface.sequelize.query(
        `SELECT id FROM roles WHERE nombre = 'Administrador' LIMIT 1`,
        { transaction },
      );
      if (!rol) throw new Error('No existe el rol Administrador');

      await queryInterface.sequelize.query(
        `INSERT INTO role_permissions (rol_id, permiso_id)
         SELECT :rolId, id FROM permissions ON CONFLICT DO NOTHING`,
        { replacements: { rolId: rol.id }, transaction },
      );
      await queryInterface.sequelize.query(
        `INSERT INTO role_menus (rol_id, menu_id)
         SELECT :rolId, id FROM menus ON CONFLICT DO NOTHING`,
        { replacements: { rolId: rol.id }, transaction },
      );

      const adminPassword = process.env.DEMO_ADMIN_PASSWORD;
      if (!adminPassword || adminPassword.length < 14) {
        throw new Error('DEMO_ADMIN_PASSWORD debe tener al menos 14 caracteres');
      }
      const password = await bcrypt.hash(adminPassword, 12);
      await queryInterface.sequelize.query(
        `INSERT INTO usuarios
           (id, nombre, usuario, correo, password, estado, rol_id, "createdAt", "updatedAt")
         VALUES
           (gen_random_uuid(), 'Administrador Bioandes', 'admin', 'admin@bioandes.co',
            :password, true, :rolId, NOW(), NOW())
         ON CONFLICT (lower(usuario)) DO UPDATE SET
           nombre = EXCLUDED.nombre,
           correo = EXCLUDED.correo,
           password = EXCLUDED.password,
           estado = true,
           rol_id = EXCLUDED.rol_id,
           "updatedAt" = NOW()`,
        { replacements: { password, rolId: rol.id }, transaction },
      );
      await transaction.commit();
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(`DELETE FROM usuarios WHERE usuario = 'admin'`);
  },
};
