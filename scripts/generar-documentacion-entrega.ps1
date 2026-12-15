$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
$outputDir = Join-Path $projectRoot 'output\documentacion'
$qaDir = Join-Path $outputDir 'qa-pages'
$docxPath = Join-Path $outputDir 'Manual-de-entrega-Bombones-El-Principe.docx'
$pdfPath = Join-Path $qaDir 'Manual-de-entrega-Bombones-El-Principe.pdf'
New-Item -ItemType Directory -Force -Path $outputDir, $qaDir | Out-Null

$word = $null
$doc = $null

function Add-Paragraph {
    param(
        [string]$Text = '',
        [string]$Style = 'Normal',
        [int]$Align = 0,
        [bool]$Bold = $false,
        [bool]$KeepWithNext = $false,
        [int]$SpaceAfter = 7,
        [int]$SpaceBefore = 0
    )
    $p = $script:doc.Content.Paragraphs.Add()
    $p.Range.Text = $Text
    $styleId = switch ($Style) {
        'Normal' { -1 }
        'Heading 1' { -2 }
        'Heading 2' { -3 }
        'Heading 3' { -4 }
        'Title' { -63 }
        'Subtitle' { -75 }
        default { -1 }
    }
    try { $p.Range.Style = $styleId } catch { }
    $p.Alignment = $Align
    $p.Range.Bold = [int]$Bold
    $p.Format.SpaceAfter = $SpaceAfter
    $p.Format.SpaceBefore = $SpaceBefore
    $p.Format.KeepWithNext = if ($KeepWithNext) { -1 } else { 0 }
    $p.Range.InsertParagraphAfter()
    return $p
}

function Add-Bullet {
    param([string]$Text, [int]$Level = 1)
    $p = Add-Paragraph -Text $Text -SpaceAfter 3
    $p.Range.ListFormat.ApplyBulletDefault()
    if ($Level -gt 1) { $p.Range.ListFormat.ListIndent() }
}

function Add-Numbered {
    param([string]$Text)
    $p = Add-Paragraph -Text $Text -SpaceAfter 4
    $p.Range.ListFormat.ApplyNumberDefault()
}

function Add-Table {
    param([string[]]$Headers, [object[][]]$Rows, [double[]]$Widths)
    $range = $script:doc.Content
    $range.Collapse(0)
    $table = $script:doc.Tables.Add($range, $Rows.Count + 1, $Headers.Count)
    $table.AllowAutoFit = $false
    $table.Borders.Enable = 1
    $table.Rows.Item(1).HeadingFormat = -1
    for ($c = 1; $c -le $Headers.Count; $c++) {
        $cell = $table.Cell(1, $c)
        $cell.Range.Text = $Headers[$c - 1]
        $cell.Range.Bold = 1
        $cell.Range.Font.Color = 16777215
        $cell.Shading.BackgroundPatternColor = 8404992
        if ($Widths -and $Widths.Count -ge $c) { $cell.Width = $Widths[$c - 1] }
    }
    for ($r = 0; $r -lt $Rows.Count; $r++) {
        for ($c = 0; $c -lt $Headers.Count; $c++) {
            $cell = $table.Cell($r + 2, $c + 1)
            $cell.Range.Text = [string]$Rows[$r][$c]
            $cell.VerticalAlignment = 1
            if (($r % 2) -eq 1) { $cell.Shading.BackgroundPatternColor = 16119285 }
            if ($Widths -and $Widths.Count -gt $c) { $cell.Width = $Widths[$c] }
        }
    }
    $table.Range.Font.Name = 'Aptos'
    $table.Range.Font.Size = 9
    $table.Range.ParagraphFormat.SpaceAfter = 2
    $table.Range.ParagraphFormat.SpaceBefore = 1
    $table.Range.Cells.SetWidth(($Widths | Measure-Object -Sum).Sum / $Headers.Count, 1) | Out-Null
    if ($Widths) {
        for ($c = 1; $c -le $Widths.Count; $c++) { $table.Columns.Item($c).Width = $Widths[$c - 1] }
    }
    $after = $script:doc.Content.Paragraphs.Add()
    $after.Range.Text = ''
    $after.Format.SpaceAfter = 8
    $after.Range.InsertParagraphAfter()
    return $table
}

function Add-PageBreak {
    $r = $script:doc.Content
    $r.Collapse(0)
    $r.InsertBreak(7)
}

function Add-Heading {
    param([string]$Text, [int]$Level = 1)
    $style = if ($Level -eq 1) { 'Heading 1' } elseif ($Level -eq 2) { 'Heading 2' } else { 'Heading 3' }
    Add-Paragraph -Text $Text -Style $style -KeepWithNext $true -SpaceBefore 10 -SpaceAfter 5 | Out-Null
}

try {
    $word = New-Object -ComObject Word.Application
    $word.Visible = $false
    $word.DisplayAlerts = 0
    $word.ScreenUpdating = $false
    $doc = $word.Documents.Add()

    $section = $doc.Sections.Item(1)
    $section.PageSetup.TopMargin = $word.CentimetersToPoints(2.2)
    $section.PageSetup.BottomMargin = $word.CentimetersToPoints(2.0)
    $section.PageSetup.LeftMargin = $word.CentimetersToPoints(2.4)
    $section.PageSetup.RightMargin = $word.CentimetersToPoints(2.2)

    $normal = $doc.Styles.Item(-1)
    $normal.Font.Name = 'Aptos'
    $normal.Font.Size = 10.5
    $normal.Font.Color = 0
    $normal.ParagraphFormat.LineSpacingRule = 1
    $normal.ParagraphFormat.SpaceAfter = 7

    foreach ($styleId in @(-63,-75,-2,-3,-4)) {
        $s = $doc.Styles.Item($styleId)
        $s.Font.Name = 'Aptos Display'
        $s.Font.Color = 0
    }
    $doc.Styles.Item(-63).Font.Size = 30
    $doc.Styles.Item(-63).Font.Bold = 1
    $doc.Styles.Item(-75).Font.Size = 15
    $doc.Styles.Item(-2).Font.Size = 18
    $doc.Styles.Item(-2).Font.Bold = 1
    $doc.Styles.Item(-3).Font.Size = 13
    $doc.Styles.Item(-3).Font.Bold = 1
    $doc.Styles.Item(-4).Font.Size = 11
    $doc.Styles.Item(-4).Font.Bold = 1

    # Header and footer
    $header = $section.Headers.Item(1).Range
    $header.Text = 'Bombones El Principe   Manual de entrega del sistema'
    $header.Font.Name = 'Aptos'
    $header.Font.Size = 8
    $header.Font.Color = 8421504
    $header.ParagraphFormat.Alignment = 2
    $footer = $section.Footers.Item(1).Range
    $footer.Text = 'Documento de entrega   '
    $footer.Font.Name = 'Aptos'
    $footer.Font.Size = 8
    $footer.Font.Color = 8421504
    $footer.ParagraphFormat.Alignment = 1
    $footer.Collapse(0)
    $section.Footers.Item(1).Range.Fields.Add($footer, -1, 'PAGE', $true) | Out-Null

    # Portada
    for ($i = 0; $i -lt 5; $i++) { Add-Paragraph -Text '' -SpaceAfter 10 | Out-Null }
    Add-Paragraph -Text 'Manual de entrega del sistema' -Style 'Title' -Align 1 -SpaceAfter 18 | Out-Null
    Add-Paragraph -Text 'Plataforma de gestion operativa de Bombones El Principe' -Style 'Subtitle' -Align 1 -SpaceAfter 28 | Out-Null
    Add-Paragraph -Text 'Documentacion funcional tecnica y operativa' -Align 1 -Bold $true -SpaceAfter 10 | Out-Null
    Add-Paragraph -Text 'Version del documento 1.0' -Align 1 -SpaceAfter 5 | Out-Null
    Add-Paragraph -Text 'Fecha de entrega 26 de octubre de 2026' -Align 1 -SpaceAfter 5 | Out-Null
    Add-Paragraph -Text 'Entregable correspondiente al backend API' -Align 1 -SpaceAfter 40 | Out-Null
    Add-Paragraph -Text 'Este documento presenta el alcance implementado, la arquitectura, los modulos, los controles de seguridad, la instalacion y las pautas de operacion y mantenimiento del sistema.' -Align 1 -SpaceAfter 12 | Out-Null
    Add-PageBreak

    Add-Heading 'Control del documento' 1
    Add-Table @('Campo','Detalle') @(
        @('Nombre','Manual de entrega del sistema Bombones El Principe'),
        @('Tipo de documento','Manual funcional tecnico y operativo'),
        @('Version','1.0'),
        @('Fecha','26 de octubre de 2026'),
        @('Componente documentado','Backend API'),
        @('Tecnologia principal','Node.js Express PostgreSQL y Sequelize'),
        @('Audiencia','Cliente administrador usuarios clave soporte y equipo tecnico')
    ) @(125,325) | Out-Null
    Add-Heading 'Objetivo' 2
    Add-Paragraph 'Entregar una referencia integral para comprender que resuelve el sistema, como se organizan sus procesos, que controles aplica y como debe instalarse, operarse y mantenerse. El documento permite al cliente recibir el componente backend con una base clara para administracion, soporte y continuidad.' | Out-Null
    Add-Heading 'Alcance y limites' 2
    Add-Paragraph 'El alcance comprobado corresponde al repositorio backend-api. Incluye servicios REST, persistencia, reglas de negocio, autenticacion, autorizacion, archivos, reportes y eventos en tiempo real. Las pantallas y los recorridos visuales del frontend no forman parte de este repositorio y deben documentarse por separado si se requiere un manual de usuario con capturas.' | Out-Null
    Add-Heading 'Resumen de la entrega' 2
    Add-Bullet 'API REST modular para administrar seguridad, maestros, recepcion, calidad, inventario, produccion, ventas y trazabilidad.'
    Add-Bullet 'Base de datos PostgreSQL administrada mediante modelos, asociaciones, migraciones y datos iniciales de Sequelize.'
    Add-Bullet 'Autenticacion JWT, tokens de renovacion, roles, permisos granulares y menus dinamicos.'
    Add-Bullet 'Documentacion interactiva Swagger, colecciones Postman y pruebas automatizadas o de integracion incluidas en el repositorio.'
    Add-Bullet 'Exportacion de informacion a Excel y PDF, carga controlada de evidencias y documentos, y notificaciones mediante Socket.IO.'

    Add-PageBreak
    Add-Heading 'Contenido' 1
    $tocRange = $doc.Content
    $tocRange.Collapse(0)
    $doc.TablesOfContents.Add($tocRange, $true, 1, 3) | Out-Null
    Add-PageBreak

    Add-Heading '1 Vision general del sistema' 1
    Add-Paragraph 'La plataforma centraliza operaciones relevantes para la fabricacion y comercializacion de productos de Bombones El Principe. Su nucleo conecta la recepcion de insumos, el control de inventario, la formulacion y ejecucion de produccion, los controles de calidad, los pedidos de venta y la consulta de trazabilidad por lote.' | Out-Null
    Add-Heading '1.1 Capacidades principales' 2
    Add-Table @('Area','Capacidad entregada','Resultado esperado') @(
        @('Seguridad','Usuarios cargos roles permisos menus y autenticacion','Acceso controlado segun responsabilidades'),
        @('Terceros','Clientes proveedores y terceros unificados','Datos maestros consistentes y reutilizables'),
        @('Recepcion','Registro de recepciones vehiculos productos temperaturas condiciones y resultados','Ingreso documentado de materias primas e insumos'),
        @('Calidad','Formatos versionados inspecciones reglas desviaciones y acciones correctivas','Evidencia y seguimiento de conformidad'),
        @('Inventario','Bodegas existencias lotes movimientos conteos ajustes traslados y bloqueos','Control de disponibilidad y trazabilidad'),
        @('Produccion','Formulas simulaciones ordenes consumos resultados mermas y cierre','Transformacion controlada de materias primas'),
        @('Ventas','Pedidos seleccion de lotes confirmacion despacho y cancelacion','Salida comercial respaldada por inventario'),
        @('Trazabilidad','Consulta integral y reporte PDF por lote','Seguimiento del origen movimientos y destino')
    ) @(75,190,185) | Out-Null
    Add-Heading '1.2 Usuarios previstos' 2
    Add-Bullet 'Administrador del sistema para usuarios roles permisos menus y configuracion general.'
    Add-Bullet 'Personal de recepcion y bodega para ingreso de mercancia movimientos conteos bloqueos y despachos.'
    Add-Bullet 'Responsables de calidad para formatos programaciones inspecciones desviaciones evidencias y acciones correctivas.'
    Add-Bullet 'Equipo de produccion para formulas ordenes simulaciones consumos controles resultados mermas y cierres.'
    Add-Bullet 'Personal comercial o de ventas para clientes pedidos confirmaciones y cancelaciones.'
    Add-Bullet 'Auditoria supervision y gerencia para consultas informes y trazabilidad.'

    Add-Heading '2 Arquitectura de la solucion' 1
    Add-Paragraph 'El backend sigue una arquitectura modular por capas. Las rutas reciben solicitudes HTTP, ejecutan autenticacion autorizacion y validaciones, delegan la logica a controladores y servicios, y persisten datos mediante modelos Sequelize sobre PostgreSQL. Los errores se procesan de forma centralizada y las respuestas se exponen como JSON.' | Out-Null
    Add-Table @('Capa','Responsabilidad','Ubicacion') @(
        @('Entrada HTTP','Servidor Express rutas Swagger y healthcheck','app.js routes swagger.js'),
        @('Seguridad transversal','JWT permisos roles rate limiting y cabeceras seguras','middleware utils'),
        @('Validacion','Reglas de entrada y normalizacion','validators'),
        @('Aplicacion','Coordinacion de casos de uso HTTP','controllers'),
        @('Dominio y servicios','Reglas de negocio transacciones reportes y archivos','services'),
        @('Persistencia','Modelos relaciones migraciones y datos iniciales','models database'),
        @('Tiempo real','Canal de eventos Socket.IO','sockets'),
        @('Verificacion','Pruebas y scripts de auditoria','tests scripts postman')
    ) @(105,220,125) | Out-Null
    Add-Heading '2.1 Tecnologias' 2
    Add-Table @('Componente','Tecnologia','Uso') @(
        @('Runtime','Node.js 18 o superior','Ejecucion del servidor'),
        @('API','Express 4','Rutas middleware y respuestas HTTP'),
        @('Base de datos','PostgreSQL 13 o superior','Persistencia transaccional'),
        @('ORM','Sequelize 6','Modelos asociaciones migraciones y consultas'),
        @('Seguridad','JWT bcrypt Helmet CORS rate limit','Autenticacion proteccion y control de acceso'),
        @('Documentos','PDFKit ExcelJS Multer','Reportes exportaciones y carga de archivos'),
        @('Tiempo real','Socket.IO','Notificaciones a clientes conectados'),
        @('API docs','OpenAPI 3 Swagger UI','Consulta interactiva de endpoints')
    ) @(105,135,210) | Out-Null
    Add-Heading '2.2 Flujo general de una solicitud' 2
    Add-Numbered 'El cliente invoca una ruta bajo el prefijo /api.'
    Add-Numbered 'El servidor aplica cabeceras de seguridad CORS limites de solicitudes y parseo del cuerpo.'
    Add-Numbered 'Las rutas protegidas validan el token JWT y el permiso requerido.'
    Add-Numbered 'Los validadores rechazan datos incompletos o inconsistentes con respuesta controlada.'
    Add-Numbered 'El controlador o servicio ejecuta la regla de negocio y la transaccion de base de datos.'
    Add-Numbered 'La API responde en JSON o entrega un archivo cuando corresponde.'

    Add-Heading '3 Seguridad y administracion de acceso' 1
    Add-Heading '3.1 Autenticacion' 2
    Add-Paragraph 'El inicio de sesion entrega token de acceso y token de renovacion. El token de acceso se envia como Bearer token en la cabecera Authorization. El perfil autenticado permite consultar la identidad y la autorizacion vigente. La ruta de login tiene un limitador especifico para reducir intentos abusivos.' | Out-Null
    Add-Table @('Operacion','Ruta','Proposito') @(
        @('Inicio de sesion','POST /api/auth/login','Valida credenciales y entrega sesion permisos y menus'),
        @('Renovacion','POST /api/auth/refresh','Renueva tokens segun la configuracion vigente'),
        @('Perfil','GET /api/auth/perfil','Retorna informacion del usuario autenticado')
    ) @(110,150,210) | Out-Null
    Add-Heading '3.2 Autorizacion' 2
    Add-Paragraph 'Los permisos se verifican por operacion y modulo. Existen permisos para ver crear editar eliminar y ejecutar acciones especiales como confirmar salidas de materia prima congelar o liberar lotes cerrar produccion o confirmar pedidos. Los menus dinamicos se relacionan con roles para presentar al usuario solo las opciones autorizadas.' | Out-Null
    Add-Heading '3.3 Controles complementarios' 2
    Add-Bullet 'Hash de contrasenas con bcrypt.'
    Add-Bullet 'Helmet para cabeceras HTTP seguras.'
    Add-Bullet 'CORS para controlar el consumo desde aplicaciones cliente.'
    Add-Bullet 'Limitacion general de solicitudes y limitacion reforzada en autenticacion.'
    Add-Bullet 'Validacion de datos con express-validator y manejo centralizado de errores.'
    Add-Bullet 'Secretos y credenciales configurables mediante variables de entorno.'
    Add-Paragraph 'Recomendacion de entrega: cambiar las credenciales iniciales y todos los secretos JWT antes de habilitar el sistema en un entorno productivo.' -Bold $true | Out-Null

    Add-Heading '4 Modulo de maestros y terceros' 1
    Add-Paragraph 'Los maestros suministran informacion reutilizable para los procesos operativos. Incluyen cargos, usuarios, roles, permisos, menus, unidades de medida, productos, materias primas, categorias, condiciones termicas, familias carnicas, lugares y areas, bodegas, vehiculos y terceros.' | Out-Null
    Add-Heading '4.1 Terceros clientes y proveedores' 2
    Add-Paragraph 'El sistema implementa una estructura unificada de terceros con roles de cliente y proveedor. Esto evita duplicar identidades cuando una misma persona o empresa cumple mas de una funcion. Se soportan operaciones de consulta, creacion, actualizacion, eliminacion logica o controlada y carga de informacion multipart cuando aplica.' | Out-Null
    Add-Heading '4.2 Productos y materias primas' 2
    Add-Bullet 'Clasificacion por categoria y tipo de producto.'
    Add-Bullet 'Codigos automaticos y asociaciones con unidad de medida.'
    Add-Bullet 'Condiciones termicas para validar recepcion y almacenamiento.'
    Add-Bullet 'Familias de materias primas carnicas para formulas y sustituciones controladas.'
    Add-Bullet 'Relacion con configuraciones de stock formulas inventario recepciones produccion y ventas.'
    Add-Heading '4.3 Bodegas y ubicaciones' 2
    Add-Paragraph 'Las bodegas participan en recepciones movimientos inventario simulaciones de produccion resultados y despachos. Los lugares o areas complementan la ubicacion operativa y los lugares de inspeccion de calidad admiten jerarquia y categorizacion.' | Out-Null

    Add-Heading '5 Modulo de recepcion' 1
    Add-Paragraph 'El modulo registra y verifica el ingreso fisico de productos o materias primas. Consolida proveedor, bodega, lugar, responsable, vehiculos, detalles recibidos, costos, temperaturas, condiciones ambientales, verificaciones, resultados y acciones de mejora.' | Out-Null
    Add-Heading '5.1 Flujo funcional' 2
    Add-Numbered 'Seleccionar o registrar el proveedor y los datos maestros requeridos.'
    Add-Numbered 'Crear la recepcion con bodega lugar fecha y responsable.'
    Add-Numbered 'Asociar uno o varios vehiculos incluyendo vehiculos ocasionales cuando corresponda.'
    Add-Numbered 'Agregar detalles de productos cantidades unidades lotes costos y fechas.'
    Add-Numbered 'Registrar temperaturas por detalle y evaluar las condiciones termicas configuradas.'
    Add-Numbered 'Completar condiciones ambientales y la verificacion de recepcion.'
    Add-Numbered 'Registrar el resultado y las acciones de mejora ante desviaciones.'
    Add-Numbered 'Finalizar la recepcion para generar o vincular el movimiento de inventario.'
    Add-Heading '5.2 Informacion controlada' 2
    Add-Table @('Grupo','Ejemplos de informacion') @(
        @('Cabecera','Proveedor bodega lugar responsable estado fecha y observaciones'),
        @('Detalle','Producto cantidad unidad lote costo unitario vencimiento y condiciones'),
        @('Transporte','Vehiculo proveedor conductor placa y datos ocasionales'),
        @('Control','Temperaturas condiciones ambientales y verificaciones'),
        @('Resultado','Aceptacion rechazo observaciones y acciones de mejora'),
        @('Inventario','Movimiento de entrada asociado y trazabilidad posterior')
    ) @(120,330) | Out-Null

    Add-Heading '6 Modulo de calidad' 1
    Add-Paragraph 'El modulo de calidad permite construir formatos versionados, programar inspecciones, capturar respuestas, evaluar reglas, generar desviaciones y gestionar acciones correctivas con responsables, tareas, seguimientos, aprobaciones y evidencias.' | Out-Null
    Add-Heading '6.1 Configuracion' 2
    Add-Bullet 'Programas de calidad y archivos asociados.'
    Add-Bullet 'Tipos de inspeccion tipos de campo unidades de medida y niveles de severidad.'
    Add-Bullet 'Categorias y lugares de inspeccion con jerarquia.'
    Add-Bullet 'Categorias elementos criterios y checklists reutilizables.'
    Add-Bullet 'Parametros de calidad rangos precision obligatoriedad y bloqueo al guardar.'
    Add-Bullet 'Tipos de accion y configuracion de campos dinamicos para acciones correctivas.'
    Add-Heading '6.2 Formatos y versiones' 2
    Add-Paragraph 'Los formatos contienen versiones secciones campos opciones y listas de verificacion. La publicacion activa una version y vuelve obsoleta la anterior, preservando la inmutabilidad del formato utilizado en inspecciones historicas. Los formatos operativos exponen solamente versiones publicadas.' | Out-Null
    Add-Heading '6.3 Inspecciones y reglas' 2
    Add-Paragraph 'Las inspecciones pueden crearse desde programaciones o vincularse con produccion. Las respuestas admiten valores numericos, texto, opciones y checklists. El motor de reglas evalua condiciones por parametro y puede clasificar resultados, generar mensajes, desviaciones o acciones configuradas.' | Out-Null
    Add-Heading '6.4 Desviaciones y acciones correctivas' 2
    Add-Table @('Elemento','Capacidad') @(
        @('Desviacion','Registro del incumplimiento severidad estado origen y responsables'),
        @('Accion correctiva','Asignacion inicio ejecucion cierre y observacion final'),
        @('Campos dinamicos','Datos requeridos segun criterio parametro o tipo de accion'),
        @('Tareas','Actividades responsables estado y seguimiento'),
        @('Aprobadores','Definicion y gestion de responsables de aprobacion'),
        @('Evidencias','Carga y descarga de JPG JPEG PNG o PDF'),
        @('Seguimientos','Nuevas mediciones descripciones resultados y unidades')
    ) @(130,320) | Out-Null
    Add-Heading '6.5 Programacion y tablero' 2
    Add-Paragraph 'Las programaciones definen vigencia hora y dias de ejecucion. El sistema consulta pendientes por fecha y controla cierres diarios. El tablero de calidad resume indicadores y estados para seguimiento operativo.' | Out-Null

    Add-Heading '7 Modulo de inventario' 1
    Add-Paragraph 'El inventario administra existencias por producto bodega lote y documento de origen. Registra operaciones y movimientos auditables y aplica bloqueos para impedir que lotes no disponibles participen en consumos o despachos.' | Out-Null
    Add-Heading '7.1 Consultas y reportes' 2
    Add-Bullet 'Catalogos de apoyo para productos bodegas unidades y tipos de documento.'
    Add-Bullet 'Existencias consolidadas y detalle por lote o movimiento.'
    Add-Bullet 'Kardex e historial de movimientos.'
    Add-Bullet 'Configuraciones de stock minimo maximo u otros umbrales operativos.'
    Add-Bullet 'Informes y exportaciones mediante ExcelJS.'
    Add-Heading '7.2 Operaciones' 2
    Add-Table @('Operacion','Descripcion','Control relevante') @(
        @('Entrada','Incrementa existencias por recepcion u otro documento','Origen lote unidad y bodega'),
        @('Salida','Disminuye existencias por consumo despacho u otra causa','Disponibilidad y lote'),
        @('Ajuste','Corrige diferencias justificadas','Permiso especial y auditoria'),
        @('Conteo fisico','Registra conteos y consolida diferencias','Separacion entre conteo y ajuste'),
        @('Traslado','Mueve existencias entre bodegas','Origen destino y trazabilidad'),
        @('Bloqueo','Congela disponibilidad de un lote','Motivo usuario estado e historial'),
        @('Liberacion','Restituye disponibilidad del lote','Permiso y registro de auditoria')
    ) @(85,205,160) | Out-Null
    Add-Heading '7.3 Auditoria y concurrencia' 2
    Add-Paragraph 'Las operaciones agrupan lineas y movimientos y conservan eventos de auditoria. Los servicios usan transacciones y bloqueos de datos cuando el caso lo requiere para reducir inconsistencias por operaciones simultaneas.' | Out-Null

    Add-Heading '8 Modulo de produccion' 1
    Add-Paragraph 'Produccion conecta formulas de productos, disponibilidad de materias primas, ordenes, simulaciones de lotes, solicitudes de movimiento, controles en proceso, resultados, mermas y cierre.' | Out-Null
    Add-Heading '8.1 Formulas y conversiones' 2
    Add-Paragraph 'Las formulas asocian un producto terminado con componentes, cantidades, unidades y posibles familias de materia prima. Las conversiones de unidad permiten calcular necesidades comparables y soportar la simulacion de consumo.' | Out-Null
    Add-Heading '8.2 Ordenes y simulacion' 2
    Add-Numbered 'Crear o actualizar la orden de produccion con el producto y la cantidad objetivo.'
    Add-Numbered 'Simular requerimientos segun la formula y las conversiones vigentes.'
    Add-Numbered 'Seleccionar lotes disponibles por producto bodega y criterios operativos.'
    Add-Numbered 'Confirmar la salida de materia prima y vincular el movimiento de inventario.'
    Add-Numbered 'Registrar avances parciales sin perder el acumulado de la orden.'
    Add-Numbered 'Registrar controles resultados productos obtenidos y mermas.'
    Add-Numbered 'Cerrar o cancelar la orden segun permisos y condiciones del proceso.'
    Add-Heading '8.3 Control de produccion' 2
    Add-Table @('Componente','Funcion') @(
        @('Solicitudes de materia prima','Solicitan consultan y confirman movimientos asociados a la orden'),
        @('Resultados parciales','Permiten registrar producto elaborado en varias entregas'),
        @('Reportes de produccion','Consolidan ejecucion y datos operativos'),
        @('Mermas','Registran cantidad unidad producto motivo usuario y observacion'),
        @('Calidad en produccion','Vincula formatos e inspecciones con orden y producto'),
        @('Cierre','Valida el estado final y consolida los movimientos relacionados')
    ) @(135,315) | Out-Null

    Add-Heading '9 Modulo de ventas' 1
    Add-Paragraph 'Ventas administra pedidos asociados a clientes y productos. Consulta disponibilidad, permite crear y editar pedidos, selecciona lotes para atender las cantidades, confirma la operacion, ejecuta el despacho y soporta cancelacion controlada.' | Out-Null
    Add-Heading '9.1 Estados y operaciones' 2
    Add-Bullet 'Consulta de clientes habilitados y productos disponibles.'
    Add-Bullet 'Creacion de pedido con detalle de productos y cantidades.'
    Add-Bullet 'Edicion antes de las restricciones impuestas por el estado.'
    Add-Bullet 'Confirmacion del pedido mediante permiso especifico.'
    Add-Bullet 'Seleccion automatica o dirigida de lotes disponibles.'
    Add-Bullet 'Despacho con afectacion del inventario y trazabilidad del movimiento.'
    Add-Bullet 'Cancelacion segun estado y permiso, protegiendo operaciones ya aplicadas.'

    Add-Heading '10 Trazabilidad' 1
    Add-Paragraph 'El informe de trazabilidad consulta lotes y reconstruye informacion relacionada con recepcion, movimientos de inventario, bloqueos, produccion, calidad y despacho. Puede consultarse como JSON para integracion o descargarse como PDF para entrega y archivo.' | Out-Null
    Add-Table @('Operacion','Ruta','Salida') @(
        @('Listado de lotes','GET /api/trazabilidad/lotes','Consulta paginada o filtrada'),
        @('Opciones de filtro','GET /api/trazabilidad/lotes/filtros','Catalogos para busqueda'),
        @('Detalle integral','GET /api/trazabilidad/lotes/{lote}','Informe estructurado JSON'),
        @('Documento','GET /api/trazabilidad/lotes/{lote}/pdf','Reporte PDF descargable')
    ) @(110,190,150) | Out-Null
    Add-Paragraph 'El acceso a trazabilidad requiere autenticacion y el permiso de consulta de control de produccion definido en las rutas vigentes.' | Out-Null

    Add-Heading '11 API e integraciones' 1
    Add-Heading '11.1 Convenciones' 2
    Add-Bullet 'URL base predeterminada local: http://localhost:3000/api.'
    Add-Bullet 'Formato de intercambio: JSON salvo cargas multipart y descargas de archivos.'
    Add-Bullet 'Autorizacion: Authorization Bearer seguido del token JWT.'
    Add-Bullet 'Documentacion interactiva: http://localhost:3000/api/docs.'
    Add-Bullet 'Healthcheck: GET / con mensaje de estado y enlace a Swagger.'
    Add-Bullet 'Errores no controlados por una ruta: respuesta 404 para recurso no encontrado y middleware central para excepciones.'
    Add-Heading '11.2 Familias de endpoints' 2
    Add-Table @('Prefijo','Modulo o recurso') @(
        @('/api/auth','Autenticacion y perfil'),
        @('/api/usuarios /roles /permisos /menus /cargos','Administracion de acceso'),
        @('/api/terceros /clientes /proveedores','Terceros comerciales'),
        @('/api/productos /materias-primas /categoria-producto','Catalogo de productos'),
        @('/api/unidad-medida /lugar-area /vehiculos /bodegas','Maestros operativos'),
        @('/api/recepciones','Recepcion y subrecursos asociados'),
        @('/api/calidad','Configuracion ejecucion y seguimiento de calidad'),
        @('/api/reglas','Reglas condiciones y acciones de calidad'),
        @('/api/inventario','Consultas operaciones bloqueos e informes'),
        @('/api/produccion','Formulas ordenes solicitudes controles resultados y mermas'),
        @('/api/ventas/pedidos','Pedidos confirmacion despacho y cancelacion'),
        @('/api/trazabilidad','Informes de lotes y PDF')
    ) @(250,200) | Out-Null
    Add-Heading '11.3 Recursos para pruebas de integracion' 2
    Add-Paragraph 'El repositorio incluye colecciones Postman para la API general, checklists de calidad, programacion y ejecucion de calidad y un flujo de temperatura de cava. La coleccion BackendAPI usa una variable baseUrl y puede guardar automaticamente el token despues del login.' | Out-Null

    Add-Heading '12 Instalacion y configuracion' 1
    Add-Heading '12.1 Requisitos' 2
    Add-Bullet 'Node.js LTS version 18 o superior.'
    Add-Bullet 'PostgreSQL version 13 o superior.'
    Add-Bullet 'Usuario de base de datos con permisos sobre el esquema del aplicativo.'
    Add-Bullet 'Directorio persistente y escribible para evidencias y documentos.'
    Add-Bullet 'Certificado TLS y proxy inverso para exposicion segura en produccion.'
    Add-Heading '12.2 Variables de entorno' 2
    Add-Table @('Variable','Proposito','Recomendacion') @(
        @('PORT','Puerto HTTP del servicio','Definir segun la plataforma'),
        @('NODE_ENV','Modo de ejecucion','Usar production en produccion'),
        @('JWT_SECRET','Firma del token de acceso','Valor largo unico y secreto'),
        @('JWT_EXPIRES','Vigencia del token de acceso','Ajustar a la politica del cliente'),
        @('JWT_REFRESH_SECRET','Firma del token de renovacion','Diferente de JWT_SECRET'),
        @('JWT_REFRESH_EXPIRES','Vigencia del refresh token','Ajustar a la politica del cliente'),
        @('DB_HOST DB_PORT','Ubicacion de PostgreSQL','Usar red privada cuando sea posible'),
        @('DB_NAME DB_USER DB_PASSWORD','Credenciales de base de datos','Cuenta dedicada y minimo privilegio'),
        @('DB_DIALECT','Motor de base de datos','postgres'),
        @('PGSSLMODE','Modo SSL de PostgreSQL','require o politica mas estricta'),
        @('PGCHANNELBINDING','Proteccion de canal PostgreSQL','require cuando el servidor lo soporte'),
        @('CALIDAD_EVIDENCIAS_DIR','Ruta de evidencias','Volumen persistente fuera del codigo'),
        @('CALIDAD_EVIDENCIAS_MAX_MB','Tamano maximo por evidencia','Definir segun capacidad y politica')
    ) @(140,160,150) | Out-Null
    Add-Heading '12.3 Procedimiento de instalacion' 2
    Add-Numbered 'Crear la base de datos y el usuario de servicio en PostgreSQL.'
    Add-Numbered 'Copiar .env.example como .env y reemplazar todos los valores de ejemplo.'
    Add-Numbered 'Instalar dependencias reproducibles con npm ci.'
    Add-Numbered 'Ejecutar npm run migrate para aplicar el esquema.'
    Add-Numbered 'Ejecutar npm run seed solo cuando corresponda al plan de despliegue inicial.'
    Add-Numbered 'Cambiar inmediatamente la contrasena del usuario administrador inicial si fue creado por los seeders.'
    Add-Numbered 'Iniciar con npm run start o con un gestor de procesos como PM2 o systemd.'
    Add-Numbered 'Verificar el healthcheck y Swagger antes de habilitar el consumo desde el frontend.'

    Add-Heading '13 Operacion y mantenimiento' 1
    Add-Heading '13.1 Comandos disponibles' 2
    Add-Table @('Comando','Uso') @(
        @('npm run start','Inicia el servidor en modo normal'),
        @('npm run dev','Inicia con recarga mediante nodemon'),
        @('npm run migrate','Aplica migraciones pendientes'),
        @('npm run migrate:undo','Revierte la ultima migracion cuando sea seguro'),
        @('npm run seed','Carga datos iniciales'),
        @('npm run undo','Revierte seeders cuando el entorno lo permite'),
        @('npm run lint','Ejecuta revision estatica'),
        @('npm run audit:calidad','Audita el modulo de calidad'),
        @('npm run test:recepcion','Ejecuta pruebas de recepcion'),
        @('npm run test:clientes','Ejecuta pruebas de clientes'),
        @('npm run test:inventario','Ejecuta pruebas de inventario')
    ) @(175,275) | Out-Null
    Add-Heading '13.2 Respaldos' 2
    Add-Bullet 'Respaldar PostgreSQL con una frecuencia acorde al volumen y al objetivo de recuperacion del cliente.'
    Add-Bullet 'Respaldar el volumen de evidencias y documentos en la misma ventana logica que la base de datos.'
    Add-Bullet 'Probar periodicamente la restauracion en un entorno aislado.'
    Add-Bullet 'Conservar versiones del codigo y registrar la migracion aplicada en cada despliegue.'
    Add-Heading '13.3 Monitoreo recomendado' 2
    Add-Bullet 'Disponibilidad del endpoint raiz y tiempo de respuesta.'
    Add-Bullet 'Uso de CPU memoria almacenamiento y conexiones de base de datos.'
    Add-Bullet 'Errores HTTP 4xx y 5xx y excepciones del proceso Node.js.'
    Add-Bullet 'Crecimiento de tablas movimientos auditoria y almacenamiento de evidencias.'
    Add-Bullet 'Expiracion de certificados y estado de los respaldos.'
    Add-Heading '13.4 Actualizaciones' 2
    Add-Paragraph 'Cada actualizacion debe probarse primero en un entorno no productivo. Antes de desplegar se recomienda respaldar base de datos y archivos, instalar dependencias con el archivo de bloqueo, ejecutar migraciones, correr las pruebas pertinentes y verificar los flujos criticos de recepcion inventario produccion ventas y trazabilidad.' | Out-Null

    Add-Heading '14 Pruebas y aseguramiento de calidad' 1
    Add-Paragraph 'El repositorio contiene pruebas con node:test y PGlite para escenarios de servicios y reglas de negocio, ademas de scripts especializados y colecciones Postman. La presencia de pruebas no reemplaza la validacion funcional del cliente ni las pruebas de aceptacion en un entorno equivalente a produccion.' | Out-Null
    Add-Table @('Cobertura disponible','Archivos o comandos representativos') @(
        @('Recepcion y condiciones termicas','recepcion.service.test.js condiciones-termicas.test.js'),
        @('Clientes y productos','clientes.test.js producto.model.test.js'),
        @('Inventario y bloqueos','inventario-auth inventario-operaciones inventario-bloqueos'),
        @('Produccion','orden-produccion produccion-parcial conversion-unidad'),
        @('Ventas y despacho','pedidos-despacho.test.js'),
        @('Calidad','campos-calculados y scripts de auditoria o fases'),
        @('Trazabilidad','trazabilidad-informe.test.js')
    ) @(170,280) | Out-Null
    Add-Heading '14.1 Criterios minimos de aceptacion' 2
    Add-Bullet 'Un usuario autorizado puede iniciar sesion y recibe menus y permisos correctos.'
    Add-Bullet 'Un usuario sin permiso recibe rechazo en operaciones restringidas.'
    Add-Bullet 'Una recepcion finalizada afecta correctamente el inventario y conserva su origen.'
    Add-Bullet 'Un lote bloqueado no se utiliza en operaciones no permitidas y su historial es consultable.'
    Add-Bullet 'Una orden consume materias primas registra resultados y mermas y puede cerrarse segun reglas.'
    Add-Bullet 'Un pedido confirmado y despachado selecciona lotes disponibles y descuenta inventario.'
    Add-Bullet 'Una inspeccion genera desviaciones y permite gestionar acciones correctivas y evidencias.'
    Add-Bullet 'El informe de trazabilidad reconstruye el recorrido del lote y genera el PDF.'

    Add-Heading '15 Riesgos controles y recomendaciones' 1
    Add-Table @('Riesgo','Control existente','Recomendacion del cliente') @(
        @('Acceso indebido','JWT roles y permisos','Revisar roles trimestralmente y retirar cuentas inactivas'),
        @('Perdida de informacion','Persistencia transaccional','Implantar respaldo cifrado y pruebas de restauracion'),
        @('Secretos expuestos','Variables de entorno','Usar gestor de secretos y nunca versionar .env'),
        @('Archivos no persistentes','Ruta configurable','Montar volumen persistente con antivirus y cuotas'),
        @('Inconsistencia de stock','Transacciones bloqueos y auditoria','Restringir ajustes y conciliar inventario fisico'),
        @('Cambios de esquema','Migraciones Sequelize','Aplicar por canal controlado con respaldo previo'),
        @('Dependencias vulnerables','package-lock.json','Revisar npm audit y actualizar con pruebas'),
        @('Exposicion sin cifrado','Configuracion externa','Publicar solamente detras de HTTPS'),
        @('Falta de evidencia operativa','Logs y registros de auditoria','Centralizar logs y definir retencion')
    ) @(120,150,180) | Out-Null

    Add-Heading '16 Estructura del repositorio' 1
    Add-Table @('Ruta','Contenido') @(
        @('app.js','Punto de entrada configuracion HTTP Swagger rutas errores y sockets'),
        @('controllers','Controladores HTTP por modulo'),
        @('services','Reglas de negocio transacciones archivos informes y procesos'),
        @('models','Modelos Sequelize y asociaciones'),
        @('routes','Definicion de endpoints y permisos'),
        @('validators','Validaciones de entrada'),
        @('middleware','Autenticacion permisos roles validacion errores y rate limit'),
        @('database/migrations','Evolucion versionada del esquema'),
        @('database/seeders','Datos iniciales y catalogos'),
        @('sockets','Inicializacion de Socket.IO'),
        @('postman','Colecciones de pruebas manuales'),
        @('tests','Pruebas automatizadas'),
        @('docs','Documentacion tecnica complementaria'),
        @('scripts','Auditorias y pruebas especializadas'),
        @('utils','JWT respuestas y errores de aplicacion')
    ) @(150,300) | Out-Null

    Add-Heading '17 Entregables y transferencia' 1
    Add-Heading '17.1 Elementos incluidos' 2
    Add-Bullet 'Codigo fuente del backend y archivo package-lock.json.'
    Add-Bullet 'Migraciones y seeders de base de datos.'
    Add-Bullet 'Archivo .env.example sin secretos productivos.'
    Add-Bullet 'Swagger accesible desde el servicio.'
    Add-Bullet 'Colecciones Postman y pruebas disponibles.'
    Add-Bullet 'Documentacion tecnica complementaria incluida en docs.'
    Add-Bullet 'Este manual funcional tecnico y operativo.'
    Add-Heading '17.2 Informacion que debe custodiar el cliente' 2
    Add-Bullet 'Credenciales de infraestructura base de datos correo o servicios externos que se incorporen.'
    Add-Bullet 'Secretos JWT y certificados TLS.'
    Add-Bullet 'Copias de seguridad y politica de retencion.'
    Add-Bullet 'Usuarios administradores y matriz de permisos aprobada.'
    Add-Bullet 'Registro de versiones desplegadas y responsables de soporte.'
    Add-Heading '17.3 Lista de cierre de entrega' 2
    Add-Bullet 'Repositorio entregado y accesible para el cliente.'
    Add-Bullet 'Variables de produccion definidas sin valores de ejemplo.'
    Add-Bullet 'Migraciones aplicadas y respaldos verificados.'
    Add-Bullet 'Administrador inicial protegido con una nueva contrasena.'
    Add-Bullet 'HTTPS healthcheck Swagger y conectividad con PostgreSQL verificados.'
    Add-Bullet 'Pruebas criticas ejecutadas y resultados registrados.'
    Add-Bullet 'Responsables de operacion mantenimiento y escalamiento definidos.'

    Add-Heading '18 Glosario' 1
    Add-Table @('Termino','Definicion') @(
        @('API','Interfaz que permite al frontend u otros sistemas consumir las funciones del backend'),
        @('JWT','Token firmado usado para autenticar solicitudes'),
        @('Rol','Conjunto organizativo asignado a un usuario'),
        @('Permiso','Autorizacion granular para consultar o ejecutar una operacion'),
        @('Lote','Identificador de una partida de producto o materia prima'),
        @('Kardex','Historial cronologico de movimientos de inventario'),
        @('Recepcion','Proceso de ingreso y verificacion de mercancia'),
        @('Formula','Composicion de componentes necesaria para fabricar un producto'),
        @('Orden de produccion','Instruccion controlada para fabricar una cantidad determinada'),
        @('Desviacion','Incumplimiento detectado durante una inspeccion'),
        @('Accion correctiva','Actividad destinada a tratar la causa o efecto de una desviacion'),
        @('Migracion','Cambio versionado del esquema de base de datos'),
        @('Seeder','Carga controlada de datos iniciales o catalogos')
    ) @(130,320) | Out-Null

    Add-Heading '19 Referencias tecnicas del repositorio' 1
    Add-Bullet 'README.md para instalacion basica y comandos.'
    Add-Bullet '.env.example para variables requeridas.'
    Add-Bullet 'swagger.js y /api/docs para el contrato interactivo de la API.'
    Add-Bullet 'docs/TRAZABILIDAD-BACKEND.md para trazabilidad.'
    Add-Bullet 'docs/INVENTARIO-BLOQUEOS.md para congelacion y liberacion de lotes.'
    Add-Bullet 'docs/DESPLIEGUE-USUARIOS-INVENTARIO.md para despliegue relacionado con usuarios e inventario.'
    Add-Bullet 'docs/calidad para matriz CRUD y reglas por parametro.'
    Add-Bullet 'postman para colecciones de integracion y validacion manual.'

    Add-Paragraph -Text 'Fin del documento' -Align 1 -Bold $true -SpaceBefore 18 -SpaceAfter 8 | Out-Null

    # Guardado y exportacion. Word actualiza la tabla al abrir el archivo.
    $doc.SaveAs2($docxPath, 16)
    $doc.ExportAsFixedFormat($pdfPath, 17)
    $pageCount = $doc.ComputeStatistics(2)
    Write-Output "DOCX=$docxPath"
    Write-Output "PDF=$pdfPath"
    Write-Output "PAGES=$pageCount"
}
finally {
    if ($doc) { $doc.Close($false) }
    if ($word) { $word.Quit() }
    if ($doc) { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($doc) | Out-Null }
    if ($word) { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null }
    [GC]::Collect()
    [GC]::WaitForPendingFinalizers()
}
