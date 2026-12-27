# Arquitectura — Cuaderno Académico (`v0.1.0`)

> Basado exclusivamente en la estructura real del repositorio en el commit `19ec821`.

## 1. Stack tecnológico

### Dependencias de ejecución (`package.json` / `package-lock.json`)
| Paquete | Rango en `package.json` | Versión instalada | Uso |
| --- | --- | --- | --- |
| `react` | `^18.3.1` | `18.3.1` | Interfaz declarativa y estado local / Context API. |
| `react-dom` | `^18.3.1` | `18.3.1` | Montaje en `#root` y portales (`Dialogo`, `Fab`). |
| `lucide-react` | `^1.70.0` | `1.70.0` | Iconografía SVG. |

### Dependencias de desarrollo
| Paquete | Rango en `package.json` | Versión instalada | Uso |
| --- | --- | --- | --- |
| `vite` | `^6.4.5` | `6.4.6` | Servidor dev, bundler ESM y base para Vitest. (Actualizado a `6.4.6` en `b694957` por aviso `GHSA-p4f5-76q4-ffq7`.) |
| `@vitejs/plugin-react` | `^4.7.0` | N/V | Plugin JSX / Fast Refresh. |
| `tailwindcss` | `^3.4.19` | `3.4.19` | Utilidades CSS y variante personalizada `tactil:` (`@media (pointer: coarse)`). |
| `postcss` / `autoprefixer` | `^8.5.6` / `^10.4.21` | N/V | Pipeline CSS. |
| `vitest` | `^5.1.2` | `5.1.2` | Runner de pruebas. |
| `jsdom` | `^31.0.1` | `31.0.1` | Entorno DOM simulado para pruebas. |
| `@testing-library/react` | `^16.3.3` | `16.3.3` | Pruebas de componentes orientadas al usuario. |

- **Tipografías externas:** `Inter` y `Source Serif 4` cargadas desde Google Fonts en `index.html` (degradación elegante a fuentes del sistema sin conexión).
- **Motor:** Node.js `>=18`, módulos ES (`"type": "module"`).
- **Build:** `base: "./"` en `vite.config.js` para rutas relativas portables.
- **Sin backend:** no hay servidor, API, base de datos remota, variables de entorno ni secretos.

> *N/V:* no se listó individualmente en la consulta rápida a `package-lock.json`.

---

## 2. Estructura del repositorio

```text
cuaderno-academico/
├── index.html                  # Documento base, meta tags, Google Fonts
├── package.json                # Scripts: dev, build, preview, test
├── package-lock.json
├── vite.config.js              # base "./", test env jsdom
├── tailwind.config.js          # borderRadius (control, card), variante tactil:
├── postcss.config.js
├── public/
│   └── favicon.svg
└── src/
    ├── main.jsx                # createRoot + StrictMode
    ├── index.css               # Tailwind, keyframes, estilo .medidor
    ├── tema.js                 # Tokens de color, ESTADOS, PRIORIDAD_*, ZONAS, SOMBRA
    ├── tema.test.js            # Pruebas de contraste WCAG
    ├── cuaderno_academico.jsx  # Contenedor raíz (estado global, navegación, persistencia)
    ├── cuaderno_academico.test.jsx
    ├── components/
    │   ├── ui.jsx              # Primitivos (EstadoPill, BarraProgreso, Botones, Fab, Campo, Marca)
    │   ├── Dialogo.jsx         # Modal portalizado accesible (Escape + backdrop)
    │   ├── ErrorBoundary.jsx   # Aislamiento de errores por pestaña
    │   ├── Ilustracion.jsx     # SVGs decorativos y EstadoVacio
    │   ├── AvisoDatos.jsx      # Franjas de estado de almacenamiento en cabecera
    │   ├── RecuperacionDatos.jsx # Pantalla «Protegimos tus datos»
    │   ├── inicio/             # Dashboard, Saludo, PanelSemana, PanelMaterias, PanelRespaldo, ModalImportar, GuiaUso
    │   ├── notas/              # NotasModule, MateriaCard, MateriaDetalle, PanelEstado, MedidorNota, BarraEvaluaciones, EvaluacionRow, CampoNotaMinima
    │   ├── calendario/         # CalendarioModule, CuadriculaMes, EventoItem, EventoModal, CasillaCompletado
    │   └── ajustes/            # AjustesModule, DialogoCambioEscala
    └── lib/
        ├── escala.js           # Única fuente de verdad de la escala y formateador
        ├── cambioEscala.js     # Conversión proporcional, análisis y aplicación de cambio
        ├── calculos.js         # Cálculo puro de materia y estados
        ├── datos.js            # Constantes, SEED_MATERIAS, uid, análisis/saneamiento
        ├── almacenamiento.js   # Persistencia versionada, migraciones y copias por motivo
        ├── respaldo.js         # Exportar/importar JSON, último respaldo y copia «anterior»
        ├── materiaVista.js     # Textos, proyección del simulador y segmentos de barra
        ├── inicioVista.js      # Saludo, resumen semanal, orden de materias
        ├── calendarioVista.js  # Etiquetas/tooltips de la cuadrícula mensual
        ├── fechas.js           # Fechas ISO locales, días entre fechas, medianoche
        ├── descarga.js         # Blob download y FileReader
        ├── enfoque.js          # Scroll + foco + destello hacia campo
        ├── useConfiguracion.js # Contexto React de configuración/escala (hook)
        ├── useConfirmar.js     # Hook de doble clic con temporizador
        └── useHoy.js           # Hook de fecha actual reactiva a medianoche y focus
```

> Nota: `src/lib/` mezcla módulos puros sin React con 3 módulos que sí dependen de React o del navegador (`useConfiguracion.js`, `useConfirmar.js`, `useHoy.js`, además de `descarga.js` y `enfoque.js`).

---

## 3. Arquitectura y flujo de datos

La aplicación sigue una arquitectura **monolítica en cliente con estado centralizado en el componente raíz (`App` en `src/cuaderno_academico.jsx`)** y flujo unidireccional hacia abajo mediante props y un único React Context (`ConfiguracionProvider`).

```mermaid
flowchart TD
    LS["localStorage (cuaderno-academico + copias)"] <--> ALM["src/lib/almacenamiento.js"]
    ALM --> APP["App (src/cuaderno_academico.jsx)"]
    APP --> CTX["ConfiguracionProvider (escala, formato, fmt)"]
    APP --> AV["AvisoDatos / RecuperacionDatos"]
    APP --> INI["Dashboard (inicio/)"]
    APP --> NOT["NotasModule (notas/)"]
    APP --> CAL["CalendarioModule (calendario/)"]
    APP --> AJU["AjustesModule (ajustes/)"]
    CTX -.-> INI
    CTX -.-> NOT
    CTX -.-> AJU
    INI --> LIBV["inicioVista.js / respaldo.js / fechas.js"]
    NOT --> LIBN["calculos.js / materiaVista.js / escala.js"]
    CAL --> LIBC["calendarioVista.js / fechas.js / datos.js"]
    AJU --> LIBE["cambioEscala.js / escala.js / almacenamiento.js"]
```

### 3.1 Gestión de estado en `App` (`src/cuaderno_academico.jsx`)
- **Estado de dominio:** `materias`, `eventos`, `configuracion` (`{ escala, formato }`).
- **Estado de persistencia/seguridad:** `loaded`, `puedeGuardar`, `proteccion`, `estadoGuardado` (`normal | no_disponible | fallo | recuperado`), `copiaEscala`, `saneado`.
- **Estado de navegación:** `tab` (`inicio | notas | calendario | ajustes`), `focoMateriaId`, `focoFecha`, `accion`.
- **Sin router:** cambiar de pestaña desmonta el módulo anterior y monta el nuevo; `ErrorBoundary` usa `key={tab}` para aislar errores por sección.

### 3.2 Ciclo de carga y guardado
1. Al montar `App`, llama a `cargarDatos()`:
   - Nunca escribe en `localStorage` durante la lectura.
   - Si no hay acceso (`SecurityError`), devuelve `sin_acceso` y desactiva el guardado.
   - Si la clave no existe, carga `SEED_MATERIAS` en memoria (`vacio`).
   - Si JSON inválido, versión > `SCHEMA_ACTUAL` o migración fallida, devuelve `protegido` y muestra `RecuperacionDatos`.
   - Si necesita migrar (`v < 2`) o sanear valores/campos, exige crear una copia byte a byte del texto original (`copia-migracion` / `copia-saneamiento`). Si la copia falla, entra en `protegido` (`sin_copia`).
2. Cada cambio en `[materias, eventos, configuracion]` dispara un `useEffect` que serializa **todo el documento** y lo escribe en `localStorage`, verificando lectura de vuelta (`getItem === texto`).
3. Si falla el guardado, `estadoGuardado` pasa a `fallo` y se registra un listener `window.focus` para reintentar al volver a la pestaña.

### 3.3 Módulo de escala y cálculos
- `escala.js` actúa como **única fuente de verdad** (`exigirEscala` lanza `TypeError` si se omite o es inválida, impidiendo suposiciones silenciosas sobre `0–5`).
- `useConfiguracion.js` expone `{ configuracion, escala, formato, fmt }` a toda la interfaz; tampoco tiene valor por defecto fuera del provider.
- `calculos.js` es 100 % puro: calcula `notaAcumulada`, `notaMaxima`, `notaMinimaPosible`, `notaNecesaria` y `estadoKey` en función de proporciones del rango (`UMBRAL_BIEN = 0.6`, `UMBRAL_MEJORAR = 0.8`).
- `cambioEscala.js` es 100 % puro: separa el análisis de impacto de la aplicación de cambios (`convertir` / `conservar`).

### 3.4 Respaldo JSON
- Coexisten **dos capas de copias locales**:
  - `almacenamiento.js`: 4 claves `cuaderno-academico-copia-{migracion|saneamiento|reemplazo|escala}`, una copia más reciente por motivo, guardando el texto JSON crudo más `guardadoEn`.
  - `respaldo.js`: `cuaderno-academico-respaldo` (fecha del último backup manual) y `cuaderno-academico-anterior` (estado previo a una importación desde `PanelRespaldo`, con estructura propia).

### 3.5 Diseño y estilos
- Tokens centralizados en `src/tema.js`, verificados por `src/tema.test.js`.
- Combinación de clases Tailwind con estilos en línea (`style={{ color: C.ink }}`) para consumir los tokens.
- Estilos globales repetidos en un bloque `<style>` dentro de `cuaderno_academico.jsx:145-165` y tokens hexadecimales repetidos en `src/index.css:17-33`.

---

## 4. Evaluación de preparación para la visión futura

| Dimensión | Preparación actual | Evaluación honesta |
| --- | :---: | --- |
| **Lógica de cálculos y escala** | **Alta (9/10)** | Pura, desacoplada, sin valores fijos, muy bien probada. Lista para crecer hacia promedios ponderados y simuladores avanzados. |
| **Integridad y migraciones de datos** | **Alta (8/10)** | `schemaVersion`, copias previas y modo protegido son una base excepcional. Solo falta unificar las copias y endurecer validaciones puntuales. |
| **UI y componentes** | **Media (6.5/10)** | Limpios, legibles y consistentes visualmente, pero acoplados a estilos inline y a una navegación sin URL. Falta focus trap en `Dialogo`. |
| **Gestión de estado** | **Media-Baja (5/10)** | `useState` en `App` basta para 3 colecciones pequeñas, pero no escala a semestres, tareas, apuntes, filtros ni sincronización optimista/offline. |
| **Persistencia y sincronización** | **Baja (3/10)** | `localStorage` síncrono en un único JSON monolítico, sin sync entre pestañas, sin `updatedAt`, sin soft deletes, sin IDs UUID y con tope de ~5 MB. |
| **Calidad / Ingeniería** | **Media (6/10)** | Excelentes pruebas (700), pero sin linter, sin tipado (TS/JSDoc), sin cobertura medida y sin CI. |
| **Relaciones de dominio** | **Baja (3/10)** | Solo `Materia → Evaluacion`; `Evento` es una isla desconectada y no existe `Periodo/Semestre`. |

### Conclusión arquitectónica
**La lógica de dominio sí está lista para evolucionar; la capa de estado, navegación y persistencia NO está lista para cuentas, apuntes pesados ni sincronización multi-dispositivo**, y no debe forzarse todavía. Primero hay que consolidar la Etapa 1 (correcciones, tooling básico y modelo académico v3: semestres, créditos y vínculos materia↔evento) antes de evaluar IndexedDB, enrutamiento y backend.
