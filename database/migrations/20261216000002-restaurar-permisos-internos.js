'use strict';

const { permisosInternos } = require('../../config/permission-catalog');

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const options = { transaction };
      for (const nombre of permisosInternos) {
        await queryInterface.sequelize.query(
          `INSERT INTO permissions
             (id, nombre, descripcion, modulo, estado, "createdAt", "updatedAt")
           VALUES
             (gen_random_uuid(), :nombre, :nombre, :modulo, true, NOW(), NOW())
           ON CONFLICT (nombre) DO UPDATE SET estado = true, "updatedAt" = NOW()`,
          {
            ...options,
            replacements: { nombre, modulo: nombre.split('.')[0] },
          },
        );
      }

      // El administrador conserva todos los permisos reconocidos.
      await queryInterface.sequelize.query(
        `INSERT INTO role_permissions (rol_id, permiso_id)
         SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
         WHERE r.nombre = 'Administrador' AND p.nombre IN (:nombres)
         ON CONFLICT DO NOTHING`,
        { ...options, replacements: { nombres: permisosInternos } },
      );

      // Si la migración destructiva anterior guardó respaldos, recupera las
      // asignaciones originales de estos permisos sin tocar otros roles.
      const [tablas] = await queryInterface.sequelize.query(
        `SELECT to_regclass('permissions_obsoletos_backup_20261215') AS permisos,
                to_regclass('role_permissions_obsoletos_backup_20261215') AS roles`,
        options,
      );
      if (tablas[0]?.permisos && tablas[0]?.roles) {
        await queryInterface.sequelize.query(
          `INSERT INTO role_permissions (rol_id, permiso_id)
           SELECT respaldo_roles.rol_id, actual.id
           FROM role_permissions_obsoletos_backup_20261215 respaldo_roles
           INNER JOIN permissions_obsoletos_backup_20261215 respaldo
             ON respaldo.id = respaldo_roles.permiso_id
           INNER JOIN permissions actual ON actual.nombre = respaldo.nombre
           WHERE respaldo.nombre IN (:nombres)
             AND EXISTS (SELECT 1 FROM roles r WHERE r.id = respaldo_roles.rol_id)
           ON CONFLICT DO NOTHING`,
          { ...options, replacements: { nombres: permisosInternos } },
        );
      }
    });
  },

  // No elimina permisos ni asignaciones en rollback: podrían existir antes de
  // esta migración. La reversión segura es conservar los datos restaurados.
  async down() {},
};
