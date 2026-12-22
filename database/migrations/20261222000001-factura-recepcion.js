'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `ALTER TABLE recepciones ADD COLUMN factura VARCHAR(50);
         WITH historial AS (
           SELECT id, row_number() OVER (ORDER BY numero, id) AS fila FROM recepciones
         )
         UPDATE recepciones r SET factura = 'HIST' || h.fila::text
         FROM historial h WHERE r.id = h.id;
         -- Compatibilidad con servidores anteriores durante el despliegue.
         ALTER TABLE recepciones ALTER COLUMN factura SET DEFAULT 'SINFACTURA',
           ALTER COLUMN factura SET NOT NULL,
           ADD CONSTRAINT recepciones_factura_valida CHECK (factura ~ '^[A-Za-z0-9]{1,50}$');`,
        { transaction },
      );
    });
  },
  async down(queryInterface) {
    await queryInterface.removeColumn('recepciones', 'factura');
  },
};
