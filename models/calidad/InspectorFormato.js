const { DataTypes } = require('sequelize');
const definir = require('./definirModelo');
module.exports = definir(
  'InspectorFormato',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    formatoCalidadId: { type: DataTypes.UUID, allowNull: false, field: 'formato_calidad_id' },
    usuarioId: { type: DataTypes.UUID, allowNull: false, field: 'usuario_id' },
    asignadoPor: { type: DataTypes.UUID, allowNull: false, field: 'asignado_por' },
    fechaAsignacion: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      field: 'fecha_asignacion',
    },
    retiradoPor: { type: DataTypes.UUID, allowNull: true, field: 'retirado_por' },
    fechaRetiro: { type: DataTypes.DATE, allowNull: true, field: 'fecha_retiro' },
  },
  'inspectores_formato',
);
