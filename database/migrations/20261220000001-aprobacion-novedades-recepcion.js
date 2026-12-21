'use strict';

module.exports = {
  async up(q, S) {
    await q.sequelize.transaction(async (transaction) => {
      await q.addColumn(
        'acciones_mejora_recepcion',
        'justificacion',
        { type: S.TEXT, allowNull: true },
        { transaction },
      );
      await q.addColumn(
        'acciones_mejora_recepcion',
        'gestionado_por',
        {
          type: S.UUID,
          allowNull: true,
          references: { model: 'usuarios', key: 'id' },
          onDelete: 'RESTRICT',
        },
        { transaction },
      );
      await q.addColumn(
        'acciones_mejora_recepcion',
        'fecha_gestion',
        { type: S.DATE, allowNull: true },
        { transaction },
      );
      await q.sequelize.query(
        `INSERT INTO permissions (id,nombre,descripcion,modulo,estado,"createdAt","updatedAt")
        VALUES (gen_random_uuid(),'Recepcion.AprobarInconsistencias','Revisar novedades y autorizar recibir o rechazar en Recepción','Recepcion',true,NOW(),NOW())
        ON CONFLICT (nombre) DO NOTHING`,
        { transaction },
      );
      // Transición limitada a roles que ya supervisan Calidad y consultan Recepción.
      await q.sequelize.query(
        `INSERT INTO role_permissions (rol_id,permiso_id)
        SELECT r.id,p.id FROM roles r JOIN permissions p ON p.nombre='Recepcion.AprobarInconsistencias'
        WHERE EXISTS (SELECT 1 FROM role_permissions rp JOIN permissions v ON v.id=rp.permiso_id
          WHERE rp.rol_id=r.id AND v.nombre='Recepcion.Ver' AND v.estado=true)
        AND EXISTS (SELECT 1 FROM role_permissions rp JOIN permissions s ON s.id=rp.permiso_id
          WHERE rp.rol_id=r.id AND s.nombre='inspecciones.supervisar' AND s.estado=true)
        ON CONFLICT DO NOTHING`,
        { transaction },
      );
    });
  },
  async down(q) {
    const [[{ total }]] = await q.sequelize.query(
      'SELECT COUNT(*)::int AS total FROM acciones_mejora_recepcion WHERE gestionado_por IS NOT NULL',
    );
    if (total) throw new Error('No se retira la auditoría porque ya existen novedades aprobadas');
    await q.sequelize.transaction(async (transaction) => {
      await q.sequelize.query(
        `DELETE FROM role_permissions WHERE permiso_id IN
        (SELECT id FROM permissions WHERE nombre='Recepcion.AprobarInconsistencias')`,
        { transaction },
      );
      await q.sequelize.query(
        "DELETE FROM permissions WHERE nombre='Recepcion.AprobarInconsistencias'",
        { transaction },
      );
      for (const campo of ['fecha_gestion', 'gestionado_por', 'justificacion'])
        await q.removeColumn('acciones_mejora_recepcion', campo, { transaction });
    });
  },
};
