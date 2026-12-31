# Cuaderno Académico

**Tu vida académica, en un solo lugar.**

Aplicación web para estudiantes universitarios de Latinoamérica que permite **calcular las notas de cada materia**, **simular escenarios** y **organizar actividades académicas en un calendario**. Actualmente funciona completamente en el navegador (`v0.1.0`), sin backend, sin cuentas ni base de datos remota.

**Demo en línea:** <https://cuaderno-academico.vercel.app>

## Objetivo

Que cada estudiante pueda adaptar la aplicación a la forma en que le califican cada materia, entender con claridad qué necesita para aprobar, proteger sus datos y organizar sus próximos exámenes, trabajos y entregas.

## Funcionalidades actuales

### Inicio

- Saludo según la hora y una frase que resume el día («Hoy tienes 1 actividad y 4 más en los próximos días»).
- **Hoy y esta semana:** los eventos de los próximos 7 días, agrupados por día; tocar uno abre el calendario en esa fecha, y su casilla permite **marcarlo como completado** sin salir de Inicio (queda tachado y la frase del día se actualiza: «¡Hoy ya cumpliste todo!»).
- **Mis materias:** barra de progreso y dato clave de cada una («Necesitas 2.79», «Máximo 2.75», «Porcentajes 120%»…); las materias con notas o porcentajes por revisar van primero.
- Acciones rápidas «Nueva materia» y «Nuevo evento» que abren directamente el formulario.
- **Respaldo de tus datos** (ver más abajo) y guía de uso (abierta solo la primera vez).

### Notas

- Crear, **renombrar** (con validación de nombre vacío, solo espacios y duplicados respecto a otras materias) y eliminar materias, cada una con su propia estructura de evaluaciones.
- Agregar, renombrar, modificar y eliminar evaluaciones sin límite fijo; cada una tiene nombre, porcentaje y una nota (o queda pendiente).
- **Validación de porcentajes en tiempo real:** avisa cuando la distribución está completa, cuando falta distribuir una parte (mostrando decimales reales con `formatearPorcentaje`) o cuando supera el 100 %. Si supera el 100 %, la materia pasa al estado **«Revisa los porcentajes»**, oculta la nota necesaria y el simulador, muestra `—` en *Nota acumulada* y *Máximo posible* y conserva editables todas las evaluaciones hasta que la suma vuelva a ser válida.
- **Escala de calificación:** por defecto de 0.0 a 5.0 (se aprueba con 3.0, un decimal). Un 0.0 es una nota válida en esa escala; la **nota para aprobar** debe ser mayor que la mínima de la escala. La nota mínima para aprobar es una general del cuaderno y cada materia puede tener la suya («Usar la general» vuelve a la del cuaderno). La escala se cambia en **Ajustes** (el engranaje del encabezado).
- **Panel de estado** con un mensaje según la situación y la nota necesaria en grande.
- **Medidor que también es el simulador** (se dibuja con la escala del cuaderno): zonas de dificultad, marca de lo que necesitas y «Nota proyectada» en vivo; es solo un ensayo y no modifica las notas reales.
- **Barra de evaluaciones:** una columna por evaluación (ancho = su porcentaje, altura = su nota) con la línea de la nota mínima; al tocarla se salta a su campo.
- Los porcentajes se limitan al rango 0–100 mientras se escriben. **Las notas nunca se recortan:** si una nota no cabe en la escala se conserva tal cual, se señala junto al campo, se deja fuera del cálculo y la materia pasa a «Revisa tus notas» hasta que la corrijas.

### Ajustes

- **Escala de calificación configurable:** nota mínima y máxima de la escala, nota mínima para aprobar y decimales permitidos (`0` a `4`; presets para `0.0–5.0`, `1.0–5.0`, `0–10`, `0–100`, `1–7` o personalizada). Todo se valida mientras escribes. Al cambiar `min`, `max` o `decimales` (si no editaste manualmente la aprobación), la sugerencia proporcional se redondea a los decimales configurados.
- **Formato de las notas:** separador decimal (punto o coma) y mostrar o no la escala junto a la nota («4,2 / 5»). Solo cambia cómo se ven los números, no las notas. El ejemplo de formato se interpola dentro del rango configurado.
- **Cambiar de escala con notas ya registradas:** antes de aplicar se muestra una vista previa con ejemplos reales y eliges entre **convertirlas proporcionalmente** o **conservar sus valores**. Si al conservar alguna nota o nota mínima propia no cabe en la escala nueva, hay que decidir qué hacer con cada una antes de aplicar.
- **Protección del borrador de escala:** si estás editando la escala sin haberla aplicado y otra pestaña guarda una escala distinta, tu borrador se conserva hasta que decidas aplicarlo o descartarlo.
- **Volver atrás:** antes de cada cambio de escala se guarda una copia de todos tus datos tal como estaban. En Ajustes puedes volver a ella (intercambiando copias para poder ir y volver). Si no se puede guardar la copia o hay un conflicto abierto entre pestañas, el cambio y la reversión quedan bloqueados.

### Calendario

- Vista mensual con navegación entre meses y vista **Agenda** (lista cronológica agrupada por día).
- En escritorio, cada día muestra etiquetas de color por prioridad con el título del evento (la hora en el tooltip) y un «+» al pasar el cursor para crear un evento justo en ese día. En el celular se muestran puntos de color.
- Crear, ver, editar y eliminar eventos con título, fecha real del calendario (incluye validación de años bisiestos), hora opcional, tipo, prioridad y descripción opcional.
- Tipos de evento: Examen, Parcial, Quiz, Taller, Trabajo, Proyecto, Entrega, Presentación, Tarea y Otro.
- **Eventos completados:** una casilla en cada evento (panel del día, agenda e Inicio) los marca como hechos; se ven tachados y atenuados, y no cuentan como pendientes.
- Al guardar un evento, el calendario se mueve a su fecha. El «hoy» se actualiza solo al pasar la medianoche.

### Respaldo de tus datos

- **Descargar respaldo:** genera un archivo `cuaderno-respaldo-AAAA-MM-DD.json` con todas tus materias, eventos y **configuración** (escala y formato), y recuerda cuándo lo hiciste. El respaldo de emergencia del aviso superior también incluye la configuración.
- **Importar desde archivo:** valida versión, listas y estructura con las mismas reglas que protegen los datos guardados (incluyendo validación real de fechas). Muestra una vista previa con materias, eventos, elementos omitidos, **valores ajustados (`corregidos`)** y diferencias de escala (incluyendo `decimales`) y de `formato`, y pide confirmación antes de reemplazar.
- Antes de reemplazar se guarda una copia de lo que tenías (`cuaderno-academico-anterior`), y puedes volver a esos datos con doble clic desde la misma tarjeta.
- Sirve para no perder tus datos y para llevarlos manualmente a otro dispositivo.

### Teléfonos y tablets

- Barra de navegación inferior y botón flotante «+» en pantallas angostas (en pantallas anchas se mantiene la navegación superior).
- En **cualquier dispositivo táctil** (`pointer: coarse`) los botones y campos miden al menos 44 px y los campos usan 16 px para evitar el zoom automático de Safari; con mouse conservan su tamaño compacto.
- La tabla de evaluaciones se convierte en tarjetas con etiquetas visibles.

### Diseño y accesibilidad

- Identidad en verde pino sobre papel crema, tarjetas suaves, ilustraciones simples en los estados vacíos y animaciones cortas (se desactivan con `prefers-reduced-motion`).
- Eliminar materias y evaluaciones se confirma con doble clic (auto-desarme en 4 s); los eventos piden una confirmación «Sí / No».
- Todo el texto de la paleta cumple un contraste mínimo de 4.5:1 (verificado por pruebas automáticas en `src/tema.test.js`), con foco visible.
- **Diálogos accesibles (`Dialogo.jsx`):** entrada automática del foco al abrir, contención cíclica con `Tab` y `Shift + Tab` (focus trap), cierre con `Escape`, clic en el fondo y restauración del foco al elemento disparador al cerrar.

## Cómo se calculan las notas

Todo se calcula con la escala del cuaderno: **mínimo** de la escala (*mín*), **máximo** (*máx*) y **nota para aprobar**.

- **Aporte** de una evaluación = nota × porcentaje.
- **Nota acumulada** = suma de los aportes de las evaluaciones que ya tienen nota (solo cuentan las notas que caben en la escala).
- **Porcentaje pendiente** = `Math.max(0, 100 - porcentajeEvaluado)` (por contrato matemático, no se normalizan ni recortan porcentajes).
- **Nota necesaria** = (nota para aprobar − nota acumulada) ÷ (porcentaje pendiente ÷ 100).
- **Máximo posible** = acumulada + pendiente × *máx*. **Mínimo posible** («piso») = acumulada + pendiente × *mín*.

| Estado | Cuándo se muestra |
| --- | --- |
| Aprobada | La nota acumulada ya iguala o supera la mínima, o el mínimo posible ya la alcanza (lo que falta solo suma). |
| Vas bien | Lo que necesitas está hasta el 60 % del rango de la escala. |
| Necesitas mejorar | Entre el 60 % y el 80 % del rango. |
| En riesgo | Por encima del 80 % del rango. |
| Ya no es posible aprobar | Ni con la nota máxima de la escala en todo lo pendiente se alcanza la nota mínima. |
| Revisa tus notas | Hay notas que no caben en la escala, o una nota para aprobar de materia fuera de la escala o igual/menor a la mínima. Tiene prioridad sobre el exceso de porcentajes. |
| Revisa los porcentajes | La suma de porcentajes de las evaluaciones supera el 100 % (con tolerancia `1e-6`). Se ocultan `notaNecesaria`, acumulada, máximo y simulador hasta corregir la suma. |
| Sin evaluaciones | La materia todavía no tiene evaluaciones. |

En la escala predeterminada 0.0–5.0 los cortes del 60 % y el 80 % son 3.0 y 4.0; en 1.0–5.0 son 3.4 y 4.2.

**Redondeo:** las notas se guardan tal como se escriben y los cálculos usan precisión completa; el redondeo solo afecta a la presentación (la mitad sube). Los resultados calculados se muestran con al menos 2 decimales, y «lo que necesitas» se redondea hacia arriba. Los porcentajes se presentan con `formatearPorcentaje` (hasta 2 decimales sin ceros de más, y `<0.01` para valores positivos menores a `0.01`).

## Tecnologías

- [React](https://react.dev/) 18
- [Vite](https://vite.dev/) 6
- [Tailwind CSS](https://tailwindcss.com/) 3
- [lucide-react](https://lucide.dev/) (íconos)
- [Vitest](https://vitest.dev/), jsdom y Testing Library (pruebas, solo desarrollo)
- Tipografías Inter y Source Serif 4 (Google Fonts)

> **Nota sobre arquitectura futura:** la evaluación de una posible arquitectura con React 18, Vite, Tailwind CSS, Rust, Axum, Tokio, PostgreSQL y SQLx está **aplazada**. No existe una migración en curso ni se ha aprobado su implementación.

## Requisitos

- [Node.js](https://nodejs.org/) `22.22.2+` (línea 22), `24.15.0+` (línea 24) o `26+` (incluye `npm`).
- Conexión a internet para cargar las tipografías; sin ella la aplicación funciona con las fuentes del sistema.

## Instalación y ejecución

```bash
npm install
npm run dev       # servidor local (normalmente http://localhost:5173)
npm run test      # ejecuta las pruebas automáticas (vitest run)
npm run build     # genera la versión de producción en dist/
npm run preview   # sirve localmente la versión generada con build
```

## Pruebas

La suite verificada en `main` (`b5c46fc`, que integra `db0a61d`) cuenta con **16 archivos y 745 pruebas aprobadas** (`vitest run`). En el estado local posterior al Bloque 4B.3 (aún sin integrar en `main`), la última ejecución reportó **16 archivos y 748 pruebas aprobadas**. Cubre cálculos y estados (incluido `revisar_porcentajes`), escala y cambio de escala, validación de datos y fechas reales, almacenamiento versionado y modo protegido, respaldos e importación, accesibilidad/foco de diálogos, contraste WCAG, sincronización entre pestañas con conflictos y los flujos principales de la interfaz. Como jsdom no aplica CSS, el diseño responsivo y la interacción táctil deben revisarse en navegadores reales.

## Estructura de carpetas

```text
cuaderno-academico/
├── index.html                     # Página de entrada y carga de tipografías
├── package.json                   # Dependencias y scripts (dev, build, preview, test)
├── vite.config.js                 # Configuración de Vite (base "./") y Vitest
├── tailwind.config.js             # Radios con nombre y variante tactil:
├── postcss.config.js
├── LICENSE                        # Licencia MIT
├── README.md
├── docs/                          # Visión, estado actual, arquitectura, hoja de ruta y modelo de datos
├── public/
│   └── favicon.svg
└── src/
    ├── main.jsx                   # Punto de entrada de React
    ├── index.css                  # Tailwind, animaciones y estilo del medidor
    ├── tema.js                    # Tokens de color, ESTADOS, prioridades, zonas y sombras
    ├── tema.test.js               # Pruebas de contraste WCAG
    ├── cuaderno_academico.jsx     # App: estado, navegación, persistencia y sync entre pestañas
    ├── cuaderno_academico.test.jsx # Pruebas de integración de interfaz
    ├── components/
    │   ├── ui.jsx, Dialogo.jsx, Dialogo.test.jsx, Ilustracion.jsx
    │   ├── ErrorBoundary.jsx, AvisoDatos.jsx, RecuperacionDatos.jsx
    │   ├── inicio/                # Saludo, semana, materias, respaldo, ModalImportar, guía
    │   ├── notas/                 # NotasModule, tarjetas, detalle, panel de estado, medidor, barra, filas
    │   ├── calendario/            # Cuadrícula del mes, agenda, casilla, evento y modal
    │   └── ajustes/               # AjustesModule y DialogoCambioEscala
    └── lib/                       # Lógica de dominio, utilidades del navegador y hooks de React (*.test.js)
        ├── escala.js              # Escala de calificación y formateador (única fuente de verdad)
        ├── cambioEscala.js        # Conversión proporcional, sugerencia redondeada y decisiones
        ├── calculos.js            # Cálculo de notas, estados y formatearPorcentaje
        ├── datos.js               # Constantes, SEED_MATERIAS, fechas reales y saneamiento
        ├── almacenamiento.js      # Guardado v2, migraciones, copias y leerDatosExternos
        ├── respaldo.js            # Crear, leer y validar respaldos + copia «anterior»
        ├── materiaVista.js, inicioVista.js, calendarioVista.js
        ├── fechas.js, enfoque.js, descarga.js
        └── useConfiguracion.js, useConfirmar.js, useHoy.js
```

## Datos, protección y sincronización entre pestañas

- **Sin backend ni cuentas:** no hay variables de entorno, claves ni servidor remoto. Todos los datos viven únicamente en el `localStorage` del navegador (`cuaderno-academico`).
- **No hay sincronización entre dispositivos:** los datos pertenecen a cada navegador y dispositivo. Usa **«Descargar respaldo»** para conservarlos o moverlos manualmente.
- **Sincronización entre pestañas del mismo navegador y origen:**
  - La app escucha el evento `storage` sobre `cuaderno-academico` (y `key === null` cuando `localStorage.clear()` elimina la clave principal).
  - Si **no** hay cambios locales pendientes y el dato externo es válido y limpio, la pestaña se actualiza sin recargar la página.
  - Si hay cambios locales pendientes, error previo de guardado, datos externos que requieren migración/saneamiento, datos inválidos/eliminados o conflicto ya abierto, **el guardado automático se pausa** y también se bloquean `aplicarCambioDeEscala` y `deshacerCambioDeEscala`. El usuario resuelve explícitamente desde la franja superior (*«Usar datos de la otra pestaña»*, *«Mantener mis datos»* con doble confirmación previa copia de respaldo, o *«Descargar respaldo»*).
  - Las ediciones de escala en curso en **Ajustes** se conservan ante cambios externos hasta aplicar o descartar el borrador.
- **Protección de datos:**
  - Esquema versionado (`schemaVersion = 2`) con migraciones controladas (`0 → 1 → 2`). **Leer nunca escribe**.
  - Ante datos dañados, versión futura o fallo al crear copia previa, entra en **«Protegimos tus datos»** y bloquea el guardado automático.
  - Claves adicionales: `cuaderno-academico-respaldo` (fecha del último respaldo manual), `cuaderno-academico-anterior` (copia previa a importación) y las cuatro copias por motivo `cuaderno-academico-copia-{migracion|saneamiento|reemplazo|escala}` (solo se conserva la más reciente por motivo).

## Documentación del proyecto

- [docs/VISION.md](./docs/VISION.md) — propósito, identidad y visión a largo plazo.
- [docs/ESTADO_ACTUAL.md](./docs/ESTADO_ACTUAL.md) — funcionalidades, pruebas y limitaciones vigentes.
- [docs/ARQUITECTURA.md](./docs/ARQUITECTURA.md) — tecnologías, estructura y flujo interno.
- [docs/HOJA_DE_RUTA.md](./docs/HOJA_DE_RUTA.md) — etapas oficiales de evolución (0 a 6).
- [docs/MODELO_DE_DATOS.md](./docs/MODELO_DE_DATOS.md) — esquema actual `v2`, claves y diseño conceptual futuro.

## Estado del proyecto

Prototipo funcional (`v0.1.0`) en **Etapa 1 — Consolidación técnica y funcional**.

## Autor

Jerónimo Castro Muñoz

## Licencia

Distribuido bajo la licencia MIT. Consulta el archivo [LICENSE](LICENSE).
