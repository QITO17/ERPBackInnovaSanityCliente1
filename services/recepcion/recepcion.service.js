const sequelize = require('../../database/database');
const {
  Bodega,
  Recepcion,
  DetalleRecepcion,
  Producto,
  CategoriaProducto,
  CondicionTermica,
  TemperaturaRecepcion,
  AccionMejoraRecepcion,
  VerificacionRecepcion,
  MovimientoInventario,
  DetalleMovimiento,
} = require('../../models');

class RecepcionError extends Error {
  constructor(message, status = 422, errors = null) {
    super(message);
    this.name = 'RecepcionError';
    this.status = status;
    this.errors = errors;
  }
}

const limpiarTexto = (valor) => {
  if (valor === null || valor === undefined) return null;
  const texto = String(valor).trim();
  return texto || null;
};

const calcularCostoTotal = (cantidad, costoUnitario) => {
  const cantidadEscalada = BigInt(Number(cantidad).toFixed(3).replace('.', ''));
  const costoEscalado = BigInt(Number(costoUnitario).toFixed(6).replace('.', ''));
  const divisor = 10_000_000n;
  const totalCentavos = (cantidadEscalada * costoEscalado + divisor / 2n) / divisor;
  const enteros = totalCentavos / 100n;
  const centavos = String(totalCentavos % 100n).padStart(2, '0');
  return `${enteros}.${centavos}`;
};

const recepcionEsEditable = (recepcion) => recepcion?.estado === 'EN_PROCESO';

const siguienteNumero = async (secuencia, prefijo, transaction, database = sequelize) => {
  const [resultado] = await database.query(`SELECT nextval('${secuencia}') AS consecutivo`, {
    transaction,
  });
  const consecutivo = Number(resultado[0].consecutivo);
  return `${prefijo}-${String(consecutivo).padStart(6, '0')}`;
};

const validarDetalles = async (
  detalles,
  transaction,
  models = { Producto, CategoriaProducto, Bodega },
) => {
  if (!Array.isArray(detalles) || detalles.length === 0) {
    throw new RecepcionError('La recepción debe tener al menos un producto');
  }

  const productos = await models.Producto.findAll({
    where: { id: detalles.map((detalle) => detalle.productoId) },
    include: [{ model: models.CategoriaProducto, as: 'categoriaProducto' }],
    transaction,
  });
  const productosPorId = new Map(productos.map((producto) => [producto.id, producto]));

  const bodegas = await models.Bodega.findAll({
    where: { id: [...new Set(detalles.map((d) => d.bodegaId).filter(Boolean))], estado: true },
    transaction,
  });
  const bodegasActivas = new Set(bodegas.map((b) => b.id));
  return detalles.map((detalle, index) => {
    const producto = productosPorId.get(detalle.productoId);
    if (!producto || !producto.estado) {
      throw new RecepcionError(`El producto del detalle ${index + 1} no existe o está inactivo`);
    }
    const cantidadRecibida = Number(detalle.cantidadRecibida);
    const cantidadSolicitada =
      detalle.cantidadSolicitada === null || detalle.cantidadSolicitada === undefined
        ? null
        : Number(detalle.cantidadSolicitada);
    const costoUnitario = Number(detalle.costoUnitario);
    if (!Number.isFinite(cantidadRecibida) || cantidadRecibida <= 0) {
      throw new RecepcionError(
        `La cantidad recibida del detalle ${index + 1} debe ser mayor que cero`,
      );
    }
    if (
      cantidadSolicitada !== null &&
      (!Number.isFinite(cantidadSolicitada) || cantidadSolicitada <= 0)
    ) {
      throw new RecepcionError(
        `La cantidad solicitada del detalle ${index + 1} debe ser mayor que cero`,
      );
    }
    if (!Number.isFinite(costoUnitario) || costoUnitario <= 0) {
      throw new RecepcionError(
        `El costo unitario del detalle ${index + 1} debe ser mayor que cero`,
      );
    }

    const categoria = producto.categoriaProducto;
    const loteProveedor = limpiarTexto(detalle.loteProveedor);
    const fechaVencimiento = detalle.fechaVencimiento || null;
    if (categoria?.requiereLote && !loteProveedor) {
      throw new RecepcionError(
        `El lote del proveedor es obligatorio para el producto ${producto.nombre}`,
      );
    }
    if (categoria?.requiereFechaVencimiento && !fechaVencimiento) {
      throw new RecepcionError(
        `La fecha de vencimiento es obligatoria para el producto ${producto.nombre}`,
      );
    }

    if (!bodegasActivas.has(detalle.bodegaId)) {
      throw new RecepcionError(
        `La bodega del producto ${producto.nombre} es obligatoria y debe estar activa`,
      );
    }
    return {
      bodegaId: detalle.bodegaId,
      productoId: producto.id,
      unidadMedidaId: producto.unidadMedidaId,
      cantidadSolicitada,
      cantidadRecibida,
      costoUnitario,
      loteProveedor,
      fechaVencimiento,
      observaciones: limpiarTexto(detalle.observaciones),
    };
  });
};

const validarVerificacionFinal = (verificacion) => {
  if (!verificacion) {
    throw new RecepcionError('Debe registrar la verificación de recepción antes de finalizar');
  }
  const campos = [
    'certificadoCalidad',
    'plagas',
    'rotuladoCorrecto',
    'condicionesEmbalaje',
    'aparienciaColorTextura',
    'empaqueEmbalaje',
    'olor',
  ];
  if (campos.some((campo) => typeof verificacion[campo] !== 'boolean')) {
    throw new RecepcionError('Debe completar todos los campos de la verificación de recepción');
  }
};

const finalizarRecepcion = async ({
  recepcionId,
  usuarioId,
  database = sequelize,
  models = {
    Bodega,
    Recepcion,
    DetalleRecepcion,
    Producto,
    CategoriaProducto,
    CondicionTermica,
    TemperaturaRecepcion,
    AccionMejoraRecepcion,
    VerificacionRecepcion,
    MovimientoInventario,
    DetalleMovimiento,
  },
}) =>
  database.transaction(async (transaction) => {
    const recepcion = await models.Recepcion.findByPk(recepcionId, {
      include: [
        {
          model: models.DetalleRecepcion,
          as: 'detalles',
          include: [
            {
              model: models.Producto,
              as: 'producto',
              include: [
                { model: models.CategoriaProducto, as: 'categoriaProducto' },
                { model: models.CondicionTermica, as: 'condicionTermica' },
              ],
            },
          ],
        },
        { model: models.VerificacionRecepcion, as: 'verificacion' },
        { model: models.TemperaturaRecepcion, as: 'temperaturas' },
        { model: models.AccionMejoraRecepcion, as: 'accionesMejora' },
      ],
      transaction,
      // PostgreSQL no permite FOR UPDATE sobre las tablas opcionales de los LEFT JOIN.
      // Se bloquea únicamente la fila principal de la recepción.
      lock: { level: transaction.LOCK.UPDATE, of: models.Recepcion },
    });

    if (!recepcion) throw new RecepcionError('Recepción no encontrada', 404);
    if (recepcion.estado !== 'EN_PROCESO') {
      throw new RecepcionError('La recepción ya está terminada', 409);
    }
    if (!usuarioId) {
      throw new RecepcionError('No fue posible identificar al usuario que finaliza', 401);
    }

    validarVerificacionFinal(recepcion.verificacion);
    const accionesMejora = recepcion.accionesMejora || [];
    if (
      accionesMejora.some(
        (accion) =>
          !(limpiarTexto(accion.justificacion) || limpiarTexto(accion.observacion)) ||
          !accion.decision ||
          accion.estado !== 'GESTIONADA',
      )
    ) {
      throw new RecepcionError('Debe gestionar todas las acciones de mejora antes de finalizar');
    }

    const rechazoRecepcionCompleta = accionesMejora.some(
      (accion) =>
        accion.decision === 'NO_RECIBIR' &&
        (accion.afectacion !== 'PRODUCTO' || !accion.detalleRecepcionId),
    );
    if (rechazoRecepcionCompleta) {
      await recepcion.update({ estado: 'RECHAZADA', tieneNovedades: true }, { transaction });
      return { recepcion, movimiento: null, movimientos: [], recepcionParcial: false };
    }

    const detalleIdsRechazados = new Set(
      accionesMejora
        .filter(
          (accion) =>
            accion.decision === 'NO_RECIBIR' &&
            accion.afectacion === 'PRODUCTO' &&
            accion.detalleRecepcionId,
        )
        .map((accion) => accion.detalleRecepcionId),
    );

    const existente = await models.MovimientoInventario.findOne({
      where: { origen: 'RECEPCION', origenId: recepcion.id },
      transaction,
    });
    if (existente) {
      throw new RecepcionError('La recepción ya tiene un movimiento de inventario', 409);
    }

    const detalles = recepcion.detalles || [];
    if (detalles.length === 0) {
      throw new RecepcionError('La recepción debe tener al menos un producto');
    }
    for (const [index, detalle] of detalles.entries()) {
      if (Number(detalle.cantidadRecibida) <= 0) {
        throw new RecepcionError(
          `La cantidad recibida del detalle ${index + 1} debe ser mayor que cero`,
        );
      }
      if (detalle.unidadMedidaId !== detalle.producto?.unidadMedidaId) {
        throw new RecepcionError(
          `La unidad del detalle ${index + 1} no coincide con la configurada en el producto`,
        );
      }
      if (!Number.isFinite(Number(detalle.costoUnitario)) || Number(detalle.costoUnitario) <= 0) {
        throw new RecepcionError(
          `Falta el costo unitario del producto ${detalle.producto?.nombre || index + 1}`,
        );
      }
      const categoria = detalle.producto?.categoriaProducto;
      if (categoria?.requiereLote && !limpiarTexto(detalle.loteProveedor)) {
        throw new RecepcionError(
          `Falta el lote para el producto ${detalle.producto?.nombre || index + 1}`,
        );
      }
      if (categoria?.requiereFechaVencimiento && !detalle.fechaVencimiento) {
        throw new RecepcionError(
          `Falta la fecha de vencimiento para el producto ${detalle.producto?.nombre || index + 1}`,
        );
      }
      if (categoria?.requiereTemperatura) {
        if (!detalle.producto?.condicionTermica) {
          throw new RecepcionError(
            `El producto ${detalle.producto?.nombre || index + 1} tiene pendiente configurar su condición térmica`,
          );
        }
        const temperatura = (recepcion.temperaturas || []).find(
          (registro) =>
            registro.detalleRecepcionId === detalle.id ||
            (!registro.detalleRecepcionId && registro.productoId === detalle.productoId),
        );
        if (
          !temperatura ||
          temperatura.temperatura === null ||
          temperatura.temperatura === undefined
        ) {
          throw new RecepcionError(
            `Falta registrar la temperatura del producto ${detalle.producto?.nombre || index + 1}`,
          );
        }
      }
    }
    const detallesRecibidos = detalles.filter((detalle) => !detalleIdsRechazados.has(detalle.id));
    if (detallesRecibidos.length === 0) {
      await recepcion.update({ estado: 'RECHAZADA', tieneNovedades: true }, { transaction });
      return { recepcion, movimiento: null, movimientos: [], recepcionParcial: false };
    }

    const bodegasIds = [...new Set(detallesRecibidos.map((d) => d.bodegaId))];
    if (bodegasIds.some((id) => !id))
      throw new RecepcionError('Cada producto recibido debe tener una bodega');
    const bodegas = await models.Bodega.findAll({
      where: { id: bodegasIds, estado: true },
      transaction,
      lock: transaction.LOCK.SHARE,
    });
    if (bodegas.length !== bodegasIds.length)
      throw new RecepcionError('Una bodega de destino no existe o está inactiva');
    const movimientos = [];
    for (const bodegaId of bodegasIds) {
      const numeroDocumento = await siguienteNumero(
        'movimientos_en_numero_seq',
        'EN',
        transaction,
        database,
      );
      const movimiento = await models.MovimientoInventario.create(
        {
          tipoDocumento: 'EN',
          numeroDocumento,
          fecha: new Date(),
          bodegaId,
          estado: 'APLICADO',
          origen: 'RECEPCION',
          origenId: recepcion.id,
          usuarioId,
          observaciones: `Entrada generada por la recepción ${recepcion.numero} · Factura ${recepcion.factura}`,
        },
        { transaction },
      );
      await models.DetalleMovimiento.bulkCreate(
        detallesRecibidos
          .filter((d) => d.bodegaId === bodegaId)
          .map((detalle) => ({
            movimientoInventarioId: movimiento.id,
            productoId: detalle.productoId,
            unidadMedidaId: detalle.unidadMedidaId,
            cantidad: detalle.cantidadRecibida,
            lote: detalle.loteProveedor,
            loteProveedor: detalle.loteProveedor,
            fechaVencimiento: detalle.fechaVencimiento,
            costoUnitario: detalle.costoUnitario,
            costoTotal: calcularCostoTotal(detalle.cantidadRecibida, detalle.costoUnitario),
            observaciones: detalle.observaciones,
          })),
        { transaction },
      );
      movimientos.push(movimiento);
    }

    await recepcion.update(
      {
        estado: 'TERMINADA',
        tieneNovedades: accionesMejora.length > 0,
      },
      { transaction },
    );
    return {
      recepcion,
      movimiento: movimientos.length === 1 ? movimientos[0] : null,
      movimientos,
      recepcionParcial: detallesRecibidos.length < detalles.length,
    };
  });

module.exports = {
  RecepcionError,
  limpiarTexto,
  calcularCostoTotal,
  recepcionEsEditable,
  siguienteNumero,
  validarDetalles,
  validarVerificacionFinal,
  finalizarRecepcion,
};
