# Cuaderno académico

Aplicación web para estudiantes que permite **calcular las notas de cada materia** y **organizar las actividades académicas en un calendario**. Es un prototipo frontend: funciona completamente en el navegador, sin backend ni base de datos.

**Demo en línea:** <https://cuaderno-academico.vercel.app>

## Objetivo

Que cada estudiante pueda adaptar la aplicación a la forma en que le califican cada materia, entender con claridad qué necesita para aprobar y organizar sus próximos exámenes, trabajos y entregas.

## Funcionalidades

### Inicio

- Saludo según la hora y una frase que resume el día («Hoy tienes 1 actividad y 4 más en los próximos días»).
- **Hoy y esta semana:** los eventos de los próximos 7 días, agrupados por día; tocar uno abre el calendario en esa fecha, y su casilla permite **marcarlo como completado** sin salir de Inicio (queda tachado y la frase del día se actualiza: «¡Hoy ya cumpliste todo!»).
- **Mis materias:** barra de progreso y dato clave de cada una («Necesitas 2.79», «Máximo 2.75»…); las que más atención necesitan van primero.
- Acciones rápidas «Nueva materia» y «Nuevo evento» que abren directamente el formulario.
- **Respaldo de tus datos** (ver más abajo) y guía de uso (abierta solo la primera vez).

### Notas

- Crear materias, cada una con su propia estructura de evaluaciones (por ejemplo, tres cortes del 30 %, 30 % y 40 %, o parcial, talleres, proyecto y examen final).
- Agregar, renombrar, modificar y eliminar evaluaciones sin límite fijo; cada una tiene nombre, porcentaje y una nota (o queda pendiente).
- Validación de porcentajes en tiempo real: avisa cuando la distribución está completa, cuando falta distribuir una parte o cuando supera el 100 %.
- **Escala de calificación:** por defecto de 0.0 a 5.0 (se aprueba con 3.0, un decimal). Un 0.0 es una nota que se puede haber sacado y siempre puede digitarse; lo que no puede ser 0 es la **nota para aprobar**, que debe ser mayor que la mínima de la escala. La nota mínima para aprobar es una general del cuaderno y cada materia puede tener la suya («Usar la general» vuelve a la del cuaderno). Todo cálculo, indicador, campo y medidor usa la escala configurada, sin valores fijos. La escala se cambia en **Ajustes** (el engranaje del encabezado).
- **Panel de estado** con un mensaje según la situación y la nota necesaria en grande.
- **Medidor que también es el simulador** (se dibuja con la escala del cuaderno): zonas de dificultad, marca de lo que necesitas y «Nota proyectada» en vivo; es solo un ensayo y no modifica las notas reales.
- **Barra de evaluaciones:** una columna por evaluación (ancho = su porcentaje, altura = su nota) con la línea de la nota mínima; al tocarla se salta a su campo.
- Los porcentajes se limitan al rango 0–100 mientras se escriben. **Las notas nunca se recortan:** si una nota no cabe en la escala se conserva tal cual, se señala junto al campo, se deja fuera del cálculo y la materia pasa a «Revisa tus notas» hasta que la corrijas.

### Ajustes

- **Escala de calificación configurable:** nota mínima y máxima de la escala, nota mínima para aprobar y decimales permitidos (0.0–5.0, 1.0–5.0, 0–10, 0–100, 1–7 o cualquiera que necesites; hay botones para las más usadas). Todo se valida mientras escribes: la máxima debe ser mayor que la mínima, la nota para aprobar mayor que la mínima de la escala y sin más decimales de los permitidos.
- **Formato de las notas:** separador decimal (punto o coma) y mostrar o no la escala junto a la nota («4,2 / 5»). Solo cambia cómo se ven los números, no las notas.
- **Cambiar de escala con notas ya registradas:** antes de aplicar se muestra una vista previa con ejemplos reales de tus notas y eliges entre **convertirlas proporcionalmente** (3.5 de 0–5 pasa a 70 de 0–100) o **conservar sus valores**. Si al conservar alguna nota (o nota para aprobar de una materia) no cabe en la escala nueva, tienes que decidir qué hacer con cada una (llevarla al límite o dejarla sin nota) y no se puede aplicar hasta resolverlas todas: nunca queda una configuración incoherente. Cambiar solo la nota para aprobar, los decimales o el formato no reinterpreta ninguna nota y se aplica directo.
- **Volver atrás:** antes de cada cambio de escala se guarda una copia de todos tus datos tal como estaban. En Ajustes puedes volver a ella; lo que tenías en ese momento queda guardado en su lugar, así que se puede ir y volver sin perder nada. Si no se puede guardar la copia, no se cambia nada.

### Calendario

- Vista mensual con navegación entre meses y vista **Agenda** (lista cronológica agrupada por día).
- En escritorio, cada día muestra etiquetas de color por prioridad con el título del evento (la hora en el tooltip) y un «+» al pasar el cursor para crear un evento justo en ese día. En el celular se muestran puntos de color.
- Crear, ver, editar y eliminar eventos con título, fecha, hora opcional, tipo, prioridad y descripción opcional.
- Tipos de evento: Examen, Parcial, Quiz, Taller, Trabajo, Proyecto, Entrega, Presentación, Tarea y Otro.
- **Eventos completados:** una casilla en cada evento (panel del día, agenda e Inicio) los marca como hechos; se ven tachados y atenuados, y no cuentan como pendientes. Es reversible con otro toque.
- Al guardar un evento, el calendario se mueve a su fecha. El «hoy» se actualiza solo al pasar la medianoche.

### Respaldo de tus datos

- **Descargar respaldo:** genera un archivo `cuaderno-respaldo-AAAA-MM-DD.json` con todas tus materias y eventos, y recuerda cuándo lo hiciste.
- **Importar desde archivo:** valida el archivo con las mismas reglas que protegen los datos guardados, muestra una vista previa (cuántas materias y eventos contiene) y **pide confirmación antes de reemplazar** tus datos actuales.
- Antes de reemplazar se guarda una copia de lo que tenías, y puedes volver a esos datos (con doble clic) desde la misma tarjeta.
- Sirve para no perder tus datos y para llevarlos a otro dispositivo.

### Teléfonos y tablets

- Barra de navegación inferior y botón flotante «+» en pantallas angostas (en pantallas anchas se mantiene la navegación superior).
- En **cualquier dispositivo táctil** (teléfono o tablet, de cualquier ancho) los botones y campos miden al menos 44 px y los campos usan 16 px para evitar el zoom automático de Safari; con mouse conservan su tamaño compacto.
- La tabla de evaluaciones se convierte en tarjetas con etiquetas visibles.

### Diseño y accesibilidad

- Identidad en verde pino sobre papel crema, tarjetas suaves, ilustraciones simples en los estados vacíos y animaciones cortas (se desactivan con «reducir movimiento»).
- Eliminar materias y evaluaciones se confirma con doble clic (el primer toque «arma» el botón y se desarma solo a los pocos segundos); los eventos piden una confirmación «Sí / No».
- Todo el texto cumple un contraste mínimo de 4.5:1 (verificado por pruebas automáticas), con foco visible y ventanas emergentes accesibles (se cierran con Escape).

## Cómo se calculan las notas

Todo se calcula con la escala del cuaderno: **mínimo** de la escala (*mín*), **máximo** (*máx*) y **nota para aprobar**.

- **Aporte** de una evaluación = nota × porcentaje.
- **Nota acumulada** = suma de los aportes de las evaluaciones que ya tienen nota (solo cuentan las notas que caben en la escala).
- **Porcentaje pendiente** = 100 % − porcentaje evaluado.
- **Nota necesaria** = (nota para aprobar − nota acumulada) ÷ (porcentaje pendiente ÷ 100).
- **Máximo posible** = acumulada + pendiente × *máx*. **Mínimo posible** («piso») = acumulada + pendiente × *mín*: en una escala que empieza en 1.0, lo que falta nunca aporta menos de 1.0.

El estado se decide por la **posición de lo que necesitas dentro del rango** de la escala, así significa lo mismo en 0–5, 1–5, 0–10 o 0–100:

| Estado | Cuándo se muestra |
| --- | --- |
| Aprobada | La nota acumulada ya iguala o supera la mínima, o el mínimo posible ya la alcanza (lo que falta solo suma). |
| Vas bien | Lo que necesitas está hasta el 60 % del rango de la escala. |
| Necesitas mejorar | Entre el 60 % y el 80 % del rango. |
| En riesgo | Por encima del 80 % del rango. |
| Ya no es posible aprobar | Ni con la nota máxima de la escala en todo lo pendiente se alcanza la nota mínima. |
| Revisa tus notas | Hay notas que no caben en la escala, o una nota para aprobar de materia fuera de la escala o igual a la mínima de la escala. No se cambian ni se cuentan; hay que corregirlas. |
| Sin evaluaciones | La materia todavía no tiene evaluaciones. |

En la escala predeterminada 0.0–5.0 los cortes del 60 % y el 80 % son los 3.0 y 4.0 de siempre; en una escala 1.0–5.0 serían 3.4 y 4.2.

**Redondeo:** las notas se guardan exactamente como se escriben y los cálculos usan precisión completa; el redondeo solo afecta a lo que se muestra (la mitad sube). Los resultados calculados se muestran con al menos 2 decimales, y «lo que necesitas» se redondea hacia arriba para no quedarse corto.

## Tecnologías

- [React](https://react.dev/) 18
- [Vite](https://vite.dev/) 6
- [Tailwind CSS](https://tailwindcss.com/) 3
- [lucide-react](https://lucide.dev/) (íconos)
- [Vitest](https://vitest.dev/), jsdom y Testing Library (pruebas, solo desarrollo)
- Tipografías Inter y Source Serif 4 (Google Fonts)

## Requisitos

- [Node.js](https://nodejs.org/) 18 o superior (incluye `npm`).
- Conexión a internet para cargar las tipografías; sin ella la aplicación funciona con las fuentes del sistema.

## Instalación

```bash
npm install
```

## Ejecución

```bash
npm run dev
```

Abre la dirección que aparece en la terminal (normalmente <http://localhost:5173>).

Otros comandos:

```bash
npm run test      # ejecuta las pruebas automáticas (vitest)
npm run build     # genera la versión de producción en la carpeta dist/
npm run preview   # sirve localmente la versión generada con build
```

## Pruebas

Las pruebas usan [Vitest](https://vitest.dev/), jsdom y Testing Library. Cubren los cálculos y estados de las materias, la validación de datos guardados, las fechas (incluido el cambio de día a medianoche) y los flujos principales de la interfaz. Como jsdom no aplica CSS, el diseño responsivo (tamaños, desbordes, barra inferior) se revisa a mano o en un navegador real.

## Estructura de carpetas

```text
cuaderno-academico/
├── index.html               # Página de entrada y carga de tipografías
├── package.json             # Dependencias y comandos
├── vite.config.js           # Configuración de Vite y de las pruebas
├── tailwind.config.js       # Configuración de Tailwind (radios con nombre)
├── postcss.config.js        # Configuración de PostCSS
├── LICENSE                  # Licencia MIT
├── README.md
├── public/
│   └── favicon.svg          # Ícono de la pestaña
└── src/
    ├── main.jsx                 # Punto de entrada de React
    ├── index.css                # Tailwind, animaciones y estilo del medidor
    ├── tema.js                  # Colores, estados y sombras (la paleta verde)
    ├── cuaderno_academico.jsx   # App: navegación, estado y guardado
    ├── cuaderno_academico.test.jsx  # Pruebas de interfaz
    ├── tema.test.js             # Pruebas de contraste de la paleta
    ├── components/
    │   ├── ui.jsx, Dialogo.jsx, Ilustracion.jsx, ErrorBoundary.jsx
    │   ├── inicio/              # Saludo, hoy y esta semana, materias, respaldo, guía
    │   ├── notas/               # Materias, panel de estado, medidor, barra, evaluaciones
    │   └── calendario/          # Cuadrícula del mes, eventos y formulario
    └── lib/                     # Lógica pura, sin React, con sus pruebas (*.test.js)
        ├── escala.js            # Escala de calificación: validación, redondeo, formato, umbrales (única fuente de verdad)
        ├── cambioEscala.js      # Cambiar de escala: conversión proporcional, vista previa y decisiones
        ├── calculos.js          # Cálculo de notas y estados (siempre con la escala recibida)
        ├── useConfiguracion.js  # Contexto que reparte la configuración a la interfaz
        ├── datos.js             # Modelo de datos y validación de lo guardado
        ├── almacenamiento.js    # Guardado versionado, migraciones y copias de seguridad
        ├── respaldo.js          # Crear, leer y validar respaldos
        ├── materiaVista.js, inicioVista.js, calendarioVista.js   # Textos y datos de cada pantalla
        ├── fechas.js, useHoy.js, useConfirmar.js, enfoque.js, descarga.js
        └── ...
```

## Datos y configuración

- La aplicación **no usa backend, cuentas de usuario, variables de entorno ni claves**: no hay secretos que configurar.
- Los datos se guardan únicamente en el `localStorage` de tu navegador, bajo la clave `cuaderno-academico`. No se envían a ningún servidor.
- Por eso los datos pertenecen a cada navegador y dispositivo: no se sincronizan y se pierden si borras los datos del sitio. **Usa «Descargar respaldo»** para conservarlos y llevarlos a otro dispositivo.
- Además de los datos, el navegador guarda la fecha del último respaldo (`cuaderno-academico-respaldo`) y, tras una importación, una copia de lo anterior (`cuaderno-academico-anterior`).
- Al cargar o importar, los datos se validan. Lo que se corrija o se quite se avisa y antes se guarda una copia del original (ver «Protección de los datos»). Si el navegador no permite guardar, la aplicación sigue funcionando pero **no conserva los cambios y te lo avisa** de forma visible.
- Para empezar de cero, borra los datos del sitio desde la configuración del navegador.

### Protección de los datos

- Lo guardado lleva un número de versión (`schemaVersion`) y se actualiza con migraciones controladas. **Leer nunca escribe**: los datos solo se vuelven a guardar cuando la carga fue sana.
- La versión 2 de lo guardado incluye la **configuración de la escala**. Al abrir un cuaderno de antes pasa a la escala 0.0–5.0 que ya usaba, así que no cambia ninguna nota ni ningún resultado; antes se guarda una copia del original. La nota mínima de cada materia que era igual a la general (3.0) pasa a «usa la general».
- **El respaldo y la copia «anterior» llevan la escala del cuaderno.** Un respaldo hecho con otra escala avisa antes de importar (y, al confirmar, el cuaderno pasa a esa escala); un respaldo sin escala (de versiones anteriores) se lee con la tuya y se señala cualquier nota que no quepa. Un respaldo con una escala inválida se importa sin ella, conservando la tuya.
- Si los datos están dañados, son de una versión más nueva o no se pueden actualizar, la app **no guarda nada** y muestra la pantalla «Protegimos tus datos», donde puedes descargar tus datos originales, importar un respaldo o empezar de cero.
- Antes de cambiar cualquier cosa de lo guardado (actualizar el formato, quitar elementos inválidos, **corregir un valor existente**, como una nota fuera de rango, o descartar un campo que la app no conoce, en cualquier nivel de los datos) se guarda una copia del original, idéntica al texto guardado. Si esa copia no se puede guardar, no se cambia nada.
- Las copias viven en el `localStorage` del navegador, una por motivo: `cuaderno-academico-copia-migracion`, `cuaderno-academico-copia-saneamiento`, `cuaderno-academico-copia-reemplazo` (antes de importar un respaldo o empezar de cero desde la pantalla de recuperación) y `cuaderno-academico-copia-escala` (antes de cada cambio de escala; es la que usa «Volver a los datos de antes» en Ajustes). **Cada motivo conserva únicamente la copia más reciente**: una segunda situación del mismo tipo reemplaza a la anterior. Un historial de copias y una pantalla para recuperarlas están previstos para una etapa futura.
- Si el navegador no permite guardar (almacenamiento bloqueado, modo privado o sin espacio), la app muestra un aviso visible en la parte superior, con la opción de descargar un respaldo. El aviso solo desaparece cuando se comprueba que el guardado vuelve a funcionar.
- Al importar un respaldo, se guarda antes una copia de tus datos actuales para poder volver atrás. Si esa copia nueva no se puede crear, **no se importa nada, tus datos quedan intactos y la copia anterior que ya existiera no se borra**. Si el cuaderno está vacío no hay nada que proteger: no se crea copia y tampoco se pisa la anterior.

## Estado del proyecto

Prototipo funcional (versión 0.1.0). La lógica está separada de la interfaz y cubierta por pruebas automáticas, lo que permite agregar más adelante sincronización o un backend sin reescribir los cálculos.

## Autor

Jerónimo Castro Muñoz 

## Licencia

Distribuido bajo la licencia MIT. Consulta el archivo [LICENSE](LICENSE).
