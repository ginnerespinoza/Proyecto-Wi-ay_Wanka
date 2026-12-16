# Auditoría técnica de Wiñay Wanka

**Base examinada:** 7ff0913, copia local asociada a ginnerespinoza/Proyecto-Wi-ay_Wanka. 14 de diciembre de 2026. Proyecto académico con una interfaz y una API sustanciales. La evidencia permite presentar diseño e implementación en un portafolio. El uso con datos o fondos reales requiere corregir la autorización, reproducir el esquema y probar la integridad de los movimientos.

## Revisión de titularidad y dependencias · 16 de diciembre de 2026

Base 4fc5086. La matriz de diez rutas cubre al titular, segundo socio, personal autorizado, personal sin permiso, usuario anónimo, ID inexistente, filtros manipulados y revocación. El middleware alcance.js comprueba el permiso en PostgreSQL y comparte una instantánea de lectura con los controladores que recuperan el recurso. Las colecciones se filtran por la identidad autenticada. El perfil refleja el rol activo. El interceptor conserva la sesión en 403 y limpia el token inválido en 401. La base v4 registra 37 capacidades sin asignaciones globales. Abrir una cuenta, recibir depósitos, retirar fondos y registrar pagos requieren permisos específicos.

**Evidencia de Windows.** npm ci en backend y frontend instaló las versiones de los lockfiles. Para el frontend hubo que apartar el directorio previo de dependencias después de un EPERM. Node 24.14.1, PostgreSQL 16, datos sintéticos. Pasaron 7 pruebas unitarias con npm test --prefix backend, 22 HTTP en instalación limpia, las mismas 22 tras instalar v3 desde 4fc5086 y aplicar 0004 con psql -1, y una del interceptor con node --test frontend/test/sesion.test.mjs. Total: 52 ejecuciones satisfactorias. Una asociación de rol y permiso insertada en v3 persistió en v4. El cliente Axios inició sesión y recuperó la cuenta propia usando el token emitido por Express. npm run build --prefix frontend compiló 223 módulos. Se probó el nuevo control que deniega depósitos y retiros al personal que solo puede abrir cuentas.

**Dependencias.** npm audit inicial: backend 2 críticas, 3 altas, 6 moderadas; frontend 10 altas, 5 moderadas y 1 baja. Con los lockfiles finales: backend 2 moderadas (nodemon y minimatch en desarrollo); frontend 0. npm audit --audit-level=high es el umbral del job de CI. bcrypt 6 mantiene la interfaz hash/compare y elimina la cadena de instalación con node-pre-gyp y tar. Express sigue en 4.x; se actualizó su cadena de procesamiento HTTP. Vite 7 y plugin-react 5 usan configuración ESM. React Router 6.30.6 seguía afectado; con 7.18.7 se mantiene BrowserRouter declarativo en React 18. Estos resultados corresponden a la fecha y a las versiones auditadas.

| Componente o cadena | Riesgo y cambio |
|---|---|
| bcrypt 5.1.1 → 6.0.0 | Construcción/instalación. Se retiran @mapbox/node-pre-gyp, tar, glob y rimraf de esa cadena. |
| Express 4.22.1 → 4.22.3 | En ejecución, proxy-addr 2.0.7 → 2.0.8 y body-parser 1.20.4 → 1.20.9, junto con su dependencia qs. |
| nodemon → minimatch | Herramienta de recarga de desarrollo. Mantener fuera de producción con npm ci --omit=dev en backend y revisar un parche compatible. |
| Axios 1.15.0 → 1.22.0 | Cliente HTTP y adaptador Node con form-data 4.0.7 y follow-redirects 1.16.3. |
| React Router DOM 6.30.3 → 7.18.7; Zod 4.4.3 → 4.6.7 | Navegación y validación del frontend. |
| Vite 5.4.21 → 7.3.8; plugin-react 4.7.0 → 5.2.0 | Servidor de desarrollo y compilación. Se actualizaron esbuild, Babel, PostCSS, browserslist, nanoid, source-map-js y dependencias auxiliares. |

**Alcance de seguridad.** Como referencias se usaron OWASP Top 10:2025 A01 y ASVS para controles de autorización, sesión y validación. Las consultas de titularidad parametrizan IDs; las tablas de recursos se seleccionan mediante un mapa interno. El depósito infantil bloquea el recurso y valida el alcance dentro de la transacción, y devuelve un error genérico ante un fallo de base. Las pruebas verifican rollback y reversiones concurrentes. CORS está limitado al origen de desarrollo; desplegar la interfaz y /api bajo el mismo origen. La publicación requiere configurar permisos explícitos de personal y conciliar reversiones históricas anteriores a v3 según el procedimiento de este informe. Esta revisión no acredita conformidad completa con ASVS. Referencias: https://owasp.org/Top10/2025/A01_2025-Broken_Access_Control/ y https://owasp.org/www-project-application-security-verification-standard/

**Integración.** PR propuesta desde fix/autorizacion-titularidad hacia develop. La rama acumula las correcciones financieras, de privacidad y contables. Validar ambos SHA remotos, los jobs de GitHub Actions sobre la revisión publicada y la matriz de permisos antes de aprobar. En caso de incidencia, restringir las operaciones afectadas y corregir la asignación o el servicio hacia adelante; preservar el catálogo y el diario. El resumen de las ejecuciones locales no confirma el pipeline remoto. El tamaño del bundle y las dos alertas moderadas de desarrollo quedan para seguimiento.


## Decisión de integración del 15 de diciembre de 2026

**Solicitar cambios antes de abrir la PR a develop.** Se revisó el SHA funcional 91ed8a7 contra 7ff0913. Hay 11 commits solo en la rama de corrección, 26 archivos afectados y cero commits exclusivos de develop. La base común es la punta de develop y git diff --check pasó. La serie incorpora, en orden, la auditoría, seguridad financiera (d0e1e19), privacidad y sesiones (458f1ec) e integridad contable. Repetir la comparación si avanza develop.

**Bloqueo de autorización.** En backend/src/routes/index.js, las lecturas de detalle y extracto de cuentas de ahorro y corriente, y el resumen financiero de un socio, requieren una sesión. En cuentasAhorroController.js, cuentasCorrienteController.js y sociosController.js, las consultas correspondientes filtran por el identificador solicitado y omiten la relación con el usuario autenticado. El resumen incluye préstamos y cuotas. Son rutas preexistentes en develop. La protección del reporte global y de las rutas específicas de préstamos deja estas vías pendientes. Incorporar la comprobación de titularidad en la consulta, conservar el alcance explícito del personal y verificar con dos socios sintéticos los accesos permitidos y denegados en cada vía. Revisar las demás lecturas por socio bajo el mismo criterio. Hallazgo de inspección estática.

**Arquitectura y despliegue.** Express concentra autenticación y roles en middleware; los controladores conservan consultas SQL y reglas de dominio. PostgreSQL impone la atomicidad y concilia los movimientos de reversión. La autorización por recurso está dispersa. Conviene compartir las reglas de alcance entre los controladores. Extraer el acceso a datos cuando ayude a evitar divergencias. Las notificaciones son posteriores al commit y pueden fallar independientemente. En producción, servir /api mediante proxy bajo el mismo origen que el frontend o configurar explícitamente los orígenes autorizados. El proxy de Vite solo está configurado para desarrollo. Migrar con un usuario DDL antes de desplegar el backend. La base histórica sin versionar requiere ensayo en una copia representativa.

**Validación del SHA.** Pasaron 7/7 pruebas de reglas y controladores y 17/17 HTTP en instalación limpia de PostgreSQL 16. Incluyen sesiones revocadas, reportes de personal, préstamos, chat con proveedor simulado, transferencias, devoluciones concurrentes y rollback. La corrida v2 → v3 registrada en la revisión anterior del mismo SHA pasó 17/17. Se compiló el frontend con Vite 5.4.21 (193 módulos) usando dependencias locales de una copia con lockfile idéntico; npm ci sin red carecía de un paquete en caché. Se verificaron el HTML (200) y la respuesta de Express para una ruta protegida a través del proxy real de Vite (401). Falta una prueba de navegación completa desde login hasta una operación financiera. El frontend solo declara scripts de desarrollo, compilación y vista previa. El interceptor de frontend/src/services/api.js borra la sesión tanto en 401 como en 403. Una denegación por rol puede expulsar a un usuario con sesión válida. Distinguir falta de permiso de sesión caducada antes de promover a test y comprobar ambos recorridos en navegador. La advertencia por el tamaño del paquete JS es opcional.

**CI y remotos.** La API de GitHub devolvió cero ejecuciones para el SHA funcional y ninguna PR abierta a develop en la consulta. El workflow escucha pull_request a develop, test o main y workflow_dispatch. Un push ordinario a fix/integridad-contable no lo activa. La definición instala los dos lockfiles con Node 22, usa PostgreSQL 16 con health check, credenciales sintéticas, API en loopback y ejecuta esquema, pruebas HTTP y build. El job cubre la instalación limpia; conviene añadir la ruta de actualización. Para el flujo solicitado basta abrir la PR tras levantar el bloqueo y comprobar el check sobre su revisión vigente. No se obtuvo evidencia de CI verde. Ambos servidores anunciaron 91ed8a7 para la rama revisada y 7ff0913 para develop.

### Conciliación histórica en solo lectura

Ejecutar el siguiente reporte sobre una copia o réplica controlada con un rol de lectura. Devuelve una fila por lado de cada transferencia revertida, incluso si faltan asientos. La fecha de la versión 3 aproxima el corte: confirmar el despliegue efectivo por base, especialmente en restauraciones. Marcar también las referencias sin fecha o con duplicados. El monto por sí solo no identifica una transferencia.

~~~sql
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
WITH lados AS (
    SELECT t.referencia, t.monto, l.*, t.tipo_origen, t.cuenta_origen_id,
           (SELECT aplicada_en FROM version_esquema WHERE version = 3) AS corte
      FROM transferencias t
      CROSS JOIN LATERAL (VALUES
          (t.tipo_origen, t.cuenta_origen_id, 1),
          (t.tipo_destino, t.cuenta_destino_id, -1)
      ) AS l(tipo, cuenta, signo)
     WHERE t.estado = 'REVERTIDA'
)
SELECT l.referencia, l.tipo, l.cuenta, l.signo, l.monto, l.corte,
       count(m.id) AS asientos_reversion,
       min(m.creado_en) AS primer_asiento,
       count(*) FILTER (WHERE tm.codigo = 'REVERSION'
             AND m.monto = l.monto
             AND m.saldo_posterior - m.saldo_anterior = l.signo * l.monto
             AND ((l.signo = 1 AND m.cuenta_destino_id IS NULL)
               OR (l.signo = -1 AND m.cuenta_destino_id = l.cuenta_origen_id
                                AND m.tipo_cuenta_destino = l.tipo_origen))) AS asientos_conformes
  FROM lados l
  LEFT JOIN movimientos_cuenta m ON m.referencia = 'REV-' || l.referencia
       AND m.cuenta_id = l.cuenta AND m.tipo_cuenta = l.tipo
  LEFT JOIN tipos_movimiento tm ON tm.id = m.tipo_mov_id
 GROUP BY l.referencia, l.tipo, l.cuenta, l.signo, l.monto, l.corte
 ORDER BY l.referencia, l.signo;
COMMIT;
~~~

Por referencia, cotejar también los dos movimientos originales TRANSFERENCIA, con signos opuestos a los de devolución y los mismos importes, tipos y cuentas. Buscar por separado asientos REV- huérfanos, en una cuenta inesperada o sin transferencia REVERTIDA. Un par de asientos formalmente correcto podía coexistir con saldos erróneos en v2. Para cada cuenta reconstruir desde un saldo de apertura respaldado, sumando los movimientos efectivos y separando los ajustes ya autorizados. Comparar el saldo calculado tras cada asiento con el saldo anterior del siguiente y el cierre con cuentas_ahorro.saldo o cuentas_corriente.saldo en la misma instantánea. Si hay fechas empatadas o falta respaldo del orden, clasificar el caso como indeterminado. Exportar a CSV de acceso restringido con referencia, cuenta, fecha, delta esperado, delta observado y evidencia. Someter diferencias a revisión contable. Un ajuste autorizado debe ser un nuevo asiento compensatorio identificado, aprobado y registrado dentro de una transacción, preservando los asientos históricos.

**Plan de reversión del despliegue.** Antes del despliegue, conservar respaldo y probar su restauración. Si falla la migración transaccional, detener el despliegue e inspeccionar la versión efectiva. Si el error aparece después de habilitar tráfico, suspender escrituras financieras y conciliar las operaciones posteriores. Mantener el disparador corregido y los controles de sesión. Priorizar una corrección compatible hacia adelante; restaurar a un punto anterior requiere identificar y recuperar las operaciones posteriores y obtener autorización. Tras resolver el bloqueo, abrir una PR a develop, revisar el check remoto y promover con PR separadas hacia test y main con aprobación.


## R01 · Reversión contable verificada en PostgreSQL 16.13

En la versión 2, con dos cuentas sintéticas de 100.00 y una transferencia de 17.25, la API confirmó la reversión y el historial indicó REVERTIDA. Los saldos siguieron en 82.75 y 117.25. El controlador insertaba los dos movimientos REVERSION, pero el disparador de 0001_base.sql ignoraba ese código.

La migración backend/migrations/0003_reversion.sql aplica el débito al receptor y el crédito al emisor original, y contrasta los saldos anterior y posterior de cada asiento. Los instaladores instalar.sql y actualizar_legacy.sql incorporan la versión 3. Para una base ya en versión 2, aplicar desde la raíz con una cuenta de migraciones:

~~~powershell
psql -X -1 -v ON_ERROR_STOP=1 -d NOMBRE_DE_LA_BASE -f backend/migrations/0003_reversion.sql
~~~

El controlador transferenciasController.js bloquea la transferencia y ambas cuentas, comprueba en PostgreSQL las dos variaciones exactas y registra el estado en la misma transacción. Un segundo intento encuentra la transferencia revertida. Un fallo antes del commit revierte estado, saldos y diario.

**Evidencia local.** Pasaron las 7 pruebas unitarias/de controlador. Las 17 pruebas HTTP pasaron tanto tras actualizar una base v2 creada desde 458f1ec como en una instalación limpia. backend/test/integracion.test.js cubre las cuatro combinaciones de cuentas, la devolución única bajo concurrencia y el rollback ante un error posterior a ambos asientos. backend/test/esquema.sql comprueba la versión instalada. Se usaron datos sintéticos. Los errores de restricción provocados por las pruebas de rollback son esperados.

**Despliegue e historial.** Aplicar la migración antes de desplegar el controlador. La migración preserva el diario histórico. Las operaciones marcadas REVERTIDA bajo la versión anterior requieren conciliación individual con sus movimientos y saldos posteriores antes de autorizar cualquier ajuste. Las pruebas verificaron commits y rollbacks en PostgreSQL, sin simular un fallo físico de almacenamiento.

**Dependencias de revisión.** La rama contable parte de privacidad y sesiones (458f1ec), que ya incluye seguridad financiera (d0e1e19). Revisar el cambio contable contra 458f1ec. Una PR hacia develop incluirá los cambios de las ramas anteriores hasta que se integren. La publicación remota y los checks de CI deben contrastarse con el SHA final.

## Revisión para integrar en develop

**Decisión sobre d0e1e19:** solicitar cambios. La rama financiera sigue separada de develop (7ff0913). La comparación comprende nueve commits. GitHub no anunció referencias de PR y su API de Actions devolvió cero ejecuciones para ese SHA en la consulta de esta revisión.

| Commit | Alcance revisado | Resultado |
|---|---|---|
| 94b4560 | Diagnóstico y guía inicial | Evidencia histórica; distinguirla de los resultados posteriores. |
| 94045e3 | Titularidad y alcance de transferencias | Identidad verificada y decisión dentro de la transacción. El personal conserva la operación delegada. |
| 5052995 | Reportes, préstamos y pagos | El middleware restringe reportes globales y el bloqueo de la cuota serializa pagos concurrentes. Number acepta entradas vacías como cero en el campo tasa; definir el contrato de formularios. |
| 34ba994 | Esquema y separación del DDL | Bloqueo financiero R01 en la función que actualiza saldos. |
| ca9506d | Validaciones y pruebas de controlador | Rechaza UUID equivalentes y montos inválidos; prueba negativa de autorización con pool simulado. |
| ab08703 | Migración, integración y workflow | PostgreSQL efímero y permisos de lectura en CI. Falta el caso de reversión de negocio. Validar actualización sobre una copia de la versión histórica antes del despliegue. |
| daccb3e | Documentación y verificación | Instalación nueva separada de la actualización. El verificador compara puntas mediante SHA. |
| 706c6cc | Diagnóstico de remotos | Un remoto ausente impide declarar sincronización. |
| d0e1e19 | Evidencia de integración | 7 pruebas de controlador y 7 HTTP aprobadas en la rama publicada. Una ejecución local no acredita un check en GitHub. |

**R01 · alta · integridad contable.** En backend/src/controllers/transferenciasController.js, las dos inserciones del flujo de reversión usan REVERSION (líneas 388 y 401 de d0e1e19). El controlador marca la transferencia REVERTIDA en la misma transacción. En backend/migrations/0001_base.sql:87, la función trg_actualizar_saldo_cuenta solo trata depósitos, ingresos, retiros, egresos y transferencias. En una instalación desde cero, una reversión puede registrar movimientos y confirmar el estado sin devolver los fondos. La revisión siguió ambas escrituras hasta el disparador; las 14 pruebas anteriores no ejecutaban este caso. Corregir mediante migración versionada en la línea financiera y probar envío, reversión, saldos por cuenta, diario y rechazo de una segunda reversión. Repetir con cuentas de ambos tipos antes de abrir la PR financiera.

### Rama de privacidad y sesiones

**Evidencia local:** 7 pruebas unitarias/de controlador y 11 pruebas HTTP aprobadas con PostgreSQL 16, 0 fallidas. Los cuatro casos adicionales cubren expiración del bloqueo, baja administrativa, retiro y restauración de rol, cambio de permisos del rol y contenido del cuerpo enviado a Gemini simulado. GitHub y GitLab anunciaron los mismos SHA para develop y fix/seguridad-financiera durante la revisión. La ejecución y publicación de esta nueva rama deben verificarse independientemente.

- **A07, riesgo alto.** El mensaje del operador y las filas con nombres, códigos y DNI podían viajar juntos a Gemini. Ahora el backend identifica al socio localmente, selecciona temas financieros y transmite alias por consulta. Restituye nombres en la respuesta dentro del servidor. El proveedor aún procesa importes y fechas; la seudonimización no elimina el riesgo de reidentificación. Las preguntas fuera del vocabulario financiero reciben un resumen más general.
- **A04, riesgo medio.** El estado BLOQUEADO evitaba que un usuario se recuperara al expirar el plazo. La actualización condicional reinicia el contador solo para ese estado y un vencimiento cumplido. Una baja administrativa permanece inactiva.
- **A03, riesgo alto.** Un JWT emitido antes de retirar un rol podía conservar permisos hasta su vencimiento. PostgreSQL incrementa version_sesion al modificar roles del usuario, contraseña o estado. El middleware exige una versión vigente, cuenta activa y rol actual. Una sesión emitida antes de esta migración requiere un nuevo login. El control añade una consulta a PostgreSQL por solicitud autenticada. Las operaciones en curso pueden terminar con la autorización ya evaluada.
- **Arquitectura.** Los controladores financieros siguen acoplados a pg. El pool compartido y las transacciones explícitas son adecuados para el tamaño actual. La comprobación común de sesión evita repetir decisiones en controladores y registro opcional; la proyección privada queda aislada del adaptador de Gemini. Las invariantes contables abarcan API y disparadores, de modo que requieren pruebas sobre PostgreSQL. Las credenciales de pruebas, los usuarios y los saldos son sintéticos.
- **Orden de entrega.** La rama de privacidad parte del SHA financiero para conservar sus protecciones. Integrar primero la corrección financiera revisada en develop; después actualizar la rama de privacidad, repetir las pruebas y abrir su propia PR. Promover a test y main solo con revisión y autorización. Verificar cada SHA contra origin y gitlab.

## Seguimiento en fix/seguridad-financiera

Esta sección actualiza el diagnóstico histórico de 7ff0913 que sigue a continuación. La revisión de los cambios se dirige a develop.

| Hallazgo | Modificación y evidencia posterior |
|---|---|
| A01 | El débito aplica un predicado de titularidad en la lectura del origen bajo bloqueo. El historial y el detalle se limitan a participantes para socios. Los usuarios de personal conservan operaciones de oficina. Un caso con pool simulado comprueba identidad, reversión y ausencia de escrituras ante origen fuera de alcance. |
| A02 y A09 | Las cinco rutas de reportes aplican autenticación y personal. El listado y detalle de préstamos filtran por socio en SQL. El reporte cuenta cuotas distintas al agregar pagos. |
| A03 | Login deniega usuarios sin rol reconocido. La revocación inmediata de JWT emitidos antes de un cambio de permisos queda pendiente. |
| A05 | La consulta de pago bloquea la fila de la cuota antes de calcular el saldo pendiente. La prueba HTTP concurrente confirmó que solo se acepta uno de dos pagos incompatibles. |
| A06 | Instalación transaccional de 29 tablas de dominio más el registro de versión. El esquema inicial incluye catálogos y omite filas de usuarios, socios y operaciones. El pool ya no modifica el esquema. Hay actualización explícita para bases compatibles. |
| A10 | Siete pruebas unitarias y de controlador aprobadas. Siete casos de integración HTTP aprobados con PostgreSQL 16. CI configurada para una PR con PostgreSQL 16 desechable. |

**Verificación ejecutada.** PostgreSQL 16 en modo monousuario aplicó el contenido SQL del instalador sobre un clúster vacío. Se comprobó la versión, la ausencia de datos personales iniciales, la generación de dos cuotas y la conservación del saldo entre una cuenta de ahorro y otra corriente. La actualización de compatibilidad se ejecutó sobre ese esquema de prueba y repitió las comprobaciones. Hace falta validarla con una copia anonimizada de una instalación antigua. La primera ejecución detectó que los catálogos con identidad requerían OVERRIDING SYSTEM VALUE; se corrigió y repitió. El frontend compiló con dependencias locales y fuentes comprobadas por hash.

**Limitaciones.** El 15 de diciembre se repitió la ejecución HTTP con un clúster temporal de PostgreSQL 16 configurado para pruebas. Pasaron los siete casos, incluidos el rollback después de registrar movimientos y los pagos simultáneos. La ejecución remota de CI queda pendiente. No se probaron navegadores ni se midió cobertura. A04, A07, A08 y la verificación de rotación de secretos siguen abiertos. Extender la revisión de titularidad a los demás módulos que aceptan identificadores de socio o cuenta.

## Alcance, método y madurez

Se inventariaron los 74 archivos versionados, los manifiestos, lockfiles, ramas, rutas, SQL y las dependencias entre interfaz, API y persistencia. La lectura detallada se concentró en autenticación, reportes, pagos, transferencias y chat. Esta revisión estática y las comprobaciones puntuales no certifican todo el sistema. El historial publicado contiene un commit de importación y no permite atribuir a una persona todos los módulos.

## Arquitectura y dominio

SPA React con React Router, Axios, React Hook Form y Zod. Vite entrega la interfaz en desarrollo. Express recibe JSON, valida JWT y delega a 15 controladores. Estos mezclan autorización, reglas y acceso a PostgreSQL mediante pg. bcrypt verifica las contraseñas. El proceso Node usa fetch para Gemini. Es un monolito de API organizado por áreas, con cliente independiente y parte de las reglas en SQL. Extraer primero la operación de débito y su política de titularidad ofrece más valor que dividir el despliegue.

| Proceso | Evidencia y estado |
|---|---|
| Acceso | Registro público como socio, creación de usuarios por administrador, hash bcrypt con coste 12, bloqueo por intentos y JWT con caducidad. El ciclo de desbloqueo presenta un defecto. |
| Socios y cuentas | Rutas y pantallas de socios, ahorro, corriente, tarjetas y ahorro infantil. Un usuario puede vincularse a un socio, que tiene cuentas. La revisión no acreditó el ciclo completo de alta desde una base vacía. |
| Crédito | Solicitud y revisión por personal, préstamo, generación de cuotas, pagos parciales, cálculo de mora y marca del segundo domingo. Un préstamo tiene cuotas y una cuota admite varios pagos. |
| Transferencias | Validación de identificadores, cuentas distintas, tipos admitidos, monto positivo, estado activo, saldo y sobregiro. Dos movimientos comparten referencia. El controlador bloquea las cuentas en orden y confirma o revierte la transacción. La autorización del débito está incompleta. |
| Administración | Aportaciones, caja chica, reportes, auditoría y notificaciones tienen rutas y pantallas. La existencia del código no acredita los resultados contables. |
| Asistente | El personal consulta datos financieros mediante un servicio externo. Hay límite de longitud y tiempo de espera. La minimización de datos está pendiente. |

No había README de producto que prometiera funciones inexistentes. Quedan abiertas tres decisiones de negocio: qué reportes puede leer un socio, cuándo puede operar personal en nombre de un titular y cuál es la regla oficial de redondeo y tolerancia para pagos. Las respuestas deben convertirse en criterios de aceptación.

## Hallazgos y trazabilidad

Las líneas se refieren al commit indicado. Las severidades reflejan el impacto en un entorno con datos reales. Los tiempos son estimaciones de desarrollo y prueba.

| ID · prioridad · severidad | Evidencia y efecto | Corrección y aceptación | Esfuerzo |
|---|---|---|---|
| A01 · P0 · Crítico | routes/index.js:92 autentica. controllers/transferenciasController.js:35–63 bloquea y lee el origen solo por ID. La API carece de una decisión de titularidad antes del débito. Riesgo de movimientos sobre cuentas ajenas. | Resolver el socio desde la identidad verificada y autorizar el origen dentro de la transacción. Con dos socios ficticios, una operación ajena debe dejar intactos saldos, movimientos y notificaciones. | 1–2 días |
| A02 · P1 · Alto | routes/index.js:119 y controllers/reportesController.js:11–32 permiten al usuario autenticado consultar el reporte global con nombres, teléfono e importes. | Definir alcance por rol, separar reportes personales y globales y verificar denegación y aislamiento por socio. | 1 día |
| A03 · P1 · Alto | controllers/authController.js:61 asigna OPERADOR si la consulta de roles queda vacía. middleware/auth.js confía en el rol firmado durante la vigencia del token. | Denegar sesión sin rol válido y definir revocación al quitar privilegios. Probar cuenta sin rol, baja y cambio de rol. | 1 día |
| A04 · P1 · Medio | controllers/authController.js:26–45 comprueba el estado antes del plazo y asigna BLOQUEADO tras cinco fallos. El login por sí solo no recupera la cuenta al vencer el plazo. | Separar bloqueo temporal y baja administrativa. Probar antes y después de 30 minutos y verificar que una baja permanece bloqueada. | ½–1 día |
| A05 · P1 · Alto potencial | controllers/prestamosController.js:143–174 lee cuota y suma pagos antes del INSERT sin bloqueo explícito de la cuota. Dos operaciones concurrentes podrían aceptar el mismo saldo disponible. | Serializar el pago por cuota, revisar restricciones y comprobar dos transacciones concurrentes sobre PostgreSQL. | 1–2 días |
| A06 · P1 · Alto | db/pool.js:86–93 altera tablas y reemplaza funciones al importar el módulo; ignora excepciones. db/setup.sql:4 y 23 presupone entidades previas. Un servidor puede aceptar tráfico con esquema incompatible. | Separar identidad de migraciones y de aplicación, versionar el esquema inicial y fallar con diagnóstico si la versión es incompatible. Validar desde una base vacía y actualizar una copia existente. | 2–3 días |
| A07 · P1 · Alto | services/financialContext.js:138 incorpora DNI al contexto del socio; controllers/chatController.js:25–29 lo serializa y services/aiService.js:15 inicia la petición externa. Riesgo de transferencia de datos personales. | Limitar campos por finalidad, retirar identificadores y probar el cuerpo enviado con proveedor simulado y datos ficticios. | 1 día |
| A08 · P2 · Medio | frontend/src/services/api.js:6–17 usa localStorage y descarta la sesión ante cualquier 403. Un rechazo normal de permisos desconecta al usuario. El almacenamiento aumenta el impacto potencial de XSS. | Distinguir sesión inválida de permiso insuficiente, coordinar códigos con middleware y probar ambos recorridos. | ½–1 día |
| A09 · P1 · Medio | controllers/reportesController.js:17–28 cuenta cuotas después de unir pagos. Varios abonos de una cuota multiplican filas y pueden inflar el conteo. | Agregar pagos antes de unir o contar cuotas distintas. Caso de aceptación: una cuota y dos abonos dan una cuota y la suma de ambos pagos. | ½ día |
| A10 · P3 · Medio | Ambos package.json carecen de script test. La base publicada carece de suite, CI y guía inicial. | Crear pruebas verificables por operación y exigirlas al integrar. | 2–4 días |

Las rutas de backend de la tabla parten de backend/src. A01 y A02 son fallos confirmados por inspección de la aplicación; el impacto no se reprodujo sobre un servicio. A05 depende además de restricciones y aislamiento efectivos en PostgreSQL. Clasificación de acceso según OWASP Top 10 A01:2021, API1:2023, CWE-862 y objetivo ASVS de autorización en servidor. Esta revisión no equivale a certificación ASVS.

**Otros controles.** La selección de tabla de transferencia procede de dos constantes tras validar el tipo. La interpolación en ese punto por sí sola no acredita inyección SQL. El token se adjunta mediante Authorization; haría falta revisar el diseño CSRF si se pasa a cookies. No se confirmó XSS, ejecución de comandos ni configuración TLS de despliegue. CORS está fijado a localhost:5173 en backend/src/index.js:8. Los errores generales se registran y la ruta de chat devuelve algunos mensajes del proveedor. Revisar cabeceras y redacción de logs en el despliegue. El nuevo historial excluye backend/.env; la rotación de secretos del repositorio anterior queda sin verificar.

## Principios, patrones y calidad

- **Cohesión y responsabilidad única:** chatController coordina y aiService encapsula el proveedor y el timeout. transferenciasController combina validación, persistencia, contabilidad y avisos. Extraer la política de autorización primero facilita revisión y prueba.
- **Fachada y adaptador:** frontend/src/services/api.js agrupa llamadas por módulo sobre Axios. backend/src/services/aiService.js traduce el contrato interno a Gemini. La dependencia del servicio importado es directa; no existe un contenedor de inyección.
- **Transacciones:** BEGIN, COMMIT, ROLLBACK y release sobre un cliente pg forman una unidad atómica en transferencias. Es una transacción explícita; el proyecto no implementa el patrón Unit of Work con seguimiento de entidades. pool.js exporta una instancia compartida mediante la caché de módulos.
- **Suscripciones:** NotificationContext.jsx:29 actualiza datos por sondeo y React Context distribuye el estado. No se identificó un observador de eventos del dominio. No se identificaron Repository, Factory, Strategy ni una capa DTO formal en los recorridos examinados.
- **DRY, encapsulación y dependencias:** los controladores repiten validaciones UUID y tratamiento de transacciones. El portal ClientPortal.jsx ocupa más de 52 KB. Separar secciones al modificar un flujo concreto y centralizar políticas compartidas con pruebas. La presencia de varios layouts por nombre requiere comprobar importaciones antes de retirar código.
- **SOLID, KISS y YAGNI:** el acoplamiento directo a pg dificulta sustituir persistencia. Las funciones pequeñas del frontend se prueban sin infraestructura. No hay jerarquía de clases suficiente para evaluar sustitución de Liskov; introducir interfaces o fábricas en cada controlador añadiría coste sin resolver la autorización.

## Verificaciones, pruebas pendientes y automatización

| Comprobación | Resultado |
|---|---|
| Git, Windows, Node, npm | Git 2.53.0.windows.2, Node 24.14.1, npm 11.11.0. main limpia al inicio, igual a la referencia local origin/main. |
| Sintaxis | node --check satisfactorio en los 24 archivos JS de backend/src y scripts de raíz. |
| Comprobación funcional aislada | Cuatro aserciones pasaron sobre nombreSocio, socioActivo, normEstado y tasaMensualPct. No constituyen suite de regresión. |
| Compilación | La revisión previa compiló la copia de trabajo original con Vite y módulos locales. La comparación posterior verificó igualdad de las fuentes publicadas. Instalación limpia y compilación de un clon quedan pendientes. |
| Dependencias | Lockfiles v3 en ambos paquetes. npm audit de frontend y npm audit --omit=dev de backend quedaron sin resultado por fallo DNS del registro. No se dictamina ausencia de vulnerabilidades. |
| Infraestructura y privacidad | Sin base desechable inicializable desde el repo. No se ejecutaron pagos, llamadas al modelo ni operaciones en una BD real. Sin medición de cobertura, rendimiento, E2E o TLS. |
| Git | git check-ignore reconoce backend/.env. git diff --check HEAD sin incidencias sobre la base. Se verificó el destino antes del push; Git no resolvió github.com. |

**Pipeline propuesto:** GitHub Actions en solicitudes a develop, test y main, con permisos de lectura. Fijar versión de Node validada, instalar ambos lockfiles mediante npm ci, analizar JS/JSX con ESLint una vez configurado, ejecutar pruebas node:test y compilar Vite. Usar PostgreSQL efímero para migraciones, dos socios sintéticos y pruebas de autorización, concurrencia y rollback. Simular Gemini. Añadir análisis de dependencias y secretos con salida diferenciada si falla la red. Añadir Playwright para acceso, denegación y pago parcial. Guardar resultados y exigir comprobaciones aprobadas antes de integrar. El despliegue queda fuera de este flujo.

## Git y GitLab

Se crearon develop y test en 7ff0913; docs/auditoria contiene únicamente documentación de esta revisión. Usar ramas cortas, PR a develop, validación en test y promoción revisada a main. En un proyecto individual bastaría develop con CI; test permite mostrar una validación separada si se registra qué versión se aprobó. Evitar desarrollar directamente en test.

Para completar la publicación desde publicacion-github con red disponible:

```powershell
git remote get-url --push origin
git push --atomic -u origin develop test
git ls-remote --heads origin develop test
```

GitHub es la fuente principal. Para el proyecto público pedido bajo @Ginner200, registrar el remoto secundario únicamente con la URL que confirme GitLab. Al inicio conviene publicar ramas concretas en una sola dirección y comprobar sus hashes. Un espejo reduce pasos manuales cuando esté disponible y se valide su configuración. La sincronización por CI añadiría un secreto y permisos de escritura; reservarla para cuando el mantenimiento manual sea un problema. Evitar commits independientes en la réplica. La autenticación, los permisos y la publicación secundaria requieren verificación.

## Plan ejecutable y aceptación

| Etapa y alcance | Dependencias y riesgo | Prueba de salida |
|---|---|---|
| 1. Seguridad y estabilidad: A01–03, A06–07. Autorización en controladores, proyección del chat y migraciones. | Confirmar permisos por rol y datos permitidos. Riesgo alto de bloquear flujos legítimos o alterar esquemas. | Matriz socio propio/ajeno/personal, esquema desde cero y actualización de copia; chat simulado sin DNI. |
| 2. Defectos: A04, A05, A08, A09. | Base sintética y reglas de pago aprobadas. Riesgo en saldos y sesiones. | Reloj controlado, pagos simultáneos y parciales, 403 sin desconexión indebida y reporte conciliado. |
| 3. Arquitectura: extraer política de transferencia y separar aviso posterior al commit. | Cubrir flujo existente primero. Riesgo de cambiar límites de transacción. | Fallo simulado previo al commit revierte todo; fallo de aviso posterior conserva un único movimiento contable por lado. |
| 4. Testing: scripts por paquete, fixtures y pruebas de API y portal. | Etapas 1 y 2. Riesgo de pruebas dependientes de datos compartidos. | Dos ejecuciones consecutivas aisladas con iguales resultados y cobertura informada por módulo. |
| 5. Git y CI: publicar ramas, configurar comprobaciones y réplica. | Acceso verificado a ambos destinos. Riesgo de divergencia. | Comparar hashes de ramas y demostrar que una PR con prueba fallida queda bloqueada. |
| 6. Portafolio: README, capturas con datos sintéticos y demo de un recorrido. | Instalación reproducible y consentimiento de autores para elegir licencia. | Otro estudiante puede instalar y completar el recorrido sin recibir credenciales o respaldos personales. |

## CV, LinkedIn y entrevista

**CV:** Wiñay Wanka — Proyecto académico de gestión financiera de socios con React, Express y PostgreSQL. Incluye cuentas, préstamos, pagos por cuota y transferencias con registro de movimientos.

**LinkedIn:** En Wiñay Wanka trabajé en un proyecto académico que conecta un portal de socios con un panel administrativo. El sistema organiza cuentas, préstamos y pagos en PostgreSQL. La revisión técnica identificó dos prioridades: verificar la titularidad de cada operación en la API y probar la consistencia de saldos bajo concurrencia.

**Aportes defendibles:** integración cliente–API, modelado relacional, transacciones SQL, autenticación por roles y análisis de permisos son competencias observables en el proyecto. Personaliza en primera persona únicamente las tareas que realizaste. En entrevista muestra una transferencia con datos ficticios, explica por qué se ordenan los bloqueos y qué protege un rollback. Distingue la verificación del titular del simple inicio de sesión. Presenta las pruebas pendientes como trabajo identificado.

**Conclusión:** el proyecto ya permite explicar decisiones reales de ingeniería. El hito técnico más valioso es demostrar con dos socios ficticios que el sistema aísla sus operaciones y conserva los saldos incluso ante un fallo o dos pagos simultáneos.
