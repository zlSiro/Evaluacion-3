# ContentFlow – EP3 BDY0101 Forma A (MongoDB Atlas, Apache NiFi, Atlas Charts)

Pipeline: JSON → `contentflow` (Atlas) → NiFi (limpieza T1) → `actualizar.js` → `contentflow_analitica` → dashboard Atlas Charts.

## Requisitos
- Docker Desktop
- Cluster MongoDB Atlas con usuarios: `alumno` (carga) y `nifi_etl_carga` (lectura/escritura en `contentflow` y `contentflow_analitica`)
- Variable `ATLAS_HOST` (sin credenciales). Los passwords se piden por consola; **no se guardan en el repo**.

## Estructura
| Ruta | Contenido |
|---|---|
| `datos/*.json`, `datos/cargar.js` | Datos del anexo y script de carga |
| `datos/actualizar.js` | 3 pipelines con `$out` (a `tmp_*`) y reemplazo en `contentflow_analitica` |
| `datos/automatizacion.js` | Inserta 20 reacciones de prueba |
| `datos/vaciar_limpias.js` | Vacía `reacciones_limpias` |
| `datos/metricas.js` | Cifras T1–T6, K1–K4, P1–P5 (solo lectura) |
| `NiFi_Flow.json` | Flujo exportado (GetMongo → QueryRecord → PutMongoRecord) |
| `docker-compose.yml`, `.env.example` | NiFi 2.0.0 |
| `capturas/` | Evidencias |
| `comando.md` | Todos los comandos `docker run` |

## Pasos
```powershell
$env:ATLAS_HOST = "<cluster>.<id>.mongodb.net"
Copy-Item .env.example .env        # definir NIFI_PASSWORD (>= 12 caracteres)
```
1. **Carga**: `cargar.js` con usuario `alumno` (ver `comando.md` §1). Crea `contentflow` (reacciones 4.840, comentarios 1.600, etc.).
2. **NiFi**: `docker compose up -d`, abrir https://localhost:8443/nifi, importar `NiFi_Flow.json`, ingresar password del servicio `MongoAlumno` y ejecutar. Resultado: `contentflow.reacciones_limpias` = 4.800.
3. **Analítica**: `actualizar.js` (§3). Re-ejecutable: reemplaza las colecciones (drop + insert) sin duplicar. El `$out` directo a otra base cierra la conexión en este cluster, por eso se pasa por `tmp_*`.
4. **Dashboard**: Atlas Charts «ContentFlow – Panel de interacción» (K1–K4, V1–V5, filtro `categoria`, auto-refresh).
5. **Automatización**: `automatizacion.js` → `vaciar_limpias.js` → flujo NiFi → `actualizar.js`; comparar capturas antes/después.

## Seguridad
Sin passwords ni cadenas con credenciales en el repo. `.env` está en `.gitignore`.
