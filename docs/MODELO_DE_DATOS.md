# Modelo de datos — Cuaderno Académico

> Estado actual verificado en `src/lib/almacenamiento.js`, `src/lib/datos.js`, `src/lib/escala.js`, `src/lib/respaldo.js` y `src/lib/calculos.js` (`schemaVersion = 2`, referencia de `main`: **`b5c46fc`**, que integra `db0a61d`). Los bloques 4B.1, 4B.2 y 4B.3 son locales y aún no están integrados en `main`.

---

## 1. Modelo actual persistido (`schemaVersion: 2`)

La información del cuaderno vive en **un único documento JSON** en `localStorage` bajo la clave `cuaderno-academico`.

### 1.1 Documento raíz

```json
{
  "schemaVersion": 2,
  "configuracion": {
    "escala": {
      "min": 0,
      "max": 5,
      "aprobacion": 3,
      "decimales": 1
    },
    "formato": {
      "separador": ".",
      "mostrarEscala": false
    }
  },
  "materias": [],
  "eventos": []
}
```

### 1.2 Configuración académica (`configuracion`)
| Campo | Tipo | Reglas actuales (`escala.js`, `datos.js`) |
| --- | --- | --- |
| `escala.min` | `number` | Finito, `|v| ≤ 1_000_000`, `< max`, decimales ≤ `decimales`. |
| `escala.max` | `number` | Finito, `|v| ≤ 1_000_000`, `> min`, decimales ≤ `decimales`. |
| `escala.aprobacion` | `number` | Finito, `> min` y `≤ max`, decimales ≤ `decimales`. |
| `escala.decimales` | `integer` | Entre `0` y `4` (`MAX_DECIMALES`). |
| `formato.separador` | `"." \| ","` | Solo afecta presentación. |
| `formato.mostrarEscala` | `boolean` | Muestra u oculta `/ max` junto a la nota. |

### 1.3 Entidades actuales

#### `Materia`
| Campo | Tipo | Reglas / Notas |
| --- | --- | --- |
| `id` | `string` | Generado por `uid()` (`Math.random().toString(36).slice(2, 10)`). Conservado intacto al renombrar. |
| `nombre` | `string` | La UI exige texto no vacío al crear y además impide duplicados (sin distinguir mayúsculas ni espacios exteriores) frente a otras materias al renombrar. En saneamiento (`datos.js`) solo se valida `typeof === "string"`. |
| `notaMinima` | `number \| null` | `null` = hereda `configuracion.escala.aprobacion`. No se recorta; si no es válida en la escala vigente, `estadoKey` pasa a `"revisar"`. |
| `evaluaciones` | `Evaluacion[]` | Lista anidada (sin orden explícito más allá del índice). |

#### `Evaluacion` *(embebida en `Materia`)*
| Campo | Tipo | Reglas / Notas |
| --- | --- | --- |
| `id` | `string` | Generado por `uid()`. |
| `nombre` | `string` | Validado como `string` al sanear. |
| `porcentaje` | `number` | Acotado a `0..100` al escribir y sanear. Si la suma por materia supera `100 + 1e-6`, `calcularMateria` devuelve `distribucionExcedida: true`, `notaNecesaria: null` y (sin notas fuera de escala) `estadoKey: "revisar_porcentajes"`. |
| `nota` | `number \| ""` | `""` = pendiente. **No** se recorta a la escala; si está fuera, se conserva y se excluye del cálculo. |

#### `Evento`
| Campo | Tipo | Reglas / Notas |
| --- | --- | --- |
| `id` | `string` | Generado por `uid()`. |
| `titulo` | `string` | La UI exige texto no vacío; en saneamiento solo se exige `string`. |
| `fecha` | `string` | Validada con `esFechaIsoValida`: formato `AAAA-MM-DD` **y** fecha real en calendario UTC (incluye años bisiestos). |
| `hora` | `string` | Opcional; `""` si no aplica. Sin validación `HH:MM` en saneamiento. |
| `tipo` | `enum string` | `Examen \| Parcial \| Quiz \| Taller \| Trabajo \| Proyecto \| Entrega \| Presentación \| Tarea \| Otro`. Desconocidos → `"Otro"`. |
| `prioridad` | `enum string` | `Alta \| Media \| Baja`. Desconocidos → `"Media"`. |
| `descripcion` | `string` | Opcional; `""` si no aplica. |
| `completado` | `boolean` | Por defecto `false`. |

### 1.4 Contrato derivado de `calcularMateria` (no persistido)
Incluye `porcentajeTotal`, `porcentajeEvaluado`, `porcentajePendiente` (`Math.max(0, 100 - porcentajeEvaluado)`), `notaAcumulada`, `notaMaxima`, `notaMinimaPosible`, `notaMinima`, `notaNecesaria` (`null` en `revisar` y `revisar_porcentajes`), `estadoKey`, `distribucionMsg`, `distribucionOk`, `distribucionExcedida`, `fueraDeEscala` y `minimaFueraDeEscala`.

### 1.5 Relaciones actuales

```mermaid
erDiagram
    CUADERNO ||--|| CONFIGURACION : tiene
    CUADERNO ||--o{ MATERIA : contiene
    MATERIA ||--o{ EVALUACION : incluye
    CUADERNO ||--o{ EVENTO : contiene
```

`EVENTO` sigue siendo independiente de `MATERIA` y `EVALUACION`.

---

## 2. Claves de persistencia local, respaldos y copias

| Clave en `localStorage` | Responsable | Contenido |
| --- | --- | --- |
| `cuaderno-academico` | `almacenamiento.js` | Documento principal (`schemaVersion: 2`). |
| `cuaderno-academico-copia-migracion` | `almacenamiento.js` | `{ guardadoEn, motivo, crudo }` (última migración). |
| `cuaderno-academico-copia-saneamiento` | `almacenamiento.js` | `{ guardadoEn, motivo, crudo }` (último saneamiento). |
| `cuaderno-academico-copia-reemplazo` | `almacenamiento.js` | `{ guardadoEn, motivo, crudo }` (antes de salir de modo protegido o sobrescribir en conflicto entre pestañas). |
| `cuaderno-academico-copia-escala` | `almacenamiento.js` | `{ guardadoEn, motivo, crudo }` (antes de cada cambio de escala). |
| `cuaderno-academico-respaldo` | `respaldo.js` | `{ fecha: "AAAA-MM-DD" }` (validada con `esFechaIsoValida`). |
| `cuaderno-academico-anterior` | `respaldo.js` | `{ guardadoEn, configuracion, materias, eventos }` (copia previa a importación desde `PanelRespaldo`). |

> Existen actualmente dos mecanismos de copia local (`cuaderno-academico-anterior` y `cuaderno-academico-copia-*`). Cada copia conserva solo la versión más reciente de su clave.

---

## 3. Contrato de respaldo JSON (`src/lib/respaldo.js`)

### 3.1 Estructura exportada (`crearRespaldo`)
```json
{
  "aplicacion": "cuaderno-academico",
  "version": 1,
  "exportadoEn": "2026-12-29T14:00:00.000Z",
  "configuracion": { ... },
  "materias": [ ... ],
  "eventos": [ ... ]
}
```
Tanto `PanelRespaldo.jsx` como el respaldo de emergencia `descargarRespaldoAhora` (`src/cuaderno_academico.jsx`) incluyen `configuracion`.

### 3.2 Respuesta de `leerRespaldo`
- En error (`ok: false`): `{ ok: false, error }`. Rechaza JSON inválido, app distinta, `version` no entera o `< 1`, `version > 1`, ausencia de materias/eventos, listas `materias`/`eventos` presentes con tipo inválido o archivos sin ningún elemento válido.
- En éxito (`ok: true`): `{ ok: true, materias, eventos, ignorados, corregidos, exportadoEn, configuracion, escalaInvalida }`.
  - `ignorados`: elementos descartados (`analizarMaterias` + `analizarEventos`).
  - `corregidos`: valores/campos ajustados durante la normalización (no incluye `configuracion` inválida, reportada vía `escalaInvalida`, ni IDs reasignados por `asegurarIdsUnicos`).
- Al importar, `ModalImportar.jsx` compara `escala` completa (`min`, `max`, `aprobacion` y `decimales`) y `formato` (`separador`, `mostrarEscala`) cuando recibe `configuracionActual` (conserva compatibilidad con `escalaActual` en `RecuperacionDatos.jsx`).

---

## 4. Sincronización entre pestañas (sin cambiar el esquema)

- No se agregaron campos nuevos al JSON ni se incrementó `SCHEMA_ACTUAL` (`2`).
- `leerDatosExternos(crudo)` reutiliza `cargarDatos` sobre un `Map` en memoria para validar el contenido externo sin escribir en `localStorage`.
- `App` mantiene en memoria `ultimoPersistidoRef` para distinguir actualizaciones limpias de conflictos locales.

---

## 5. Historial de versiones del esquema persistido

- **v0** (legado): `{ materias, eventos }` sin `schemaVersion` ni `configuracion`.
- **v1**: agrega `schemaVersion: 1`.
- **v2** (actual): agrega `configuracion` (`escala` y `formato`); en `1 → 2`, `materia.notaMinima === 3.0` pasa a `null` («usa la general»).

---

## 6. Limitaciones actuales y dirección conceptual futura

Limitaciones del modelo `v2` (ninguna de las entidades futuras siguientes existe aún en código):
- IDs locales cortos (`Math.random()`), sin UUIDs globales ni metadatos `createdAt`/`updatedAt`/`deletedAt`/`userId`.
- Sin `Periodo/Semestre`, créditos, estado de cierre de materia ni vínculo `Evento ↔ Materia`/`Evaluacion`.
- Persistencia monolítica en `localStorage` (~5 MB).

Dirección conceptual alineada con [HOJA_DE_RUTA.md](./HOJA_DE_RUTA.md):
- **Etapa 2 (Centralización académica):** introducir `Periodo/Semestre`, créditos y relaciones `Materia ↔ Evento/Evaluacion` y tareas/entregas, mediante migración versionada con copia previa.
- **Etapa 3 (Asistente académico):** metas u objetivos y simuladores extendidos derivados del modelo académico.
- **Etapa 5 (Cuentas y sincronización):** incorporar identidad de usuario, UUIDs, marcas de tiempo y borrado lógico si se aprueba una arquitectura de sincronización multi-dispositivo.
- **Nota tecnológica:** la evaluación de **React 18, Vite, Tailwind CSS, Rust, Axum, Tokio, PostgreSQL y SQLx** permanece aplazada; no existe migración ni esquema SQL aprobado.
