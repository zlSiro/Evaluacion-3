## Evaluacion 3

Todos los comandos: PowerShell, con `$env:ATLAS_HOST` definido (host Atlas sin credenciales).
Cada uno pide el password del usuario Atlas por consola.

### 1. Carga de datos (usuario `alumno`)

``` powershell
docker run --rm -it -v "${pwd}/datos:/datos" mongo:8.0 `
 mongosh "mongodb+srv://$env:ATLAS_HOST/" --username alumno --file /datos/cargar.js
```

### 2. NiFi (limpieza T1)

``` powershell
Copy-Item .env.example .env   # editar NIFI_PASSWORD
docker compose up -d          # https://localhost:8443/nifi
```
Importar `NiFi_Flow.json`, configurar password del controller service `MongoAlumno`, ejecutar.

### 3. actualizar.js (usuario `nifi_etl_carga`)

``` powershell
docker run --rm -it -v "${pwd}/datos:/datos" mongo:8.0 `
  mongosh "mongodb+srv://$env:ATLAS_HOST/" --username nifi_etl_carga --file /datos/actualizar.js
```

### 4. Metricas para el informe (solo lectura)

``` powershell
docker run --rm -it -v "${pwd}/datos:/datos" mongo:8.0 `
  mongosh "mongodb+srv://$env:ATLAS_HOST/" --username nifi_etl_carga --file /datos/metricas.js
```

### 5. Automatizacion: 20 reacciones nuevas

``` powershell
docker run --rm -it -v "${pwd}/datos:/datos" mongo:8.0 `
  mongosh "mongodb+srv://$env:ATLAS_HOST/" --username nifi_etl_carga --file /datos/automatizacion.js
```

### 6. Vaciar reacciones_limpias (antes de repetir NiFi)

``` powershell
docker run --rm -it -v "${pwd}/datos:/datos" mongo:8.0 `
  mongosh "mongodb+srv://$env:ATLAS_HOST/" --username nifi_etl_carga --file /datos/vaciar_limpias.js
```

### 7. Ver reacciones_limpias (despues de NiFi)
``` powershell
docker run --rm -it mongo:8.0 `
  mongosh "mongodb+srv://$env:ATLAS_HOST/contentflow" --username nifi_etl_carga `
  --eval "print('reacciones: ' + db.reacciones.countDocuments()); print('reacciones_limpias: ' + db.reacciones_limpias.countDocuments())"
```

### Orden de la demostracion de automatizacion

1. Captura dashboard ANTES (paso 3 ya ejecutado).
2. Paso 5 (4840 -> 4860 reacciones).
3. Paso 6 (limpias -> 0), ejecutar flujo NiFi (limpias -> 4820).
4. Paso 3 de nuevo.
5. Captura dashboard DESPUES (actualizacion automatica activa).
