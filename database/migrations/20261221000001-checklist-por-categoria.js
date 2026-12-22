'use strict';
module.exports = {
  async up(q) {
    await q.sequelize.transaction(async transaction => {
      await q.sequelize.query(`
        ALTER TABLE checklists_seccion ADD COLUMN categoria_elemento_id uuid REFERENCES categorias_elemento(id) ON DELETE RESTRICT;
        ALTER TABLE elementos_checklist ADD COLUMN inspeccion_id uuid REFERENCES inspecciones(id) ON DELETE CASCADE;
        ALTER TABLE elementos_checklist DROP CONSTRAINT uq_elementos_checklist_elemento;
        CREATE UNIQUE INDEX uq_elementos_checklist_fijos ON elementos_checklist(checklist_seccion_id,elemento_inspeccion_id) WHERE inspeccion_id IS NULL;
        CREATE UNIQUE INDEX uq_elementos_checklist_inspeccion ON elementos_checklist(inspeccion_id,checklist_seccion_id,elemento_inspeccion_id) WHERE inspeccion_id IS NOT NULL;
      `, { transaction });
    });
  },
  async down(q) {
    await q.sequelize.transaction(async transaction => {
      await q.sequelize.query(`
        LOCK TABLE checklists_seccion, elementos_checklist IN ACCESS EXCLUSIVE MODE;
        DO $$ BEGIN
          IF EXISTS (SELECT 1 FROM elementos_checklist WHERE inspeccion_id IS NOT NULL)
            OR EXISTS (SELECT 1 FROM checklists_seccion WHERE categoria_elemento_id IS NOT NULL)
          THEN RAISE EXCEPTION 'Existen checklists por categoría'; END IF;
        END $$;
        DROP INDEX uq_elementos_checklist_fijos, uq_elementos_checklist_inspeccion;
        ALTER TABLE elementos_checklist DROP COLUMN inspeccion_id, ADD CONSTRAINT uq_elementos_checklist_elemento UNIQUE(checklist_seccion_id,elemento_inspeccion_id);
        ALTER TABLE checklists_seccion DROP COLUMN categoria_elemento_id;
      `, { transaction });
    });
  },
};
