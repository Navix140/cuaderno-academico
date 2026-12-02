# Cuaderno académico

Aplicación web para estudiantes que permite **calcular las notas de cada materia** y **organizar las actividades académicas en un calendario**. Es un prototipo frontend: funciona completamente en el navegador, sin backend ni base de datos.

**Demo en línea:** <https://cuaderno-academico.vercel.app>

## Objetivo

Que cada estudiante pueda adaptar la aplicación a la forma en que le califican cada materia, entender con claridad qué necesita para aprobar y organizar sus próximos exámenes, trabajos y entregas.

## Funcionalidades

### Notas

- Crear materias, cada una con su propia estructura de evaluaciones (por ejemplo, tres cortes del 30 %, 30 % y 40 %, o parcial, talleres, proyecto y examen final).
- Agregar, renombrar, modificar y eliminar evaluaciones sin límite fijo; cada una tiene nombre, porcentaje y una nota (o queda pendiente).
- Validación de porcentajes en tiempo real: avisa cuando la distribución está completa, cuando falta distribuir una parte o cuando supera el 100 %.
- Cálculo automático de la nota acumulada, el porcentaje evaluado, el porcentaje pendiente y la nota necesaria para aprobar.
- Nota mínima de aprobación configurable por materia (3.0 por defecto, en escala de 0.0 a 5.0).
- Estado visual de cada materia (ver la tabla más abajo).
- Simulador: permite probar «¿qué pasa si saco X?» en el porcentaje pendiente sin modificar las notas reales.
- Las notas se limitan al rango 0–5 y los porcentajes al rango 0–100 mientras se escriben.

### Calendario

- Vista mensual con navegación entre meses.
- Crear, ver, editar y eliminar eventos con título, fecha, hora opcional, tipo, prioridad y descripción opcional.
- Tipos de evento: Examen, Parcial, Quiz, Taller, Trabajo, Proyecto, Entrega, Presentación, Tarea y Otro.
- Panel del día seleccionado con todos sus eventos («Hoy», «Mañana» o el día de la semana); si no hay ninguno, lo indica.
- Vista **Agenda**: lista cronológica de lo próximo, agrupada por día, con opción de incluir los eventos anteriores.
- El «hoy» se actualiza solo al pasar la medianoche o al volver a la pestaña.

### Uso en celular

- Barra de navegación inferior y botón flotante «+» para la acción principal de cada sección (en escritorio se mantiene la navegación superior).
- Zonas táctiles de al menos 44 px y campos de 16 px para evitar el zoom automático de Safari en iPhone.
- La tabla de evaluaciones se convierte en tarjetas con etiquetas visibles.
- Colores de texto ajustados para un contraste mínimo de 4.5:1 y foco visible con teclado.

### Inicio

- Resumen de las materias que más atención necesitan y de las próximas actividades, con acceso directo a cada una.
- Guía de uso desplegable (se abre sola la primera vez).

## Cómo se calculan las notas

- **Aporte** de una evaluación = nota × porcentaje.
- **Nota acumulada** = suma de los aportes de las evaluaciones que ya tienen nota.
- **Porcentaje pendiente** = 100 % − porcentaje evaluado.
- **Nota necesaria** = (nota mínima − nota acumulada) ÷ (porcentaje pendiente ÷ 100).

| Estado | Cuándo se muestra |
| --- | --- |
| Aprobada | La nota acumulada ya iguala o supera la mínima. |
| Vas bien | Necesitas hasta 3.0 en lo que falta. |
| Necesitas mejorar | Necesitas entre 3.0 y 4.0 en lo que falta. |
| En riesgo | Necesitas entre 4.0 y 5.0 en lo que falta. |
| Ya no es posible aprobar | Ni con 5.0 en todo lo pendiente se alcanza la nota mínima. |
| Sin evaluaciones | La materia todavía no tiene evaluaciones. |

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
├── tailwind.config.js       # Configuración de Tailwind
├── postcss.config.js        # Configuración de PostCSS
├── LICENSE                  # Licencia MIT
├── README.md
├── public/
│   └── favicon.svg          # Ícono de la pestaña
└── src/
    ├── main.jsx                 # Punto de entrada de React
    ├── index.css                # Activa Tailwind
    ├── cuaderno_academico.jsx   # Interfaz (Inicio, Notas y Calendario)
    ├── cuaderno_academico.test.jsx  # Pruebas de interfaz
    └── lib/
        ├── calculos.js          # Cálculo de notas y estados (puro)
        ├── datos.js             # Modelo de datos y validación de lo guardado
        ├── fechas.js            # Utilidades de fechas
        ├── useHoy.js            # «Hoy» que se actualiza a medianoche
        └── *.test.js            # Pruebas de lógica
```

## Datos y configuración

- La aplicación **no usa backend, cuentas de usuario, variables de entorno ni claves**: no hay secretos que configurar.
- Los datos se guardan únicamente en el `localStorage` de tu navegador, bajo la clave `cuaderno-academico`. No se envían a ningún servidor.
- Por eso los datos pertenecen a cada navegador y dispositivo: no se sincronizan, y se pierden si borras los datos del sitio.
- Al cargar, los datos guardados se validan y se corrigen si vienen dañados. Si el navegador no permite guardar, la aplicación sigue funcionando pero no conserva los cambios.
- Para empezar de cero, borra los datos del sitio desde la configuración del navegador.

## Estado del proyecto

Prototipo funcional (versión 0.1.0). El código está organizado para poder agregar persistencia o un backend más adelante.

## Autor

Jerónimo Castro Muñoz 

## Licencia

Distribuido bajo la licencia MIT. Consulta el archivo [LICENSE](LICENSE).
