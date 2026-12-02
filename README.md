# Mapa de Correlativas · UNTREF

Aplicación web 100 % estática para que estudiantes de la **UNTREF** marquen qué materias cursaron, regularizaron o aprobaron y vean al instante a cuáles se pueden anotar para cursar y qué finales ya están en condiciones de rendir.

Incluye cargada la **Tecnicatura Universitaria en Desarrollo de Software (Plan 32.3 · R.C.S. 13/2022, 102 créditos)** y está diseñada de forma *data-driven*: para agregar una carrera nueva (por ejemplo, *Ingeniería en Computación*) alcanza con sumar un archivo JSON en `src/data/careers/`.

---

## Cómo correr el proyecto

Requisitos: **Node.js 20 LTS** (o superior) y **npm**.

```bash
# Instalar dependencias
npm install

# Iniciar el servidor de desarrollo (http://localhost:5173)
npm run dev

# Correr los tests unitarios (Vitest)
npm test

# Verificar tipos de TypeScript
npm run typecheck

# Generar el build estático de producción en dist/
npm run build

# Previsualizar localmente la carpeta dist/ compilada
npm run preview
```

---

## Estructura de carpetas

El código separa estrictamente **datos**, **lógica de dominio**, **persistencia** e **interfaz**:

```text
mapa-correlativas/
├─ public/
│  └─ favicon.svg                 ← ícono SVG de la app
├─ src/
│  ├─ data/
│  │  ├─ careers/
│  │  │  └─ tuds.json             ← plan de estudios de la TUDS
│  │  └─ catalog.ts               ← carga automática de careers/*.json y validación
│  ├─ engine/                     ← funciones PURAS (sin React ni DOM), testeadas con Vitest
│  │  ├─ types.ts                 ← Subject, Slot, Career, Status, ProgressState
│  │  ├─ status.ts                ← orden de estados y helpers (regularizada / aprobada)
│  │  ├─ graph.ts                 ← grafo de correlativas, desbloqueos directos y transitivos
│  │  ├─ rules.ts                 ← canCursar, canRendir, estados visuales e inconsistencias
│  │  ├─ credits.ts               ← cálculo de créditos totales y por filtro de cuatrimestre/año
│  │  ├─ summary.ts               ← conteo de materias por estado y materias aprobadas
│  │  ├─ suggestions.ts           ← sugerencias para cursar y finales listos para rendir
│  │  └─ validate.ts              ← validación estructural e integridad del grafo (validateCareer)
│  ├─ store/                      ← estado en React + persistencia en localStorage
│  │  ├─ state.ts                 ← transiciones puras, serialización, migración y validación JSON
│  │  ├─ storage.ts               ← acceso seguro (try/catch) a localStorage con fallback en memoria
│  │  ├─ progress.ts              ← hook useProgress (estado + exportar/importar/reiniciar)
│  │  └─ theme.ts / useTheme.ts   ← tema claro/oscuro (prefers-color-scheme + toggle manual)
│  └─ components/                 ← interfaz accesible (mapa, flechas ortogonales SVG, acordeón mobile, panel)
└─ .github/workflows/deploy.yml   ← despliegue automático en GitHub Pages
```

---

## Reglas de las correlativas

Los estados posibles de cada materia siguen el orden:

```text
pendiente < cursando < regular < aprobada
```

(`aprobada` implica que la materia también está regularizada).

1. **Para cursar (`canCursar`)**: una materia se puede cursar si no tiene correlativas o si **alguna opción** de sus correlativas tiene **todas** sus materias en estado `regular` o `aprobada` (`cursando` no alcanza).
2. **Para rendir el final (`canRendir`)**: la materia debe estar en estado `regular` (o `aprobada`) **y** alguna opción de sus correlativas debe tener **todas** sus materias en estado `aprobada`.
3. **Estados visuales derivados**:
   - `Bloqueada`: está `pendiente` y todavía no cumple correlativas para cursar.
   - `Disponible`: está `pendiente` y ya cumple correlativas para cursar.
   - `Cursando`, `Regular` (con indicador `Puede rendir` si ya tiene las correlativas aprobadas) y `Aprobada`.
4. **Advertencia sin bloqueo**: si marcás una materia con un estado que contradice sus correlativas (por ejemplo, `aprobada` sin tener aprobadas sus correlativas), la app **no te bloquea**: conserva tu elección y muestra una etiqueta `Inconsistente` para que puedas revisarlo.
5. **Sugerencias (`¿Qué me puedo anotar?`)**: ordena las materias disponibles priorizando las que desbloquean mayor cantidad de materias directas y, a igualdad, la cadena transitiva más larga.

---

## Por qué el progreso se guarda por código de materia

El progreso se persiste en `localStorage` bajo la clave versionada `correlativas:v1` indexado por **código de materia** (`"1700"`, `"1701"`, etc.) y no por carrera:

```json
{
  "version": 1,
  "statuses": {
    "1700": "aprobada",
    "1701": "aprobada",
    "1704": "regular"
  },
  "slotChoices": {
    "1740": "1850"
  }
}
```

Varias carreras de la UNTREF (como la **TUDS** e **Ingeniería en Computación**) comparten códigos de materias. Guardar por código permite que:
- Al cambiar de carrera en el selector, todas las materias compartidas reflejen tu avance automáticamente sin volver a cargarlas.
- Al importar un archivo `.json` de respaldo, se valide la estructura pero **se conserven** los códigos y elecciones de slots que la carrera actual no conozca, de modo que nunca se pierdan datos de otra carrera.

---

## Cómo agregar una carrera nueva con un JSON

No hace falta tocar componentes ni rutas: `src/data/catalog.ts` carga automáticamente todos los archivos `src/data/careers/*.json`. Cuando hay dos o más carreras válidas, el encabezado habilita solo el selector de carrera.

### 1. Crear el archivo en `src/data/careers/<id>.json`

Ejemplo mínimo completo y válido:

```json
{
  "id": "ejemplo-lic",
  "name": "Licenciatura de Ejemplo",
  "planName": "Plan 2026",
  "totalCredits": 16,
  "subjects": [
    {
      "code": "101",
      "name": "Introducción a la Programación",
      "cuatrimestre": 1,
      "credits": 6,
      "prereqs": []
    },
    {
      "code": "102",
      "name": "Matemática I",
      "cuatrimestre": 1,
      "credits": 6,
      "prereqs": []
    }
  ],
  "slots": [
    {
      "id": "opt-1",
      "name": "Materia Optativa I",
      "cuatrimestre": 2,
      "credits": 4,
      "options": [
        {
          "code": "201",
          "name": "Taller Web",
          "cuatrimestre": 2,
          "credits": 4,
          "prereqs": [["101", "102"], ["101"]]
        },
        {
          "code": "202",
          "name": "Seminario de Datos",
          "cuatrimestre": 2,
          "credits": 4,
          "prereqs": []
        }
      ]
    }
  ]
}
```

### 2. Cómo funcionan `prereqs` (OR de listas AND)

El campo `prereqs` es un arreglo de opciones (`string[][]`):
- **`[]` (lista vacía)**: sin correlativas; disponible desde el inicio.
- **Una sola opción con varias materias (AND)**: `[["1701", "1700", "1703"]]` significa que se necesitan **todas** (`1701` **Y** `1700` **Y** `1703`).
- **Varias opciones (OR entre opciones, AND dentro de cada una)**: `[["101", "102"], ["105"]]` significa que alcanza con cumplir `(101 Y 102)` **O** bien `(105)`.

### 3. Cómo definir un `slot` de materias optativas o electivas

Cada entrada en `slots` representa un espacio curricular optativo del plan:
- `id`: identificador único del slot (por ejemplo, `"1740"`).
- `name`: nombre visible en el mapa (por ejemplo, `"Asignatura Optativa de Tecnicaturas"`).
- `cuatrimestre`: columna/cuatrimestre donde se ubica en el plan (los años se agrupan de a 2 cuatrimestres: cuatrimestres 1–2 = Año 1, 3–4 = Año 2, etc.).
- `credits`: créditos que otorga aprobar la optativa.
- `options`: lista de materias (`Subject[]`) entre las que la persona puede elegir. Cada opción debe declarar el mismo valor de `credits` que el slot y puede tener sus propias `prereqs` (e incluso ser correlativa de materias posteriores).

### 4. Qué verifica `validateCareer`

Al iniciar (y en los tests con `npm test`), `validateCareer` valida cada JSON y descarta con detalle en consola cualquier carrera que tenga errores:
- **Códigos duplicados**: ningún `code` puede repetirse entre materias obligatorias y opciones de slots.
- **Slots inválidos**: `id` de slot duplicado, `options` vacío, o alguna opción cuyos `credits` no coincidan con `slot.credits`.
- **Valores fuera de rango**: `credits <= 0` o `cuatrimestre` que no sea un entero `>= 1`.
- **Correlativas rotas**: una materia que se pida a sí misma o que referencie un código inexistente en el plan.
- **Ciclos de dependencia**: ciclos directos o indirectos (`A → B → A`) detectados por recorrido DFS.
- **Suma de créditos**: `totalCredits` debe coincidir exactamente con la suma de `credits` de todas las `subjects` obligatorias más `credits` de cada `slot`.

---

## Guía de publicación

El proyecto compila a archivos 100 % estáticos en `dist/` con rutas relativas (`base: './'`) y con la tipografía **Inter** incluida localmente en el bundle (sin CDNs externos).

> **Advertencia importante sobre la URL y el progreso de cada usuario**
>
> El progreso se guarda en el `localStorage` del navegador, que está aislado por **origen (`protocolo + dominio`)**. Si publicás la app en una dirección y más adelante le cambiás el nombre del subdominio o la URL, cada estudiante va a abrir el sitio nuevo con el mapa en blanco (salvo que antes exporte su archivo `.json` en la URL anterior y lo importe en la nueva).
>
> **Elegí un nombre de sitio o repositorio definitivo antes de compartir el link.**

### Opción A: Netlify (recomendada por simplicidad)

**Forma 1 — Subida directa (sin configurar nada):**
1. Ejecutá `npm run build` en tu computadora. Se va a generar la carpeta `dist/`.
2. Entrá a [app.netlify.com](https://app.netlify.com/), abrí **Sites → Add new site → Deploy manually** y arrastrá la carpeta `dist/`.
3. En **Site configuration → Change site name**, definí el nombre final (por ejemplo, `correlativas-untref.netlify.app`) antes de difundir el enlace.

**Forma 2 — Despliegue automático desde GitHub:**
1. Subí este proyecto a un repositorio de GitHub.
2. En Netlify elegí **Add new site → Import an existing project** y conectá el repositorio.
3. Configurá:
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
4. Hacé click en **Deploy site**. Cada `git push` a la rama principal actualizará el sitio automáticamente.

### Opción B: GitHub Pages

El repositorio ya incluye el workflow completo en `.github/workflows/deploy.yml` usando Node LTS y las acciones oficiales de GitHub Pages:

1. Creá un repositorio en GitHub con el nombre definitivo que quieras en la URL (`https://<tu-usuario>.github.io/<nombre-del-repo>/`) y subí el código en la rama `main`.
2. En GitHub, entrá a **Settings → Pages**.
3. En **Build and deployment → Source**, seleccioná **GitHub Actions**.
4. Hacé un push a `main` (o entrá a la pestaña **Actions → Deploy to GitHub Pages → Run workflow**).
5. Cuando termine el job `deploy`, GitHub mostrará la URL pública del sitio. Gracias a `base: './'`, todos los recursos y el favicon funcionan sin cambios tanto en subcarpetas (`/<repo>/`) como en un dominio raíz.

---

## Limitaciones conocidas

- **Herramienta no oficial**: los datos fueron transcriptos del Plan 32.3 (R.C.S. 13/2022) y del sistema de gestión de alumnos de la UNTREF. Verificá siempre en el sistema oficial antes de inscribirte a cursar o rendir.
- **Sin sincronización automática entre dispositivos**: como no hay cuentas ni servidor, el avance hecho en la computadora no aparece solo en el celular; usá los botones **Exportar** e **Importar** (`.json`) para llevar tu progreso de un dispositivo a otro o guardar copias de seguridad.
- **Navegación privada o almacenamiento restringido**: si el navegador bloquea `localStorage`, la aplicación sigue funcionando en memoria durante la pestaña abierta y muestra un aviso para que exportes tu progreso antes de salir.
- **Alcance del motor de reglas**: el motor evalúa correlativas entre materias (opciones OR de listas AND); no contempla requisitos globales por cantidad mínima de créditos acumulados en caso de que algún plan futuro los incorpore.
