const fs = require('fs');
const path = require('path');
const sequelize = require('../database/database');

const db = {};
const basename = path.basename(__filename);

const cargarModelos = (directorio) => {
  fs.readdirSync(directorio, { withFileTypes: true }).forEach((entrada) => {
    const ruta = path.join(directorio, entrada.name);
    if (entrada.isDirectory()) return cargarModelos(ruta);
    if (entrada.name === basename || !entrada.name.endsWith('.js')) return;

    const model = require(ruta);
    if (model?.name && model?.tableName) db[model.name] = model;
  });
};

cargarModelos(__dirname);
db.Recepcion.hasMany(db.DocumentoRecepcion, { foreignKey: 'recepcionId', as: 'documentos' });
db.DocumentoRecepcion.belongsTo(db.Recepcion, { foreignKey: 'recepcionId', as: 'recepcion' });
db.OperacionInventario.belongsTo(db.Usuario, {
  foreignKey: 'aplicadoPor',
  as: 'usuarioAplicacion',
});
db.OperacionInventario.hasMany(db.LineaOperacionInventario, {
  foreignKey: 'operacionId',
  as: 'detalles',
});
db.LineaOperacionInventario.belongsTo(db.OperacionInventario, {
  foreignKey: 'operacionId',
  as: 'operacion',
});
db.OperacionInventario.hasMany(db.MovimientoInventario, {
  foreignKey: 'operacionId',
  as: 'documentos',
});
db.MovimientoInventario.belongsTo(db.OperacionInventario, {
  foreignKey: 'operacionId',
  as: 'operacion',
});
db.OperacionInventario.belongsTo(db.Bodega, { foreignKey: 'bodegaId', as: 'bodega' });
db.LineaOperacionInventario.belongsTo(db.Producto, { foreignKey: 'productoId', as: 'producto' });
db.Cargo.hasMany(db.Usuario, { foreignKey: 'cargoId', as: 'usuarios' });
db.Usuario.belongsTo(db.Cargo, { foreignKey: 'cargoId', as: 'cargo' });

const Proveedor = require('./Recepcion/Proveedor');
const Producto = require('./Recepcion/Producto');
const MateriaPrima = require('./Recepcion/MateriaPrima');
const LugarArea = require('./Recepcion/LugarArea');
const Vehiculo = require('./Recepcion/Vehiculo');
const CategoriaProducto = require('./Recepcion/CategoriaProducto');
const CondicionTermica = require('./Recepcion/CondicionTermica');
const FamiliaMpCarnica = require('./Recepcion/FamiliaMpCarnica');
const DetalleRecepcion = require('./Recepcion/DetalleRecepcion');
const Recepcion = require('./Recepcion/Recepcion');
const RecepcionVehiculo = require('./Recepcion/RecepcionVehiculo');
const VerificacionRecepcion = require('./Recepcion/VerificacionRecepcion');
const TemperaturaRecepcion = require('./Recepcion/TemperaturaRecepcion');
const CondicionAmbientalRecepcion = require('./Recepcion/CondicionAmbientalRecepcion');
const ResultadoRecepcion = require('./Recepcion/ResultadoRecepcion');
const AccionMejoraRecepcion = require('./Recepcion/AccionMejoraRecepcion');
const Bodega = require('./Inventario/Bodega');
const Usuario = require('./Usuario');
const UnidadMedida = require('./Recepcion/UnidadMedida');
const MovimientoInventario = require('./Inventario/MovimientoInventario');
const DetalleMovimiento = require('./Inventario/DetalleMovimiento');
const FormulaProducto = require('./Produccion/FormulaProducto');
const FormulaComponente = require('./Produccion/FormulaComponente');

db.Proveedor = Proveedor;
db.Producto = Producto;
db.MateriaPrima = MateriaPrima;
db.LugarArea = LugarArea;
db.Vehiculo = Vehiculo;
db.CategoriaProducto = CategoriaProducto;
db.CondicionTermica = CondicionTermica;
db.FamiliaMpCarnica = FamiliaMpCarnica;
db.RecepcionVehiculo = RecepcionVehiculo;
db.VerificacionRecepcion = VerificacionRecepcion;
db.TemperaturaRecepcion = TemperaturaRecepcion;
db.CondicionAmbientalRecepcion = CondicionAmbientalRecepcion;
db.ResultadoRecepcion = ResultadoRecepcion;
db.AccionMejoraRecepcion = AccionMejoraRecepcion;
db.DetalleRecepcion = DetalleRecepcion;
db.Recepcion = Recepcion;
db.Bodega = Bodega;
db.UnidadMedida = UnidadMedida;
db.MovimientoInventario = MovimientoInventario;
db.DetalleMovimiento = DetalleMovimiento;
db.FormulaProducto = FormulaProducto;
db.FormulaComponente = FormulaComponente;
// ==========================================
// Usuario - Rol
// ==========================================

db.Rol.hasMany(db.Usuario, {
  foreignKey: 'rolId',
  as: 'usuarios',
});

db.Usuario.belongsTo(db.Rol, {
  foreignKey: 'rolId',
  as: 'rol',
});
// ==========================================
// Rol - Permiso
// ==========================================

db.Rol.belongsToMany(db.Permiso, {
  through: db.RolPermiso,
  foreignKey: 'rolId',
  otherKey: 'permisoId',
  as: 'permisos',
});

db.Permiso.belongsToMany(db.Rol, {
  through: db.RolPermiso,
  foreignKey: 'permisoId',
  otherKey: 'rolId',
  as: 'roles',
});

// ==========================================
// Rol - Menú
// ==========================================

db.Rol.belongsToMany(db.Menu, {
  through: db.RolMenu,
  foreignKey: 'rolId',
  otherKey: 'menuId',
  as: 'menus',
});

db.Menu.belongsToMany(db.Rol, {
  through: db.RolMenu,
  foreignKey: 'menuId',
  otherKey: 'rolId',
  as: 'roles',
});

// ==========================================
// Proveedor - Vehículo
// ==========================================

db.Proveedor.hasMany(db.Vehiculo, {
  foreignKey: 'proveedorId',
  as: 'vehiculos',
});

db.Vehiculo.belongsTo(db.Proveedor, {
  foreignKey: 'proveedorId',
  as: 'proveedor',
});

// ==========================================
db.CategoriaProducto.hasMany(db.Producto, {
  foreignKey: 'categoriaProductoId',
  as: 'productos',
});

db.Producto.belongsTo(db.CategoriaProducto, {
  foreignKey: 'categoriaProductoId',
  as: 'categoriaProducto',
});

db.CondicionTermica.hasMany(db.Producto, {
  foreignKey: 'condicionTermicaId',
  as: 'productos',
});

db.Producto.belongsTo(db.CondicionTermica, {
  foreignKey: 'condicionTermicaId',
  as: 'condicionTermica',
});

db.FamiliaMpCarnica.hasMany(db.Producto, {
  foreignKey: 'familiaMpCarnicaId',
  as: 'productos',
});

db.Producto.belongsTo(db.FamiliaMpCarnica, {
  foreignKey: 'familiaMpCarnicaId',
  as: 'familiaMpCarnica',
});

db.Producto.belongsTo(UnidadMedida, {
  foreignKey: 'unidadMedidaId',
  as: 'unidadMedida',
});

db.UnidadMedida.hasMany(db.Producto, {
  foreignKey: 'unidadMedidaId',
  as: 'productos',
});

db.UnidadMedida.hasMany(db.DetalleRecepcion, {
  foreignKey: 'unidadMedidaId',
  as: 'detallesRecepcion',
});

// ==========================================
// Producción: fórmulas de productos terminados
// ==========================================
db.Producto.hasMany(db.FormulaProducto, {
  foreignKey: 'productoTerminadoId',
  as: 'formulas',
});
db.FormulaProducto.belongsTo(db.Producto, {
  foreignKey: 'productoTerminadoId',
  as: 'productoTerminado',
});
db.FormulaProducto.hasMany(db.FormulaComponente, {
  foreignKey: 'formulaProductoId',
  as: 'componentes',
});
db.FormulaComponente.belongsTo(db.FormulaProducto, {
  foreignKey: 'formulaProductoId',
  as: 'formula',
});
db.Producto.hasMany(db.FormulaComponente, {
  foreignKey: 'productoId',
  as: 'usosEnFormulas',
});
db.FormulaComponente.belongsTo(db.Producto, {
  foreignKey: 'productoId',
  as: 'producto',
});
db.FamiliaMpCarnica.hasMany(db.FormulaComponente, {
  foreignKey: 'familiaMpCarnicaId',
  as: 'usosEnFormulas',
});
db.FormulaComponente.belongsTo(db.FamiliaMpCarnica, {
  foreignKey: 'familiaMpCarnicaId',
  as: 'familiaMpCarnica',
});
db.UnidadMedida.hasMany(db.FormulaComponente, {
  foreignKey: 'unidadMedidaId',
  as: 'componentesFormula',
});
db.FormulaComponente.belongsTo(db.UnidadMedida, {
  foreignKey: 'unidadMedidaId',
  as: 'unidadMedida',
});
db.UnidadMedida.hasMany(db.ConversionUnidad, {
  foreignKey: 'unidadOrigenId',
  as: 'conversionesOrigen',
});
db.ConversionUnidad.belongsTo(db.UnidadMedida, {
  foreignKey: 'unidadOrigenId',
  as: 'unidadOrigen',
});
db.UnidadMedida.hasMany(db.ConversionUnidad, {
  foreignKey: 'unidadDestinoId',
  as: 'conversionesDestino',
});
db.ConversionUnidad.belongsTo(db.UnidadMedida, {
  foreignKey: 'unidadDestinoId',
  as: 'unidadDestino',
});

db.Usuario.hasMany(db.OrdenProduccion, {
  foreignKey: 'usuarioId',
  as: 'ordenesProduccion',
});
db.OrdenProduccion.belongsTo(db.Usuario, {
  foreignKey: 'usuarioId',
  as: 'usuario',
});
db.Usuario.hasMany(db.OrdenProduccion, {
  foreignKey: 'usuarioSalidaMpId',
  as: 'salidasMpConfirmadas',
});
db.OrdenProduccion.belongsTo(db.Usuario, {
  foreignKey: 'usuarioSalidaMpId',
  as: 'usuarioSalidaMp',
});
db.Usuario.hasMany(db.OrdenProduccion, {
  foreignKey: 'usuarioCancelacionId',
  as: 'ordenesProduccionCanceladas',
});
db.OrdenProduccion.belongsTo(db.Usuario, {
  foreignKey: 'usuarioCancelacionId',
  as: 'usuarioCancelacion',
});
db.MovimientoInventario.hasOne(db.OrdenProduccion, {
  foreignKey: 'movimientoSalidaId',
  as: 'ordenProduccionSalida',
});
db.OrdenProduccion.belongsTo(db.MovimientoInventario, {
  foreignKey: 'movimientoSalidaId',
  as: 'movimientoSalida',
});
db.OrdenProduccion.hasMany(db.MovimientoInventario, {
  foreignKey: 'origenId',
  constraints: false,
  as: 'movimientosSalida',
  scope: { origen: { [require('sequelize').Op.in]: ['OT', 'OS'] }, tipoDocumento: 'SA' },
});
db.Usuario.hasMany(db.OrdenProduccion, {
  foreignKey: 'usuarioFinalizacionId',
  as: 'ordenesProduccionFinalizadas',
});
db.OrdenProduccion.belongsTo(db.Usuario, {
  foreignKey: 'usuarioFinalizacionId',
  as: 'usuarioFinalizacion',
});
db.MovimientoInventario.hasOne(db.OrdenProduccion, {
  foreignKey: 'movimientoEntradaId',
  as: 'ordenProduccionEntrada',
});
db.OrdenProduccion.belongsTo(db.MovimientoInventario, {
  foreignKey: 'movimientoEntradaId',
  as: 'movimientoEntrada',
});
db.OrdenProduccion.hasMany(db.OrdenProduccionDetalle, {
  foreignKey: 'ordenProduccionId',
  as: 'detalles',
  onDelete: 'CASCADE',
});
db.OrdenProduccionDetalle.belongsTo(db.OrdenProduccion, {
  foreignKey: 'ordenProduccionId',
  as: 'orden',
});
db.Producto.hasMany(db.OrdenProduccionDetalle, {
  foreignKey: 'productoTerminadoId',
  as: 'ordenesProduccionDetalle',
});
db.OrdenProduccionDetalle.belongsTo(db.Producto, {
  foreignKey: 'productoTerminadoId',
  as: 'productoTerminado',
});
db.OrdenProduccion.hasOne(db.OrdenProduccionSimulacion, {
  foreignKey: 'ordenProduccionId',
  as: 'simulacion',
  onDelete: 'CASCADE',
});
db.OrdenProduccionSimulacion.belongsTo(db.OrdenProduccion, {
  foreignKey: 'ordenProduccionId',
  as: 'orden',
});
db.OrdenProduccionSimulacion.hasMany(db.OrdenProduccionSimulacionDetalle, {
  foreignKey: 'simulacionId',
  as: 'detalles',
  onDelete: 'CASCADE',
});
db.OrdenProduccionSimulacionDetalle.belongsTo(db.OrdenProduccionSimulacion, {
  foreignKey: 'simulacionId',
  as: 'simulacion',
});
db.Producto.hasMany(db.OrdenProduccionSimulacionDetalle, {
  foreignKey: 'productoId',
  as: 'simulacionesProduccion',
});
db.OrdenProduccionSimulacionDetalle.belongsTo(db.Producto, {
  foreignKey: 'productoId',
  as: 'producto',
});
db.FamiliaMpCarnica.hasMany(db.OrdenProduccionSimulacionDetalle, {
  foreignKey: 'familiaMpCarnicaId',
  as: 'simulacionesProduccion',
});
db.OrdenProduccionSimulacionDetalle.belongsTo(db.FamiliaMpCarnica, {
  foreignKey: 'familiaMpCarnicaId',
  as: 'familiaMpCarnica',
});
db.UnidadMedida.hasMany(db.OrdenProduccionSimulacionDetalle, {
  foreignKey: 'unidadMedidaId',
  as: 'simulacionesProduccion',
});
db.OrdenProduccionSimulacionDetalle.belongsTo(db.UnidadMedida, {
  foreignKey: 'unidadMedidaId',
  as: 'unidadMedida',
});
db.OrdenProduccionSimulacionDetalle.hasMany(db.OrdenProduccionSimulacionLote, {
  foreignKey: 'detalleSimulacionId',
  as: 'lotes',
  onDelete: 'CASCADE',
});
db.OrdenProduccionSimulacionLote.belongsTo(db.OrdenProduccionSimulacionDetalle, {
  foreignKey: 'detalleSimulacionId',
  as: 'detalle',
});
db.Producto.hasMany(db.OrdenProduccionSimulacionLote, {
  foreignKey: 'productoId',
  as: 'lotesSimulacionProduccion',
});
db.OrdenProduccionSimulacionLote.belongsTo(db.Producto, {
  foreignKey: 'productoId',
  as: 'producto',
});
db.Bodega.hasMany(db.OrdenProduccionSimulacionLote, {
  foreignKey: 'bodegaId',
  as: 'lotesSimulacionProduccion',
});
db.OrdenProduccionSimulacionLote.belongsTo(db.Bodega, {
  foreignKey: 'bodegaId',
  as: 'bodega',
});

// ==========================================
// Producción: resultados reales y mermas
// ==========================================
db.OrdenProduccion.hasMany(db.ResultadoProduccion, {
  foreignKey: 'ordenProduccionId',
  as: 'resultadosProduccion',
  onDelete: 'CASCADE',
});
db.ResultadoProduccion.belongsTo(db.OrdenProduccion, {
  foreignKey: 'ordenProduccionId',
  as: 'orden',
});
db.Producto.hasMany(db.ResultadoProduccion, {
  foreignKey: 'productoTerminadoId',
  as: 'resultadosProduccion',
});
db.ResultadoProduccion.belongsTo(db.Producto, {
  foreignKey: 'productoTerminadoId',
  as: 'productoTerminado',
});
db.UnidadMedida.hasMany(db.ResultadoProduccion, {
  foreignKey: 'unidadMedidaId',
  as: 'resultadosProduccion',
});
db.ResultadoProduccion.belongsTo(db.UnidadMedida, {
  foreignKey: 'unidadMedidaId',
  as: 'unidadMedida',
});
db.Bodega.hasMany(db.ResultadoProduccion, {
  foreignKey: 'bodegaDestinoId',
  as: 'resultadosProduccionDestino',
});
db.ResultadoProduccion.belongsTo(db.Bodega, {
  foreignKey: 'bodegaDestinoId',
  as: 'bodegaDestino',
});

db.OrdenProduccion.hasMany(db.MermaProduccion, {
  foreignKey: 'ordenProduccionId',
  as: 'mermasProduccion',
  onDelete: 'CASCADE',
});
db.MermaProduccion.belongsTo(db.OrdenProduccion, {
  foreignKey: 'ordenProduccionId',
  as: 'orden',
});
db.Producto.hasMany(db.MermaProduccion, {
  foreignKey: 'productoId',
  as: 'mermasProduccion',
});
db.MermaProduccion.belongsTo(db.Producto, {
  foreignKey: 'productoId',
  as: 'producto',
});
db.UnidadMedida.hasMany(db.MermaProduccion, {
  foreignKey: 'unidadMedidaId',
  as: 'mermasProduccion',
});
db.MermaProduccion.belongsTo(db.UnidadMedida, {
  foreignKey: 'unidadMedidaId',
  as: 'unidadMedida',
});
db.MotivoMerma.hasMany(db.MermaProduccion, {
  foreignKey: 'motivoMermaId',
  as: 'mermasProduccion',
});
db.MermaProduccion.belongsTo(db.MotivoMerma, {
  foreignKey: 'motivoMermaId',
  as: 'motivo',
});
db.Usuario.hasMany(db.MermaProduccion, {
  foreignKey: 'usuarioId',
  as: 'mermasProduccion',
});
db.MermaProduccion.belongsTo(db.Usuario, {
  foreignKey: 'usuarioId',
  as: 'usuario',
});

db.DetalleRecepcion.belongsTo(db.UnidadMedida, {
  foreignKey: 'unidadMedidaId',
  as: 'unidadMedida',
});

// ==========================================
// Proveedor / Bodega / Lugar - Recepción
// ==========================================

db.Proveedor.hasMany(db.Recepcion, {
  foreignKey: 'proveedorId',
  as: 'recepciones',
});

db.Recepcion.belongsTo(db.Proveedor, {
  foreignKey: 'proveedorId',
  as: 'proveedor',
});

db.Bodega.hasMany(db.Recepcion, {
  foreignKey: 'bodegaId',
  as: 'recepciones',
});

db.Recepcion.belongsTo(db.Bodega, {
  foreignKey: 'bodegaId',
  as: 'bodega',
});

db.LugarArea.hasMany(db.Recepcion, {
  foreignKey: 'lugarAreaId',
  as: 'recepciones',
});

db.Recepcion.belongsTo(db.LugarArea, {
  foreignKey: 'lugarAreaId',
  as: 'lugarArea',
});

// ==========================================
// Usuario - Recepción
// ==========================================

db.Usuario.hasMany(db.Recepcion, {
  foreignKey: 'usuarioRecepcionId',
  as: 'recepcionesRealizadas',
});

db.Recepcion.belongsTo(db.Usuario, {
  foreignKey: 'usuarioRecepcionId',
  as: 'usuarioRecepcion',
});

// ==========================================
// Recepción - Vehículo
// ==========================================

db.Recepcion.hasMany(db.RecepcionVehiculo, {
  foreignKey: 'recepcionId',
  as: 'vehiculos',
  onDelete: 'CASCADE',
});

db.RecepcionVehiculo.belongsTo(db.Recepcion, {
  foreignKey: 'recepcionId',
  as: 'recepcion',
});

// ==========================================
// Vehículo - Recepción
// ==========================================

db.Vehiculo.hasMany(db.RecepcionVehiculo, {
  foreignKey: 'vehiculoId',
  as: 'recepciones',
});

db.RecepcionVehiculo.belongsTo(db.Vehiculo, {
  foreignKey: 'vehiculoId',
  as: 'vehiculo',
});

// ==========================================
// Recepción - Verificación de Recepción
// ==========================================

db.Recepcion.hasOne(db.VerificacionRecepcion, {
  foreignKey: 'recepcionId',
  as: 'verificacion',
  onDelete: 'CASCADE',
});

db.VerificacionRecepcion.belongsTo(db.Recepcion, {
  foreignKey: 'recepcionId',
  as: 'recepcion',
});

// ==========================================
// Recepción - Temperaturas
// ==========================================

db.Recepcion.hasMany(db.TemperaturaRecepcion, {
  foreignKey: 'recepcionId',
  as: 'temperaturas',
  onDelete: 'CASCADE',
});

db.TemperaturaRecepcion.belongsTo(db.Recepcion, {
  foreignKey: 'recepcionId',
  as: 'recepcion',
});

// ==========================================
// Producto - Temperaturas de Recepción
// ==========================================

db.Producto.hasMany(db.TemperaturaRecepcion, {
  foreignKey: 'productoId',
  as: 'temperaturasRecepcion',
});

db.TemperaturaRecepcion.belongsTo(db.Producto, {
  foreignKey: 'productoId',
  as: 'producto',
});

db.DetalleRecepcion.hasOne(db.TemperaturaRecepcion, {
  foreignKey: 'detalleRecepcionId',
  as: 'temperatura',
  onDelete: 'CASCADE',
});

db.TemperaturaRecepcion.belongsTo(db.DetalleRecepcion, {
  foreignKey: 'detalleRecepcionId',
  as: 'detalleRecepcion',
});

// ==========================================
// Recepción - Condiciones Ambientales
// ==========================================

db.Recepcion.hasOne(db.CondicionAmbientalRecepcion, {
  foreignKey: 'recepcionId',
  as: 'condicionAmbiental',
  onDelete: 'CASCADE',
});

db.CondicionAmbientalRecepcion.belongsTo(db.Recepcion, {
  foreignKey: 'recepcionId',
  as: 'recepcion',
});

// ==========================================
// Recepción - Resultado
// ==========================================

db.Recepcion.hasOne(db.ResultadoRecepcion, {
  foreignKey: 'recepcionId',
  as: 'resultado',
  onDelete: 'CASCADE',
});

db.ResultadoRecepcion.belongsTo(db.Recepcion, {
  foreignKey: 'recepcionId',
  as: 'recepcion',
});

// ==========================================
// Recepción - Acciones de mejora
// ==========================================

db.Recepcion.hasMany(db.AccionMejoraRecepcion, {
  foreignKey: 'recepcionId',
  as: 'accionesMejora',
  onDelete: 'CASCADE',
});

db.AccionMejoraRecepcion.belongsTo(db.Recepcion, {
  foreignKey: 'recepcionId',
  as: 'recepcion',
});

db.AccionMejoraRecepcion.belongsTo(db.Usuario, {
  foreignKey: 'gestionadoPor',
  as: 'gestor',
  onDelete: 'RESTRICT',
});

db.DetalleRecepcion.hasMany(db.AccionMejoraRecepcion, {
  foreignKey: 'detalleRecepcionId',
  as: 'accionesMejora',
  onDelete: 'CASCADE',
});

db.AccionMejoraRecepcion.belongsTo(db.DetalleRecepcion, {
  foreignKey: 'detalleRecepcionId',
  as: 'detalleRecepcion',
});

// ==========================================
// Recepción - Detalles
// ==========================================

db.Recepcion.hasMany(db.DetalleRecepcion, {
  foreignKey: 'recepcionId',
  as: 'detalles',
  onDelete: 'CASCADE',
});

db.DetalleRecepcion.belongsTo(db.Recepcion, {
  foreignKey: 'recepcionId',
  as: 'recepcion',
});

// ==========================================
// Producto - Detalles de Recepción
// ==========================================

db.Producto.hasMany(db.DetalleRecepcion, {
  foreignKey: 'productoId',
  as: 'detallesRecepcion',
});

db.DetalleRecepcion.belongsTo(db.Producto, {
  foreignKey: 'productoId',
  as: 'producto',
});

// ==========================================
// Inventario universal - movimientos y detalles
// ==========================================

db.Bodega.hasMany(db.MovimientoInventario, {
  foreignKey: 'bodegaId',
  as: 'movimientosInventario',
});

db.MovimientoInventario.belongsTo(db.Bodega, {
  foreignKey: 'bodegaId',
  as: 'bodega',
});

db.Usuario.hasMany(db.MovimientoInventario, {
  foreignKey: 'usuarioId',
  as: 'movimientosInventario',
});

db.MovimientoInventario.belongsTo(db.Usuario, {
  foreignKey: 'usuarioId',
  as: 'usuario',
});

db.DetalleRecepcion.belongsTo(db.Bodega, { foreignKey: 'bodegaId', as: 'bodega' });

db.Recepcion.hasMany(db.MovimientoInventario, {
  foreignKey: 'origenId',
  constraints: false,
  scope: { origen: 'RECEPCION' },
  as: 'movimientosInventario',
});

db.MovimientoInventario.belongsTo(db.Recepcion, {
  foreignKey: 'origenId',
  constraints: false,
  as: 'recepcionOrigen',
});

db.MovimientoInventario.hasMany(db.DetalleMovimiento, {
  foreignKey: 'movimientoInventarioId',
  as: 'detalles',
  onDelete: 'CASCADE',
});

db.DetalleMovimiento.belongsTo(db.MovimientoInventario, {
  foreignKey: 'movimientoInventarioId',
  as: 'movimiento',
});

db.Producto.hasMany(db.DetalleMovimiento, {
  foreignKey: 'productoId',
  as: 'detallesMovimiento',
});

db.DetalleMovimiento.belongsTo(db.Producto, {
  foreignKey: 'productoId',
  as: 'producto',
});

db.UnidadMedida.hasMany(db.DetalleMovimiento, {
  foreignKey: 'unidadMedidaId',
  as: 'detallesMovimiento',
});

db.DetalleMovimiento.belongsTo(db.UnidadMedida, {
  foreignKey: 'unidadMedidaId',
  as: 'unidadMedida',
});
db.Proveedor.hasMany(db.DocumentoProveedor, {
  foreignKey: 'proveedorId',
  as: 'documentos',
  onDelete: 'CASCADE',
});
db.DocumentoProveedor.belongsTo(db.Proveedor, { foreignKey: 'proveedorId', as: 'proveedor' });

db.Producto.hasMany(db.ConfiguracionStock, {
  foreignKey: 'productoId',
  as: 'configuracionesStock',
});
db.ConfiguracionStock.belongsTo(db.Producto, { foreignKey: 'productoId', as: 'producto' });
db.Bodega.hasMany(db.ConfiguracionStock, { foreignKey: 'bodegaId', as: 'configuracionesStock' });
db.ConfiguracionStock.belongsTo(db.Bodega, { foreignKey: 'bodegaId', as: 'bodega' });

// Calidad: maestros y formatos
db.TipoInspeccion.hasMany(db.FormatoCalidad, {
  foreignKey: 'tipoInspeccionId',
  as: 'formatos',
});
db.FormatoCalidad.belongsTo(db.TipoInspeccion, {
  foreignKey: 'tipoInspeccionId',
  as: 'tipoInspeccion',
});
db.ProgramaCalidad.hasMany(db.FormatoCalidad, {
  foreignKey: 'programaId',
  as: 'formatos',
});
db.FormatoCalidad.belongsTo(db.ProgramaCalidad, {
  foreignKey: 'programaId',
  as: 'programa',
});
db.FormatoCalidad.hasMany(db.FormatoLugarInspeccion, {
  foreignKey: 'formatoCalidadId',
  as: 'asignacionesLugares',
  onDelete: 'CASCADE',
});
db.FormatoLugarInspeccion.belongsTo(db.FormatoCalidad, {
  foreignKey: 'formatoCalidadId',
  as: 'formato',
});
db.LugarInspeccion.hasMany(db.FormatoLugarInspeccion, {
  foreignKey: 'lugarInspeccionId',
  as: 'asignacionesFormatos',
});
db.FormatoLugarInspeccion.belongsTo(db.LugarInspeccion, {
  foreignKey: 'lugarInspeccionId',
  as: 'lugar',
});

db.FormatoCalidad.hasMany(db.ProgramacionFormato, {
  foreignKey: 'formatoCalidadId',
  as: 'programaciones',
});
db.ProgramacionFormato.belongsTo(db.FormatoCalidad, {
  foreignKey: 'formatoCalidadId',
  as: 'formato',
});
db.ProgramacionFormato.hasMany(db.DiaProgramacion, {
  foreignKey: 'programacionFormatoId',
  as: 'dias',
  onDelete: 'CASCADE',
});
db.DiaProgramacion.belongsTo(db.ProgramacionFormato, {
  foreignKey: 'programacionFormatoId',
  as: 'programacion',
});
db.ProgramacionFormato.hasMany(db.InspectorProgramacion, { foreignKey: 'programacionId', as: 'inspectoresAsignados' });

db.FormatoCalidad.hasMany(db.InspectorFormato, { foreignKey: 'formatoCalidadId', as: 'inspectoresAsignados' });
db.InspectorFormato.belongsTo(db.FormatoCalidad, { foreignKey: 'formatoCalidadId', as: 'formato' });
db.InspectorFormato.belongsTo(db.Usuario, { foreignKey: 'usuarioId', as: 'inspector' });
db.ProgramacionFormato.hasMany(db.InspectorProgramacion, { foreignKey: 'programacionId', as: 'alcanceProgramacion' });
db.InspectorProgramacion.belongsTo(db.ProgramacionFormato, { foreignKey: 'programacionId', as: 'programacion' });
db.InspectorProgramacion.belongsTo(db.Usuario, { foreignKey: 'usuarioId', as: 'inspector' });
db.InspectorProgramacion.belongsTo(db.Usuario, { foreignKey: 'asignadoPor', as: 'asignador' });
db.InspectorProgramacion.belongsTo(db.Usuario, { foreignKey: 'retiradoPor', as: 'retirador' });

db.UnidadMedida.hasMany(db.ParametroCalidad, {
  foreignKey: 'unidadMedidaId',
  as: 'parametros',
});
db.ParametroCalidad.belongsTo(db.UnidadMedida, {
  foreignKey: 'unidadMedidaId',
  as: 'unidadMedida',
});
db.TipoCampo.hasMany(db.ParametroCalidad, { foreignKey: 'tipoCampoId', as: 'parametros' });
db.ParametroCalidad.belongsTo(db.TipoCampo, { foreignKey: 'tipoCampoId', as: 'tipoCampo' });

db.ParametroCalidad.hasMany(db.ParametroCampoAccion, {
  foreignKey: 'parametroCalidadId',
  as: 'camposAccion',
});
db.ParametroCampoAccion.belongsTo(db.ParametroCalidad, {
  foreignKey: 'parametroCalidadId',
  as: 'parametro',
});
db.CampoAccionCorrectiva.hasMany(db.ParametroCampoAccion, {
  foreignKey: 'campoAccionCorrectivaId',
  as: 'parametrosAsignados',
});
db.ParametroCampoAccion.belongsTo(db.CampoAccionCorrectiva, {
  foreignKey: 'campoAccionCorrectivaId',
  as: 'campo',
});

db.FormatoCalidad.hasMany(db.VersionFormato, {
  foreignKey: 'formatoCalidadId',
  as: 'versiones',
});
db.VersionFormato.belongsTo(db.FormatoCalidad, {
  foreignKey: 'formatoCalidadId',
  as: 'formato',
});
db.Usuario.hasMany(db.VersionFormato, { foreignKey: 'publicadoPor', as: 'versionesPublicadas' });
db.VersionFormato.belongsTo(db.Usuario, { foreignKey: 'publicadoPor', as: 'publicador' });

db.VersionFormato.hasMany(db.SeccionFormato, {
  foreignKey: 'versionFormatoId',
  as: 'secciones',
});
db.SeccionFormato.belongsTo(db.VersionFormato, {
  foreignKey: 'versionFormatoId',
  as: 'version',
});

db.SeccionFormato.hasMany(db.CampoFormato, {
  foreignKey: 'seccionFormatoId',
  as: 'campos',
});
db.CampoFormato.belongsTo(db.SeccionFormato, {
  foreignKey: 'seccionFormatoId',
  as: 'seccion',
});
db.ParametroCalidad.hasMany(db.CampoFormato, {
  foreignKey: 'parametroCalidadId',
  as: 'campos',
});
db.CampoFormato.belongsTo(db.ParametroCalidad, {
  foreignKey: 'parametroCalidadId',
  as: 'parametro',
});
db.TipoCampo.hasMany(db.CampoFormato, { foreignKey: 'tipoCampoId', as: 'campos' });
db.CampoFormato.belongsTo(db.TipoCampo, { foreignKey: 'tipoCampoId', as: 'tipoCampo' });
db.UnidadMedida.hasMany(db.CampoFormato, { foreignKey: 'unidadMedidaId', as: 'campos' });
db.CampoFormato.belongsTo(db.UnidadMedida, {
  foreignKey: 'unidadMedidaId',
  as: 'unidadMedida',
});
db.CampoFormato.belongsTo(db.CampoFormato, {
  foreignKey: 'campoNumeradorId',
  as: 'campoNumerador',
});
db.CampoFormato.belongsTo(db.CampoFormato, {
  foreignKey: 'campoDenominadorId',
  as: 'campoDenominador',
});

db.CampoFormato.hasMany(db.OpcionCampo, { foreignKey: 'campoFormatoId', as: 'opciones' });
db.OpcionCampo.belongsTo(db.CampoFormato, { foreignKey: 'campoFormatoId', as: 'campo' });

// Calidad: catálogos y plantillas de checklist reutilizables
db.CategoriaElemento.hasMany(db.ElementoInspeccion, {
  foreignKey: 'categoriaElementoId',
  as: 'elementos',
});
db.ElementoInspeccion.belongsTo(db.CategoriaElemento, {
  foreignKey: 'categoriaElementoId',
  as: 'categoria',
});
db.TipoCampo.hasMany(db.CriterioInspeccion, {
  foreignKey: 'tipoCampoId',
  as: 'criterios',
});
db.CriterioInspeccion.belongsTo(db.TipoCampo, {
  foreignKey: 'tipoCampoId',
  as: 'tipoCampo',
});
db.NivelSeveridad.hasMany(db.CriterioInspeccion, {
  foreignKey: 'nivelSeveridadId',
  as: 'criterios',
});
db.CriterioInspeccion.belongsTo(db.NivelSeveridad, {
  foreignKey: 'nivelSeveridadId',
  as: 'nivelSeveridad',
});
db.CriterioInspeccion.hasMany(db.AccionCriterio, {
  foreignKey: 'criterioInspeccionId',
  as: 'acciones',
});
db.AccionCriterio.belongsTo(db.CriterioInspeccion, {
  foreignKey: 'criterioInspeccionId',
  as: 'criterio',
});
db.TipoAccion.hasMany(db.AccionCriterio, {
  foreignKey: 'tipoAccionId',
  as: 'accionesCriterio',
});
db.AccionCriterio.belongsTo(db.TipoAccion, {
  foreignKey: 'tipoAccionId',
  as: 'tipoAccion',
});
db.SeccionFormato.hasMany(db.ChecklistSeccion, {
  foreignKey: 'seccionFormatoId',
  as: 'checklists',
});
db.ChecklistSeccion.belongsTo(db.SeccionFormato, {
  foreignKey: 'seccionFormatoId',
  as: 'seccion',
});
db.CriterioInspeccion.hasMany(db.ChecklistSeccion, {
  foreignKey: 'criterioInspeccionId',
  as: 'checklists',
});
db.ChecklistSeccion.belongsTo(db.CriterioInspeccion, {
  foreignKey: 'criterioInspeccionId',
  as: 'criterio',
});
db.ChecklistSeccion.hasMany(db.ElementoChecklist, {
  foreignKey: 'checklistSeccionId',
  as: 'elementos',
});
db.ElementoChecklist.belongsTo(db.ChecklistSeccion, {
  foreignKey: 'checklistSeccionId',
  as: 'checklist',
});
db.ElementoInspeccion.hasMany(db.ElementoChecklist, {
  foreignKey: 'elementoInspeccionId',
  as: 'seleccionesChecklist',
});
db.ElementoChecklist.belongsTo(db.ElementoInspeccion, {
  foreignKey: 'elementoInspeccionId',
  as: 'elemento',
});

// Motor de reglas
db.CampoFormato.hasMany(db.ReglaCalidad, { foreignKey: 'campoFormatoId', as: 'reglas' });
db.ReglaCalidad.belongsTo(db.CampoFormato, { foreignKey: 'campoFormatoId', as: 'campo' });
db.ParametroCalidad.hasMany(db.ReglaCalidad, { foreignKey: 'parametroCalidadId', as: 'reglas' });
db.ReglaCalidad.belongsTo(db.ParametroCalidad, {
  foreignKey: 'parametroCalidadId',
  as: 'parametro',
});
db.NivelSeveridad.hasMany(db.ReglaCalidad, {
  foreignKey: 'nivelSeveridadId',
  as: 'reglas',
});
db.ReglaCalidad.belongsTo(db.NivelSeveridad, {
  foreignKey: 'nivelSeveridadId',
  as: 'nivelSeveridad',
});
db.ReglaCalidad.hasMany(db.CondicionRegla, {
  foreignKey: 'reglaCalidadId',
  as: 'condiciones',
});
db.CondicionRegla.belongsTo(db.ReglaCalidad, {
  foreignKey: 'reglaCalidadId',
  as: 'regla',
});
db.ReglaCalidad.hasMany(db.AccionRegla, {
  foreignKey: 'reglaCalidadId',
  as: 'acciones',
});
db.AccionRegla.belongsTo(db.ReglaCalidad, { foreignKey: 'reglaCalidadId', as: 'regla' });
db.TipoAccion.hasMany(db.AccionRegla, { foreignKey: 'tipoAccionId', as: 'accionesRegla' });
db.AccionRegla.belongsTo(db.TipoAccion, { foreignKey: 'tipoAccionId', as: 'tipoAccion' });

// Ejecución de inspecciones
db.CategoriaLugarInspeccion.hasMany(db.LugarInspeccion, {
  foreignKey: 'categoriaLugarInspeccionId',
  as: 'lugares',
});
db.LugarInspeccion.belongsTo(db.CategoriaLugarInspeccion, {
  foreignKey: 'categoriaLugarInspeccionId',
  as: 'categoria',
});
db.VersionFormato.hasMany(db.Inspeccion, { foreignKey: 'versionFormatoId', as: 'inspecciones' });
db.Inspeccion.belongsTo(db.VersionFormato, { foreignKey: 'versionFormatoId', as: 'version' });
db.LugarInspeccion.hasMany(db.Inspeccion, {
  foreignKey: 'lugarInspeccionId',
  as: 'inspecciones',
});
db.Inspeccion.belongsTo(db.LugarInspeccion, {
  foreignKey: 'lugarInspeccionId',
  as: 'lugarInspeccion',
});
db.Usuario.hasMany(db.Inspeccion, { foreignKey: 'iniciadaPor', as: 'inspeccionesIniciadas' });
db.Inspeccion.belongsTo(db.Usuario, { foreignKey: 'iniciadaPor', as: 'iniciador' });
db.Usuario.hasMany(db.Inspeccion, { foreignKey: 'cerradaPor', as: 'inspeccionesCerradas' });
db.Inspeccion.belongsTo(db.Usuario, { foreignKey: 'cerradaPor', as: 'cerrador' });
db.Inspeccion.hasMany(db.InspectorInspeccion, {
  foreignKey: 'inspeccionId',
  as: 'asignacionesInspectores',
});
db.Inspeccion.hasMany(db.InspectorInspeccion, {
  foreignKey: 'inspeccionId',
  as: 'alcanceInspector',
});
db.InspectorInspeccion.belongsTo(db.Inspeccion, {
  foreignKey: 'inspeccionId',
  as: 'inspeccion',
});
db.Usuario.hasMany(db.InspectorInspeccion, {
  foreignKey: 'usuarioId',
  as: 'inspeccionesAsignadas',
});
db.InspectorInspeccion.belongsTo(db.Usuario, { foreignKey: 'usuarioId', as: 'inspector' });
db.InspectorInspeccion.belongsTo(db.Usuario, { foreignKey: 'asignadoPor', as: 'asignador' });
db.InspectorInspeccion.belongsTo(db.Usuario, { foreignKey: 'retiradoPor', as: 'retirador' });
db.OrdenProduccion.hasMany(db.Inspeccion, {
  foreignKey: 'ordenProduccionId',
  as: 'inspeccionesCalidad',
});
db.Inspeccion.belongsTo(db.OrdenProduccion, {
  foreignKey: 'ordenProduccionId',
  as: 'ordenProduccion',
});
db.Producto.hasMany(db.Inspeccion, {
  foreignKey: 'productoId',
  as: 'inspeccionesProduccion',
});
db.Inspeccion.belongsTo(db.Producto, {
  foreignKey: 'productoId',
  as: 'producto',
});

db.Inspeccion.hasMany(db.RespuestaInspeccion, {
  foreignKey: 'inspeccionId',
  as: 'respuestas',
});
db.RespuestaInspeccion.belongsTo(db.Inspeccion, {
  foreignKey: 'inspeccionId',
  as: 'inspeccion',
});
db.CampoFormato.hasMany(db.RespuestaInspeccion, {
  foreignKey: 'campoFormatoId',
  as: 'respuestas',
});
db.RespuestaInspeccion.belongsTo(db.CampoFormato, {
  foreignKey: 'campoFormatoId',
  as: 'campo',
});
db.Usuario.hasMany(db.RespuestaInspeccion, {
  foreignKey: 'guardadoPor',
  as: 'respuestasGuardadas',
});
db.RespuestaInspeccion.belongsTo(db.Usuario, {
  foreignKey: 'guardadoPor',
  as: 'guardadoPorUsuario',
});

db.Inspeccion.hasMany(db.RespuestaElementoChecklist, {
  foreignKey: 'inspeccionId',
  as: 'respuestasChecklist',
});
db.RespuestaElementoChecklist.belongsTo(db.Inspeccion, {
  foreignKey: 'inspeccionId',
  as: 'inspeccion',
});
db.ChecklistSeccion.hasMany(db.RespuestaElementoChecklist, {
  foreignKey: 'checklistSeccionId',
  as: 'respuestas',
});
db.RespuestaElementoChecklist.belongsTo(db.ChecklistSeccion, {
  foreignKey: 'checklistSeccionId',
  as: 'checklist',
});
db.ElementoChecklist.hasMany(db.RespuestaElementoChecklist, {
  foreignKey: 'elementoChecklistId',
  as: 'respuestas',
});
db.RespuestaElementoChecklist.belongsTo(db.ElementoChecklist, {
  foreignKey: 'elementoChecklistId',
  as: 'seleccion',
});
db.ElementoInspeccion.hasMany(db.RespuestaElementoChecklist, {
  foreignKey: 'elementoInspeccionId',
  as: 'respuestas',
});
db.RespuestaElementoChecklist.belongsTo(db.ElementoInspeccion, {
  foreignKey: 'elementoInspeccionId',
  as: 'elemento',
});
db.CriterioInspeccion.hasMany(db.RespuestaElementoChecklist, {
  foreignKey: 'criterioInspeccionId',
  as: 'respuestas',
});
db.RespuestaElementoChecklist.belongsTo(db.CriterioInspeccion, {
  foreignKey: 'criterioInspeccionId',
  as: 'criterio',
});
db.Usuario.hasMany(db.RespuestaElementoChecklist, {
  foreignKey: 'guardadoPor',
  as: 'respuestasChecklistGuardadas',
});
db.RespuestaElementoChecklist.belongsTo(db.Usuario, {
  foreignKey: 'guardadoPor',
  as: 'guardadoPorUsuario',
});

db.RespuestaInspeccion.hasMany(db.RespuestaOpcion, {
  foreignKey: 'respuestaInspeccionId',
  as: 'opcionesSeleccionadas',
});
db.RespuestaOpcion.belongsTo(db.RespuestaInspeccion, {
  foreignKey: 'respuestaInspeccionId',
  as: 'respuesta',
});
db.OpcionCampo.hasMany(db.RespuestaOpcion, {
  foreignKey: 'opcionCampoId',
  as: 'selecciones',
});
db.RespuestaOpcion.belongsTo(db.OpcionCampo, { foreignKey: 'opcionCampoId', as: 'opcion' });

db.Inspeccion.hasMany(db.Desviacion, { foreignKey: 'inspeccionId', as: 'desviaciones' });
db.Desviacion.belongsTo(db.Inspeccion, { foreignKey: 'inspeccionId', as: 'inspeccion' });
db.RespuestaInspeccion.hasMany(db.Desviacion, {
  foreignKey: 'respuestaInspeccionId',
  as: 'desviaciones',
});
db.Desviacion.belongsTo(db.RespuestaInspeccion, {
  foreignKey: 'respuestaInspeccionId',
  as: 'respuesta',
});
db.CriterioInspeccion.hasMany(db.CriterioCampoAccion, {
  foreignKey: 'criterioInspeccionId',
  as: 'camposAccion',
});
db.CriterioCampoAccion.belongsTo(db.CriterioInspeccion, {
  foreignKey: 'criterioInspeccionId',
  as: 'criterio',
});
db.CampoAccionCorrectiva.hasMany(db.CriterioCampoAccion, {
  foreignKey: 'campoAccionCorrectivaId',
  as: 'criteriosAsignados',
});
db.CriterioCampoAccion.belongsTo(db.CampoAccionCorrectiva, {
  foreignKey: 'campoAccionCorrectivaId',
  as: 'campo',
});
db.RespuestaElementoChecklist.hasOne(db.Desviacion, {
  foreignKey: 'respuestaElementoChecklistId',
  as: 'desviacion',
});
db.Desviacion.belongsTo(db.RespuestaElementoChecklist, {
  foreignKey: 'respuestaElementoChecklistId',
  as: 'respuestaChecklist',
});
db.ReglaCalidad.hasMany(db.Desviacion, { foreignKey: 'reglaCalidadId', as: 'desviaciones' });
db.Desviacion.belongsTo(db.ReglaCalidad, { foreignKey: 'reglaCalidadId', as: 'regla' });
db.NivelSeveridad.hasMany(db.Desviacion, {
  foreignKey: 'nivelSeveridadId',
  as: 'desviaciones',
});
db.Desviacion.belongsTo(db.NivelSeveridad, {
  foreignKey: 'nivelSeveridadId',
  as: 'nivelSeveridad',
});
db.Usuario.hasMany(db.Desviacion, { foreignKey: 'detectadaPor', as: 'desviacionesDetectadas' });
db.Desviacion.belongsTo(db.Usuario, { foreignKey: 'detectadaPor', as: 'detector' });
db.Usuario.hasMany(db.Desviacion, { foreignKey: 'cerradaPor', as: 'desviacionesCerradas' });
db.Desviacion.belongsTo(db.Usuario, { foreignKey: 'cerradaPor', as: 'cerrador' });

db.Desviacion.hasMany(db.AccionCorrectiva, {
  foreignKey: 'desviacionId',
  as: 'accionesCorrectivas',
});
db.AccionCorrectiva.belongsTo(db.Desviacion, { foreignKey: 'desviacionId', as: 'desviacion' });
db.TipoAccion.hasMany(db.AccionCorrectiva, {
  foreignKey: 'tipoAccionId',
  as: 'accionesCorrectivas',
});
db.AccionCorrectiva.belongsTo(db.TipoAccion, { foreignKey: 'tipoAccionId', as: 'tipoAccion' });
db.AccionCorrectiva.hasMany(db.CampoAccionInstancia, {
  foreignKey: 'accionCorrectivaId',
  as: 'camposAdicionales',
});
db.CampoAccionInstancia.belongsTo(db.AccionCorrectiva, {
  foreignKey: 'accionCorrectivaId',
  as: 'accionCorrectiva',
});
db.CampoAccionCorrectiva.hasMany(db.CampoAccionInstancia, {
  foreignKey: 'campoAccionCorrectivaId',
  as: 'instancias',
});
db.CampoAccionInstancia.belongsTo(db.CampoAccionCorrectiva, {
  foreignKey: 'campoAccionCorrectivaId',
  as: 'campoOrigen',
});
db.Usuario.hasMany(db.AccionCorrectiva, {
  foreignKey: 'responsableId',
  as: 'accionesCorrectivasAsignadas',
});
db.AccionCorrectiva.belongsTo(db.Usuario, { foreignKey: 'responsableId', as: 'responsable' });
db.AccionCorrectiva.hasOne(db.TareaAccionCorrectiva, {
  foreignKey: 'accionCorrectivaId',
  as: 'tarea',
});
db.TareaAccionCorrectiva.belongsTo(db.AccionCorrectiva, {
  foreignKey: 'accionCorrectivaId',
  as: 'accionCorrectiva',
});
db.Usuario.hasMany(db.TareaAccionCorrectiva, {
  foreignKey: 'usuarioAsignadoId',
  as: 'tareasCorrectivasAsignadas',
});
db.TareaAccionCorrectiva.belongsTo(db.Usuario, {
  foreignKey: 'usuarioAsignadoId',
  as: 'usuarioAsignado',
});
db.Usuario.hasMany(db.AccionCorrectiva, {
  foreignKey: 'cerradaPor',
  as: 'accionesCorrectivasCerradas',
});
db.AccionCorrectiva.belongsTo(db.Usuario, { foreignKey: 'cerradaPor', as: 'cerrador' });
db.Usuario.hasMany(db.AccionCorrectiva, {
  foreignKey: 'enviadaAprobacionPor',
  as: 'accionesCorrectivasEnviadasAprobacion',
});
db.AccionCorrectiva.belongsTo(db.Usuario, {
  foreignKey: 'enviadaAprobacionPor',
  as: 'remitenteAprobacion',
});

db.Usuario.hasOne(db.AprobadorAccionCorrectiva, {
  foreignKey: 'usuarioId',
  as: 'autorizacionAprobacionAcciones',
});
db.AprobadorAccionCorrectiva.belongsTo(db.Usuario, {
  foreignKey: 'usuarioId',
  as: 'usuario',
});
db.Usuario.hasMany(db.AprobadorAccionCorrectiva, {
  foreignKey: 'agregadoPor',
  as: 'aprobadoresAccionesRegistrados',
});
db.AprobadorAccionCorrectiva.belongsTo(db.Usuario, {
  foreignKey: 'agregadoPor',
  as: 'agregadoPorUsuario',
});

db.AccionCorrectiva.hasMany(db.SeguimientoAccionCorrectiva, {
  foreignKey: 'accionCorrectivaId',
  as: 'seguimientos',
});
db.SeguimientoAccionCorrectiva.belongsTo(db.AccionCorrectiva, {
  foreignKey: 'accionCorrectivaId',
  as: 'accionCorrectiva',
});
db.UnidadMedida.hasMany(db.SeguimientoAccionCorrectiva, {
  foreignKey: 'unidadMedidaId',
  as: 'seguimientos',
});
db.SeguimientoAccionCorrectiva.belongsTo(db.UnidadMedida, {
  foreignKey: 'unidadMedidaId',
  as: 'unidadMedida',
});
db.Usuario.hasMany(db.SeguimientoAccionCorrectiva, {
  foreignKey: 'registradoPor',
  as: 'seguimientosRegistrados',
});
db.SeguimientoAccionCorrectiva.belongsTo(db.Usuario, {
  foreignKey: 'registradoPor',
  as: 'registrador',
});

db.AccionCorrectiva.hasMany(db.EvidenciaAccionCorrectiva, {
  foreignKey: 'accionCorrectivaId',
  as: 'evidencias',
});
db.EvidenciaAccionCorrectiva.belongsTo(db.AccionCorrectiva, {
  foreignKey: 'accionCorrectivaId',
  as: 'accionCorrectiva',
});
db.SeguimientoAccionCorrectiva.hasMany(db.EvidenciaAccionCorrectiva, {
  foreignKey: 'seguimientoAccionCorrectivaId',
  as: 'evidencias',
});
db.EvidenciaAccionCorrectiva.belongsTo(db.SeguimientoAccionCorrectiva, {
  foreignKey: 'seguimientoAccionCorrectivaId',
  as: 'seguimiento',
});
db.TareaAccionCorrectiva.hasMany(db.EvidenciaAccionCorrectiva, {
  foreignKey: 'tareaAccionCorrectivaId',
  as: 'evidencias',
});
db.EvidenciaAccionCorrectiva.belongsTo(db.TareaAccionCorrectiva, {
  foreignKey: 'tareaAccionCorrectivaId',
  as: 'tarea',
});
db.Usuario.hasMany(db.EvidenciaAccionCorrectiva, {
  foreignKey: 'subidoPor',
  as: 'evidenciasSubidas',
});

db.EvidenciaAccionCorrectiva.belongsTo(db.Usuario, { foreignKey: 'subidoPor', as: 'autor' });

db.PedidoVenta.belongsTo(db.Proveedor, { foreignKey: 'clienteId', as: 'cliente' });
db.PedidoVenta.belongsTo(db.Usuario, { foreignKey: 'usuarioId', as: 'usuario' });
db.PedidoVenta.hasMany(db.PedidoVentaDetalle, {
  foreignKey: 'pedidoVentaId',
  as: 'detalles',
});
db.PedidoVentaDetalle.belongsTo(db.Producto, { foreignKey: 'productoId', as: 'producto' });
db.PedidoVentaDetalle.belongsTo(db.UnidadMedida, {
  foreignKey: 'unidadMedidaId',
  as: 'unidadMedida',
});

db.OrdenProduccion.belongsTo(db.MovimientoInventario, {
  foreignKey: 'movimientoPepId',
  as: 'movimientoPep',
});
db.OrdenProduccion.belongsTo(db.Usuario, { foreignKey: 'usuarioInicioId', as: 'usuarioInicio' });
for (const [model, foreignKey, as] of [
  [db.OrdenProduccion, 'ordenProduccionId', 'orden'],
  [db.Producto, 'productoTerminadoId', 'productoTerminado'],
  [db.UnidadMedida, 'unidadMedidaId', 'unidadMedida'],
  [db.Usuario, 'usuarioId', 'usuario'],
  [db.MovimientoInventario, 'movimientoSalidaId', 'movimientoSalida'],
  [db.MovimientoInventario, 'movimientoEntradaId', 'movimientoEntrada'],
]) {
  db.ReporteProduccion.belongsTo(model, { foreignKey, as });
}
for (const [model, foreignKey, as] of [
  [db.OrdenProduccion, 'ordenProduccionId', 'orden'],
  [db.Producto, 'productoId', 'producto'],
  [db.UnidadMedida, 'unidadMedidaId', 'unidadMedida'],
  [db.Bodega, 'bodegaOrigenId', 'bodegaOrigen'],
  [db.Bodega, 'bodegaDestinoId', 'bodegaDestino'],
  [db.Usuario, 'usuarioSolicitaId', 'solicitante'],
  [db.Usuario, 'usuarioApruebaId', 'resolutor'],
  [db.MovimientoInventario, 'movimientoSalidaId', 'movimientoSalida'],
  [db.MovimientoInventario, 'movimientoEntradaId', 'movimientoEntrada'],
]) {
  db.SolicitudMovimientoOt.belongsTo(model, { foreignKey, as });
}
db.OrdenProduccion.hasMany(db.SolicitudMovimientoOt, {
  foreignKey: 'ordenProduccionId',
  as: 'solicitudesMp',
});

// Inventario: congelamiento histórico de existencias por combinación exacta.
for (const [model, foreignKey, as] of [
  [db.Producto, 'productoId', 'producto'],
  [db.Bodega, 'bodegaId', 'bodega'],
  [db.UnidadMedida, 'unidadMedidaId', 'unidadMedida'],
  [db.Usuario, 'congeladoPorId', 'congeladoPor'],
  [db.Usuario, 'liberadoPorId', 'liberadoPor'],
])
  db.InventarioBloqueoLote.belongsTo(model, { foreignKey, as });
if (db.Inspeccion)
  db.InventarioBloqueoLote.belongsTo(db.Inspeccion, {
    foreignKey: 'inspeccionCalidadId',
    as: 'inspeccionCalidad',
  });
if (db.AccionCorrectiva)
  db.InventarioBloqueoLote.belongsTo(db.AccionCorrectiva, {
    foreignKey: 'accionCorrectivaId',
    as: 'accionCorrectiva',
  });
db.InventarioEventoAuditoria.belongsTo(db.InventarioBloqueoLote, {
  foreignKey: 'bloqueoId',
  as: 'bloqueo',
});
for (const [model, foreignKey, as] of [
  [db.OrdenProduccion, 'ordenProduccionId', 'orden'],
  [db.FormatoCalidad, 'formatoCalidadId', 'formato'],
  [db.Producto, 'productoId', 'producto'],
  [db.Usuario, 'solicitadaPor', 'solicitante'],
  [db.Inspeccion, 'inspeccionId', 'inspeccion'],
]) db.SolicitudInspeccionProduccion.belongsTo(model, { foreignKey, as });

db.sequelize = sequelize;

module.exports = db;
