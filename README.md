# Wiñay Wanka

Proyecto académico para registrar operaciones de socios, cuentas de ahorro y corrientes, préstamos, cuotas, aportaciones y transferencias. Incluye un portal de socios y un panel de personal con reportes, notificaciones y consultas asistidas por Gemini.

## Desarrollo en Windows

Abre la carpeta que contiene este README. Necesitas Node.js con npm y PostgreSQL. Los controles de sintaxis se ejecutaron con Node 24.14.1. El proyecto usa dos paquetes independientes.

```powershell
npm.cmd ci --prefix backend
npm.cmd ci --prefix frontend
Copy-Item backend/.env.example backend/.env
```

Completa el archivo local con el puerto de la API (5000 en desarrollo), DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD y un JWT_SECRET exclusivo del entorno. Configura GEMINI_API_KEY y opcionalmente AI_MODEL si vas a usar el chat. Usa datos ficticios. El servidor ejecuta cambios de esquema al arrancar.

**Requisito pendiente para una instalación desde cero.** Los SQL publicados amplían una base existente. El repositorio carece de una migración inicial reproducible para entidades como usuarios y socios. Para probar hoy se necesita una base académica desechable ya preparada y compatible. Aplicar setup.sql por sí solo resulta insuficiente.

Desde dos terminales PowerShell, con esa base lista:

```powershell
cd backend
npm.cmd run dev
```

```powershell
cd frontend
npm.cmd run dev
```

Abre http://localhost:5173. Vite reenvía /api a localhost:5000. Para generar la interfaz de distribución ejecuta `npm.cmd --prefix frontend run build` desde la raíz. Los manifiestos aún carecen de un script test.

## Organización

- frontend/src/pages concentra pantallas administrativas y el portal del socio. services/api.js centraliza las llamadas HTTP.
- backend/src/routes registra permisos y controladores. Los controladores ejecutan SQL directamente con pg.
- backend/src/services construye el contexto financiero y consulta al proveedor de IA.
- backend/migrations y backend/src/db contienen SQL, vistas, funciones y configuración de PostgreSQL.

GitHub es el origen principal. Desarrolla en ramas de trabajo y solicita integración en develop. Promueve a test para validar y a main tras la revisión. Consulta el diagnóstico y los criterios de aceptación en [AUDITORIA.md](AUDITORIA.md).
