'use strict';
module.exports = {
  async up(q) {
    await q.sequelize.transaction(async (transaction) => {
      await q.sequelize.query(`UPDATE permissions SET descripcion=CASE nombre
        WHEN 'produccion.ver' THEN 'Órdenes: consultar OP y OS'
        WHEN 'produccion.crear' THEN 'Órdenes: crear OP y OS'
        WHEN 'produccion.editar' THEN 'Órdenes: editar y simular OP y OS'
        WHEN 'produccion.confirmar_salida_mp' THEN 'Órdenes: ejecutar salidas, solicitudes y devoluciones de MP'
        WHEN 'produccion.control.ver' THEN 'Control: consultar la ejecución de producción'
        WHEN 'produccion.control.editar' THEN 'Control: iniciar y registrar la ejecución de producción'
        WHEN 'produccion.cerrar' THEN 'Control: revisar y cerrar la producción'
        WHEN 'produccion.mermas.registrar' THEN 'Control: registrar y corregir mermas'
        WHEN 'inspecciones.asignar' THEN 'Asignar usuarios a formatos y reasignar inspecciones'
        END,"updatedAt"=NOW() WHERE nombre IN('produccion.ver','produccion.crear','produccion.editar',
        'produccion.confirmar_salida_mp','produccion.control.ver','produccion.control.editar','produccion.cerrar',
        'produccion.mermas.registrar','inspecciones.asignar')`, { transaction });
      await q.sequelize.query(
        `INSERT INTO permissions(id,nombre,descripcion,modulo,estado,"createdAt","updatedAt")
        VALUES(gen_random_uuid(),'produccion.formulas.editar','Crear y modificar fórmulas de producción','produccion',true,NOW(),NOW())
        ON CONFLICT(nombre) DO NOTHING`,
        { transaction },
      );
      await q.sequelize.query(
        `INSERT INTO role_permissions(rol_id,permiso_id)
        SELECT DISTINCT v.rol_id,n.id FROM role_permissions v JOIN permissions pv ON pv.id=v.permiso_id
        CROSS JOIN permissions n WHERE pv.nombre='produccion.formulas.ver' AND pv.estado=true AND n.nombre='produccion.formulas.editar'
        AND EXISTS (SELECT 1 FROM role_permissions a JOIN permissions pa ON pa.id=a.permiso_id
          WHERE a.rol_id=v.rol_id AND pa.estado=true AND pa.nombre IN ('produccion.crear','produccion.editar'))
        ON CONFLICT DO NOTHING`,
        { transaction },
      );
    });
  },
  async down(q) {
    await q.sequelize.transaction(async (transaction) => {
      await q.sequelize.query(
        "DELETE FROM role_permissions WHERE permiso_id IN(SELECT id FROM permissions WHERE nombre='produccion.formulas.editar')",
        { transaction },
      );
      await q.sequelize.query("DELETE FROM permissions WHERE nombre='produccion.formulas.editar'", {
        transaction,
      });
    });
  },
};
