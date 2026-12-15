# Wiñay Wanka

Proyecto académico para registrar operaciones de socios, cuentas de ahorro y corrientes, préstamos, cuotas, aportaciones y transferencias. Incluye un portal de socios y un panel de personal con reportes, notificaciones y consultas asistidas por Gemini.

## Desarrollo en Windows

Abre la carpeta que contiene este README. Necesitas Node.js con npm y PostgreSQL. Los controles de sintaxis se ejecutaron con Node 24.14.1. El proyecto usa dos paquetes independientes.

```powershell
npm.cmd ci --prefix backend
npm.cmd ci --prefix frontend
Copy-Item backend/.env.example backend/.env
```

Completa el archivo local con el puerto de la API (5000 en desarrollo), DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD y un JWT_SECRET exclusivo del entorno. Configura GEMINI_API_KEY y opcionalmente AI_MODEL si vas a usar el chat. Usa datos ficticios. El servidor abre el pool sin modificar el esquema.

### Crear la base de desarrollo

En Windows, instala PostgreSQL con psql y las extensiones pgcrypto y uuid-ossp. Desde la raíz, con las herramientas bin de PostgreSQL en PATH, ejecuta lo siguiente con una cuenta autorizada para crear la base y las extensiones. Ajusta el usuario a tu instalación.

```powershell
createdb -U postgres winay_desarrollo
psql -X -U postgres -d winay_desarrollo -f backend/migrations/instalar.sql
```

El instalador usa una transacción e incluye las 29 tablas, funciones, vistas, disparadores y catálogos de referencia. Requiere un esquema public vacío. No crea usuarios de aplicación. Para una instalación anterior con las tablas financieras completas, prueba en una copia el archivo backend/migrations/actualizar_legacy.sql. Reúne las dos columnas de baja, el disparador de cuotas, la función del segundo domingo y los estados de transferencia. Las instalaciones antiguas con tablas faltantes requieren comparar su esquema antes de aplicar cambios. Evita ejecutar todos los archivos históricos por orden alfabético. Reserva los permisos DDL para migraciones.

Desde dos terminales PowerShell, con esa base lista:

```powershell
cd backend
npm.cmd run dev
```

```powershell
cd frontend
npm.cmd run dev
```

Abre http://localhost:5173. Vite reenvía /api a localhost:5000. Para generar la interfaz de distribución ejecuta `npm.cmd --prefix frontend run build` desde la raíz. Para las pruebas unitarias ejecuta `npm.cmd --prefix backend test`. Para integración ejecuta en una nueva instancia de PowerShell:

```powershell
pwsh -NoProfile -File backend/test/integracion.ps1 -PgBin "C:/Program Files/PostgreSQL/16/bin"
```

El script crea un clúster PostgreSQL temporal en loopback con contraseña aleatoria, usa cuentas ficticias, ejecuta la API y elimina exclusivamente ese directorio temporal al finalizar. Requiere Node, dependencias instaladas y permiso para iniciar procesos y abrir puertos locales.

### Acceso financiero

El JWT identifica al usuario. Para transferir, la API comprueba dentro de la transacción la relación entre usuario, socio y cuenta de origen. Se conserva el flujo del panel de operadores y administradores. Los socios consultan sus propios préstamos y transferencias. Los reportes globales requieren personal autorizado.


## Organización

- frontend/src/pages concentra pantallas administrativas y el portal del socio. services/api.js centraliza las llamadas HTTP.
- backend/src/routes registra permisos y controladores. Los controladores ejecutan SQL directamente con pg.
- backend/src/services construye el contexto financiero y consulta al proveedor de IA.
- backend/migrations y backend/src/db contienen SQL, vistas, funciones y configuración de PostgreSQL.

GitHub es el origen principal. Desarrolla en ramas de trabajo y solicita integración en develop. Promueve a test para validar y a main tras la revisión. Consulta el diagnóstico y los criterios de aceptación en [AUDITORIA.md](AUDITORIA.md).

### Verificar los commits en ambos servidores

Desde publicacion-github, ejecuta `pwsh -File scripts/verificar-remotos.ps1` después de publicar cada rama. Compara su SHA local con las referencias anunciadas en vivo por origin (GitHub) y gitlab. Devuelve error si falta el remoto, si una rama tiene cambios distintos o si la red falla. Un SHA local o una referencia almacenada anteriormente no acredita una publicación. Abre la PR hacia develop y espera el resultado del flujo Verificar Wiñay Wanka antes de promover a test. La promoción final a main requiere autorización.

### Actualización de sesiones

La instalación nueva incluye la migración 0002. Para una base en versión 1, aplica `psql -X -v ON_ERROR_STOP=1 -1 -d winay_desarrollo -f backend/migrations/0002_sesiones.sql` con la identidad de migraciones antes de iniciar la nueva API. Los usuarios deben volver a entrar después del cambio. El asistente financiero interpreta localmente las referencias a socios y utiliza alias para las consultas al proveedor.
