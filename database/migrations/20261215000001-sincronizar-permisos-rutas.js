'use strict';

const path = require('path');
const { permisosDeRutas } = require(path.resolve(__dirname, '../../scripts/auditar-permisos'));

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const permisos = permisosDeRutas();
      const options = { transaction };

      for (const nombre of permisos) {
        const modulo = nombre.split('.')[0];
        await queryInterface.sequelize.query(
          `INSERT INTO permissions
             (id, nombre, descripcion, modulo, estado, "createdAt", "updatedAt")
           VALUES
             (gen_random_uuid(), :nombre, :descripcion, :modulo, true, NOW(), NOW())
           ON CONFLICT (nombre) DO UPDATE
             SET modulo = EXCLUDED.modulo, estado = true, "updatedAt" = NOW()`,
          {
            ...options,
            replacements: { nombre, descripcion: nombre, modulo },
          },
        );
      }

      await queryInterface.sequelize.query(
        `INSERT INTO role_permissions (rol_id, permiso_id)
         SELECT r.id, p.id
         FROM roles r
         CROSS JOIN permissions p
         WHERE r.nombre = 'Administrador' AND p.nombre IN (:permisos)
         ON CONFLICT DO NOTHING`,
        { ...options, replacements: { permisos } },
      );

      await queryInterface.sequelize.query(
        `CREATE TABLE IF NOT EXISTS permissions_obsoletos_backup_20261215
         (LIKE permissions INCLUDING ALL)`,
        options,
      );
      await queryInterface.sequelize.query(
        `CREATE TABLE IF NOT EXISTS role_permissions_obsoletos_backup_20261215
         (LIKE role_permissions INCLUDING ALL)`,
        options,
      );
      await queryInterface.sequelize.query(
        `INSERT INTO permissions_obsoletos_backup_20261215
         SELECT * FROM permissions WHERE nombre NOT IN (:permisos)
         ON CONFLICT DO NOTHING`,
        { ...options, replacements: { permisos } },
      );
      await queryInterface.sequelize.query(
        `INSERT INTO role_permissions_obsoletos_backup_20261215
         SELECT rp.* FROM role_permissions rp
         INNER JOIN permissions p ON p.id = rp.permiso_id
         WHERE p.nombre NOT IN (:permisos)
         ON CONFLICT DO NOTHING`,
        { ...options, replacements: { permisos } },
      );

      await queryInterface.sequelize.query(
        `DELETE FROM role_permissions
         WHERE permiso_id IN (SELECT id FROM permissions WHERE nombre NOT IN (:permisos))`,
        { ...options, replacements: { permisos } },
      );
      await queryInterface.sequelize.query(
        'DELETE FROM permissions WHERE nombre NOT IN (:permisos)',
        { ...options, replacements: { permisos } },
      );
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const options = { transaction };
      await queryInterface.sequelize.query(
        `INSERT INTO permissions SELECT * FROM permissions_obsoletos_backup_20261215
         ON CONFLICT (nombre) DO NOTHING`,
        options,
      );
      await queryInterface.sequelize.query(
        `INSERT INTO role_permissions
         SELECT rp.* FROM role_permissions_obsoletos_backup_20261215 rp
         WHERE EXISTS (SELECT 1 FROM roles r WHERE r.id = rp.rol_id)
           AND EXISTS (SELECT 1 FROM permissions p WHERE p.id = rp.permiso_id)
         ON CONFLICT DO NOTHING`,
        options,
      );
    });
  },
};
