# Arquitectura — Cuaderno Académico (`v0.1.0`)

> Basado en `main` en el commit **`b5c46fc`** (que integra `db0a61d`). Los cambios de los bloques 4B.1, 4B.2 y 4B.3 son locales y todavía no están integrados en `main`.

## 1. Stack tecnológico actual

### Dependencias de ejecución (`package.json` / `package-lock.json`)
| Paquete | Rango en `package.json` | Versión instalada | Uso |
| --- | --- | --- | --- |
| `react` | `^18.3.1` | `18.3.1` | Interfaz declarativa, estado local y Context API. |
| `react-dom` | `^18.3.1` | `18.3.1` | Montaje en `#root` y portales (`Dialogo`, `Fab`). |
| `lucide-react` | `^1.70.0` | `1.70.0` | Iconografía SVG. |

### Dependencias de desarrollo
| Paquete | Rango en `package.json` | Versión instalada | Uso |
| --- | --- | --- | --- |
| `vite` | `^6.4.5` | `6.4.6` | Servidor dev y bundler ESM (`base: "./"`). |
| `@vitejs/plugin-react` | `^4.7.0` | — | Soporte JSX / Fast Refresh. |
| `tailwindcss` | `^3.4.19` | `3.4.19` | Utilidades CSS y variante `tactil:` (`@media (pointer: coarse)`). |
| `postcss` / `autoprefixer` | `^8.5.6` / `^10.4.21` | — | Pipeline CSS. |
| `vitest` | `^5.1.2` | `5.1.2` | Runner de pruebas. |
| `jsdom` | `^31.0.1` | `31.0.1` | Entorno DOM simulado. |
| `@testing-library/react` | `^16.3.3` | `16.3.3` | Pruebas orientadas al usuario. |

*(Las versiones exactas de `@vitejs/plugin-react`, `postcss` y `autoprefixer` no se consultaron individualmente en `package-lock.json` en esta revisión.)*

- **Tipografías:** `Inter` y `Source Serif 4` (Google Fonts en `index.html`, con respaldo a fuentes del sistema).
- **Entorno:** Node.js `>=18`, ESM (`"type": "module"`).
- **Sin backend actual:** no hay API remota, base de datos, autenticación, variables de entorno ni secretos.

> **Nota sobre tecnologías futuras:** la evaluación de una posible arquitectura con **React 18, Vite, Tailwind CSS, Rust, Axum, Tokio, PostgreSQL y SQLx** está **aplazada**. No hay una migración en curso ni debe interpretarse como una decisión aprobada de implementación.

---

## 2. Separación de responsabilidades

Aunque es una aplicación cliente compacta, el código distingue seis áreas claras:

| Responsabilidad | Archivos principales | Qué hace |
| --- | --- | --- |
| **1. Lógica de dominio** | `src/lib/calculos.js`, `src/lib/escala.js`, `src/lib/cambioEscala.js`, `src/lib/datos.js`, `src/lib/fechas.js`, `src/lib/materiaVista.js`, `src/lib/inicioVista.js`, `src/lib/calendarioVista.js` | Funciones puras sin React: validación de escalas, redondeos, porcentajes (`formatearPorcentaje`, `distribucionExcedida`), fechas reales (`esFechaIsoValida`), saneamiento y textos de dominio. |
| **2. Configuración académica** | `src/lib/escala.js`, `src/lib/useConfiguracion.js`, `src/components/ajustes/AjustesModule.jsx`, `DialogoCambioEscala.jsx` | Fuente única de verdad de `{ escala, formato }` repartida por Context API (`exigirEscala` y `useConfiguracion` fallan si falta). Incluye asistente de cambio de escala y protección de borrador local. |
| **3. Componentes e interfaz** | `src/components/*`, `src/tema.js`, `src/index.css` | Pantallas (`inicio/`, `notas/`, `calendario/`, `ajustes/`), primitivos compartidos (`ui.jsx`, `Ilustracion.jsx`, `ErrorBoundary.jsx`) y `Dialogo.jsx` (portal accesible con focus trap y restauración del foco). |
| **4. Persistencia local** | `src/lib/almacenamiento.js` | Lectura/escritura en `localStorage` bajo `cuaderno-academico` (`SCHEMA_ACTUAL = 2`), migraciones puras (`0 → 1 → 2`), verificación de lectura tras escribir y regla «leer nunca escribe». |
| **5. Respaldos y recuperación** | `src/lib/respaldo.js`, `src/lib/descarga.js`, `src/components/inicio/PanelRespaldo.jsx`, `ModalImportar.jsx`, `src/components/RecuperacionDatos.jsx` | Exportación/importación JSON con validación estricta de versiones y listas, reporte de `ignorados` y `corregidos`, comparación completa de `escala` (incluidos `decimales`) y `formato`, copia `anterior`, cuatro copias por motivo y pantalla «Protegimos tus datos». |
| **6. Sincronización entre pestañas** | `src/cuaderno_academico.jsx`, `src/lib/almacenamiento.js` (`leerDatosExternos`), `src/components/AvisoDatos.jsx` | Sincronización **solo entre pestañas del mismo navegador y origen** mediante `StorageEvent` (`cuaderno-academico` y `key === null` si `clear()` borró la clave), validación en almacén en memoria, detección de conflictos y pausa del guardado automático. |

> *Nota estructural:* `src/lib/` agrupa actualmente la lógica pura junto con tres hooks de React (`useConfiguracion.js`, `useConfirmar.js`, `useHoy.js`) y dos utilidades de navegador (`descarga.js`, `enfoque.js`).

---

## 3. Estructura del repositorio

```text
cuaderno-academico/
├── index.html
├── package.json / package-lock.json
├── vite.config.js                # base "./", test env jsdom
├── tailwind.config.js            # radios con nombre y variante tactil:
├── postcss.config.js
├── docs/                         # VISION, ESTADO_ACTUAL, ARQUITECTURA, HOJA_DE_RUTA, MODELO_DE_DATOS
├── public/favicon.svg
└── src/
    ├── main.jsx
    ├── index.css
    ├── tema.js / tema.test.js
    ├── cuaderno_academico.jsx / cuaderno_academico.test.jsx
    ├── components/
    │   ├── ui.jsx, Ilustracion.jsx, ErrorBoundary.jsx
    │   ├── Dialogo.jsx / Dialogo.test.jsx
    │   ├── AvisoDatos.jsx, RecuperacionDatos.jsx
    │   ├── inicio/               # Dashboard, Saludo, PanelSemana, PanelMaterias, PanelRespaldo, ModalImportar, GuiaUso
    │   ├── notas/                # NotasModule, MateriaCard, MateriaDetalle, PanelEstado, MedidorNota, BarraEvaluaciones, EvaluacionRow, CampoNotaMinima
    │   ├── calendario/           # CalendarioModule, CuadriculaMes, EventoItem, EventoModal, CasillaCompletado
    │   └── ajustes/              # AjustesModule, DialogoCambioEscala
    └── lib/                      # escala, cambioEscala, calculos, datos, almacenamiento, respaldo,
                                  # materiaVista, inicioVista, calendarioVista, fechas, descarga, enfoque,
                                  # useConfiguracion, useConfirmar, useHoy (+ *.test.js)
```

---

## 4. Flujo de datos y persistencia

```mermaid
flowchart TD
    LS["localStorage (cuaderno-academico + copias)"] <--> ALM["almacenamiento.js"]
    ALM --> APP["App (cuaderno_academico.jsx)"]
    ST["Evento storage (otra pestaña)"] --> APP
    APP --> EXT["leerDatosExternos (Map en memoria)"]
    EXT --> APP
    APP --> CTX["ConfiguracionProvider (escala, formato, fmt)"]
    APP --> AV["AvisoDatos / RecuperacionDatos"]
    APP --> INI["Dashboard (inicio/)"]
    APP --> NOT["NotasModule (notas/)"]
    APP --> CAL["CalendarioModule (calendario/)"]
    APP --> AJU["AjustesModule (ajustes/)"]
    CTX -.-> INI
    CTX -.-> NOT
    CTX -.-> AJU
```

### 4.1 Estado centralizado en `App` (`src/cuaderno_academico.jsx`)
- **Dominio:** `materias`, `eventos`, `configuracion`.
- **Persistencia y seguridad:** `loaded`, `puedeGuardar`, `proteccion`, `estadoGuardado` (`normal | no_disponible | fallo | recuperado`), `copiaEscala`, `saneado`, `conflicto`.
- **Refs de control:** `ultimoPersistidoRef` (último JSON crudo leído/escrito por esta pestaña), `skipGuardarRef` (evita reescrituras tras sincronización/carga limpia), `forzarGuardadoRef` (usado al salir explícitamente de modo protegido) y `estadoActualRef` (evita re-suscribir el listener `storage` en cada render).
- **Navegación sin router:** `tab` (`inicio | notas | calendario | ajustes`), `focoMateriaId`, `focoFecha`, `accion`. `ErrorBoundary` usa `key={tab}`.

### 4.2 Guardado y sincronización segura entre pestañas
1. **Guardado automático:** se ejecuta ante cambios en `[materias, eventos, configuracion]` solo si `loaded && puedeGuardar && !conflicto`. Antes de escribir verifica `almacen.getItem(CLAVE_DATOS) === ultimoPersistidoRef.current`; si otra pestaña escribió antes de que llegara el evento `storage`, aborta la escritura y activa `conflicto`.
2. **Evento `storage`:** escucha `window` una sola vez y se elimina al desmontar. Atiende `e.key === CLAVE_DATOS` y `e.key === null` (solo si `CLAVE_DATOS` pasó a `null`), ignora otras claves y `sessionStorage`, y no actúa mientras `proteccion` esté activa.
3. **Validación sin efectos:** `leerDatosExternos(crudo)` ejecuta `cargarDatos` sobre un `Map` temporal. Nunca escribe en `localStorage` ni altera los bytes de la otra pestaña.
4. **Decisión:**
   - Externo `protegido` (`ilegible`, `incompatible`, `eliminado`, etc.) → `conflicto.tipo = "externo_invalido"`, conserva estado local y pausa guardado.
   - Sin cambios locales pendientes, sin conflicto previo y externo limpio (`!migrado && descartados + corregidos === 0`) → aplica estado externo con `skipGuardarRef = true`.
   - En cualquier otro caso (cambios locales, fallo de guardado o migración/saneamiento externo) → `conflicto.tipo = "conflicto"`, pausa guardado y bloquea `aplicarCambioDeEscala` y `deshacerCambioDeEscala` hasta resolución explícita.
5. **Borrador en `AjustesModule`:** usa `borradorPendiente` / `borradorRef` para no sobrescribir los campos si la escala cambia externamente mientras el usuario edita.

### 4.3 Limitación inherente de `localStorage`
- `getItem` + `setItem` en `localStorage` **no** forman una transacción atómica entre procesos (no existe compare-and-swap nativo). La protección actual reduce enormemente el riesgo de sobrescrituras silenciosas, pero carreras de sub-milisegundo entre pestañas siguen siendo una limitación del almacenamiento web síncrono.

---

## 5. Evaluación actual de la arquitectura

- **Fortalezas:** dominio de escalas, cálculos y migraciones puros y muy probados (745 pruebas verificadas sobre `db0a61d` / `main` `b5c46fc`; 748 en la copia local tras 4B.3); protección real frente a corrupción, distribuciones > 100 %, pérdida de configuración en respaldos y conflictos entre pestañas; accesibilidad sólida en paleta y diálogos.
- **Limitaciones frente a etapas futuras:** estado global concentrado en `App`, navegación sin URL, `localStorage` síncrono monolítico (~5 MB), IDs generados con `Math.random()`, ausencia de entidad `Periodo/Semestre` y de relación `Evento ↔ Materia`, y dos mecanismos paralelos de copia (`cuaderno-academico-anterior` vs. `cuaderno-academico-copia-*`).
