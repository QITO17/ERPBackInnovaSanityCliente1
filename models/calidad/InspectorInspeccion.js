const { DataTypes } = require('sequelize');
const definir = require('./definirModelo');

module.exports = definir(
  'InspectorInspeccion',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    inspeccionId: { type: DataTypes.UUID, allowNull: false, field: 'inspeccion_id' },
    usuarioId: { type: DataTypes.UUID, allowNull: false, field: 'usuario_id' },
    asignadoPor: { type: DataTypes.UUID, allowNull: false, field: 'asignado_por' },
    fechaAsignacion: { type: DataTypes.DATE, allowNull: false, field: 'fecha_asignacion' },
    retiradoPor: { type: DataTypes.UUID, allowNull: true, field: 'retirado_por' },
    fechaRetiro: { type: DataTypes.DATE, allowNull: true, field: 'fecha_retiro' },
  },
  'inspectores_inspeccion',
);
