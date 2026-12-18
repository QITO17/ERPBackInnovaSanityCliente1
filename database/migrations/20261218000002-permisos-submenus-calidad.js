'use strict';

const NUEVOS = [
  ['calidad.configuracion.ver', 'Consultar la configuración y los catálogos de Calidad'],
  ['calidad.formatos.ver', 'Consultar formatos, versiones y programaciones de Calidad'],
];

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const [nombre, descripcion] of NUEVOS) {
        await queryInterface.sequelize.query(
          `INSERT INTO permissions
             (id,nombre,descripcion,modulo,estado,"createdAt","updatedAt")
           VALUES (gen_random_uuid(),:nombre,:descripcion,'calidad',true,NOW(),NOW())
           ON CONFLICT (nombre) DO UPDATE
             SET descripcion=EXCLUDED.descripcion,modulo='calidad',estado=true,"updatedAt"=NOW()`,
          { transaction, replacements: { nombre, descripcion } },
        );
      }

      // Compatibilidad: quien ya veía el módulo conserva ambos submenús.
      // Luego pueden retirarse individualmente desde Administración > Roles.
      await queryInterface.sequelize.query(
        `INSERT INTO role_permissions (rol_id,permiso_id)
         SELECT rp.rol_id,nuevo.id
         FROM role_permissions rp
         INNER JOIN permissions anterior ON anterior.id=rp.permiso_id
         CROSS JOIN permissions nuevo
         WHERE anterior.nombre='calidad.ver'
           AND nuevo.nombre IN ('calidad.configuracion.ver','calidad.formatos.ver')
         ON CONFLICT DO NOTHING`,
        { transaction },
      );
      await queryInterface.sequelize.query(
        `INSERT INTO role_permissions (rol_id,permiso_id)
         SELECT r.id,p.id FROM roles r CROSS JOIN permissions p
         WHERE r.nombre='Administrador'
           AND p.nombre IN ('calidad.configuracion.ver','calidad.formatos.ver')
         ON CONFLICT DO NOTHING`,
        { transaction },
      );
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `DELETE FROM role_permissions WHERE permiso_id IN
         (SELECT id FROM permissions WHERE nombre IN
           ('calidad.configuracion.ver','calidad.formatos.ver'))`,
        { transaction },
      );
      await queryInterface.sequelize.query(
        `DELETE FROM permissions WHERE nombre IN
          ('calidad.configuracion.ver','calidad.formatos.ver')`,
        { transaction },
      );
    });
  },
};
