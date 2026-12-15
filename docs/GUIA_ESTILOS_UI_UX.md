# Guía de Estilos UI/UX y Sistema de Diseño — Pasaporte de Viajes Colombia

Documento independiente del sistema de diseño (Sección 13.3 del SRS), sincronizado con `src/index.css`, `src/utils/colorUtils.ts`, `src/components/ThemeFloatingMenu.tsx` y los componentes editoriales del proyecto.

| Dato | Detalle |
| --- | --- |
| **Autora / Desarrolladora** | Maria Fernanda Palacio Agudelo |
| **Versión de la guía** | 1.0 |
| **Fecha** | 9 de diciembre de 2026 |
| **Dirección estética** | **Pasaporte Editorial de Viaje** (papel algodón beige/crema + tapa vinotinto oficial `#2D0C15` + filete dorado `#C5A059` + Modo Oscuro Atlas Nocturno) |
| **Motor de estilos** | Tailwind CSS 4 (`@tailwindcss/vite`) + Custom Properties CSS (`:root` y `html.dark`) |

---

## 1. Filosofía Visual y Principios de Diseño

1. **Identidad de objeto físico real:** la interfaz evoca un pasaporte colombiano abierto sobre papel crema editorial, con sellos de tinta grabada, tipografía serif clásica para nombres de lugares y viajeros, y tipografía monoespaciada tabular para etiquetas numeradas, códigos y métricas.
2. **Contraste cálido y descanso visual:** en Modo Claro evita el blanco puro (`#FFFFFF`) como lienzo principal a favor del algodón cálido (`#F8F4ED`), reduciendo fatiga visual; en Modo Oscuro utiliza un azul pizarra nocturno profundo (`#0F1419`) con texto marfil suave (`#F3EFE9`).
3. **Personalización sin romper legibilidad:** el usuario puede escoger cualquier color de acento desde `ThemeFloatingMenu`, y `colorUtils.ts` recalcula automáticamente el contraste de texto (`--color-on-accent` y `--color-accent-readable`) para Modo Claro y Modo Oscuro.
4. **Lenguaje humano, sin tecnicismos:** todo microcopy visible al viajero (especialmente en **Mi Pasaporte**, formularios y mensajes de error) usa español cercano y comprensible para personas sin conocimientos de programación.

```mermaid
flowchart LR
  P["1. Tokens Primitivos\n(Colores hex, Google Fonts, Radios)"] --> S["2. Tokens Semánticos\n(:root Modo Claro / html.dark Modo Oscuro)"]
  S --> D["3. Acento Dinámico\n(colorUtils.ts -> documentElement.style)"]
  D --> C["4. Clases y Componentes\n(.surface-card, .input-field, .btn-accent,\nSellos SVG, Mapas, PDF, Postal 9:16)"]
```

---

## 2. Sistema de Color y Tokens Semánticos (`src/index.css`)

### 2.1. Identidad de Portada e Impresos (Pasaporte Colombiano)
Usados en la tapa 3D de `AuthScreen.tsx`, el `theme-color` del manifiesto PWA y la franja superior del informe PDF (`visitPdfGenerator.ts`):

| Rol | Código HEX | Uso principal |
| --- | --- | --- |
| **Vinotinto Pasaporte** | `#2D0C15` | Portada 3D, barra de tema PWA, encabezado del informe PDF y respaldo cartográfico de la Postal 9:16. |
| **Tinta Sepia / Vinotinto Editorial** | `#5B2834` | Íconos en badges de tarjetas de resumen y trazos de sellos grabados en Modo Claro. |
| **Oro Pasaporte** | `#C5A059` | Filetes divisorios, escudo dorado, bordes de encabezado PDF y `--passport-rule` en Modo Oscuro. |

### 2.2. Tokens Semánticos: Modo Claro Editorial vs. Modo Oscuro (Atlas Nocturno)

| Token CSS | Modo Claro (`:root`) | Modo Oscuro (`html.dark`) | Uso |
| --- | --- | --- | --- |
| `--bg-canvas` | `#F8F4ED` | `#0F1419` | Lienzo principal de la aplicación. |
| `--bg-surface` | `#FDFBF7` | `#161D25` | Tarjetas principales (`.surface-card`). |
| `--bg-surface-2` | `#F4EFE6` | `#1D2631` | Inputs, botones secundarios, chips inactivos. |
| `--bg-surface-hover` | `#EDE5D8` | `#25303E` | Estado hover de controles secundarios. |
| `--bg-elevated` | `#FAF7F2` | `#1B232D` | Modales, popovers y tarjetas elevadas. |
| `--border-subtle` | `#E5DDD0` | `#273240` | Divisores y bordes estándar. |
| `--border-strong` | `#D4C8B6` | `#39475A` | Bordes en estado hover o énfasis. |
| `--text-primary` | `#2C1E1B` | `#F3EFE9` | Títulos y lectura principal. |
| `--text-secondary` | `#5C4942` | `#B4B8C2` | Subtítulos y descripciones. |
| `--text-muted` | `#826E64` | `#86919E` | Placeholders, metadatos y etiquetas secundarias. |

### 2.3. Tokens de Dominio, Cartografía y Hoja de Pasaporte

| Grupo | Token CSS | Modo Claro | Modo Oscuro |
| --- | --- | --- | --- |
| **Hogar (`Casa`)** | `--color-home` | `#2E6F64` | `#5EEAD4` |
| **Éxito** | `--color-success` | `#15803D` | `#86EFAC` |
| **Advertencia** | `--color-warning` | `#B45309` | `#FDE68A` |
| **Peligro / Error** | `--color-danger` | `#B91C1C` | `#FCA5A5` |
| **Cartografía** | `--map-canvas` | `#F5F0E6` | `#131A22` |
| **Cartografía** | `--map-pending-fill` / `--map-pending-stroke` | `#DFD7C8` / `#B5A48B` | `#242F3D` / `#495769` |
| **Cartografía** | `--map-neighbor-fill` / `--map-sea-color` | `#EBE4D6` / `#8F7E68` | `#18212B` / `#6B7B8F` |
| **Pasaporte** | `--passport-paper-bg` / `--passport-paper-card` | `#F4EFE6` / `#FAF7F2` | `#171E27` / `#1D2631` |
| **Pasaporte** | `--passport-rule` | `#3B2428` | `#C5A059` |

### 2.4. Paleta de Acentos Dinámicos (`PRESET_PASTEL_COLORS` en `colorUtils.ts`)

El acento por defecto es **Rosa Pastel (`#EFA3B5`)**. El usuario puede cambiar entre 5 preajustes calibrados o elegir cualquier color en el selector HSV/HEX/RGB:

| ID | Nombre | Modo Claro (`lightHex`) | Modo Oscuro (`darkHex`) |
| --- | --- | --- | --- |
| `coral` *(defecto)* | **Rosa Pastel** | `#EFA3B5` | `#EFA3B5` |
| `sky` | **Azul Cielo** | `#84BEEB` | `#93C5FD` |
| `emerald` | **Verde Menta** | `#7BC9A8` | `#6EE7B7` |
| `violet` | **Lavanda** | `#B7A2E3` | `#C4B5FD` |
| `amber` | **Durazno Dorado** | `#E8B478` | `#FCD34D` |

> **Regla técnica clave:** `html.dark` se define únicamente sobre `html.dark` (nunca en `body` ni `#root`) para que las variables dinámicas inyectadas por `applyAccentColor()` en `document.documentElement.style` (`--color-accent`, `--color-on-accent`, `--color-accent-soft`, `--color-accent-light`, `--color-accent-readable`) no sean sobrescritas al cambiar de tema.

---

## 3. Tipografía y Jerarquía

Las fuentes se cargan desde Google Fonts en `index.html` y se declaran en `@theme` (`src/index.css`):

| Familia / Variable | Clase utilitaria | Uso exacto en la interfaz |
| --- | --- | --- |
| **`Marcellus`** (`--font-display`) | `.font-display` | Títulos editoriales de vistas, nombres de departamentos y municipios, valores personales de la hoja **Mi Pasaporte** (`1. NOMBRE`, `2. CORREO`, `3. HOGAR`) y título del municipio en la Postal 9:16. |
| **`Cinzel`** (`--font-passport`) | `font-[var(--font-passport)]` | Encabezados ceremoniales de la portada del Pasaporte 3D en `AuthScreen.tsx`. |
| **`Plus Jakarta Sans`** (`--font-sans`) | Fuente base (`body`, inputs, botones) | Párrafos, controles, descripciones, navegación y lectura cotidiana. |
| **`IBM Plex Mono`** (`--font-mono`) | `.font-mono-data` (`tabular-nums`) | Etiquetas numeradas oficiales (`1. NOMBRE`, `5. AVANCE TERRITORIAL`), porcentajes, montos COP, fechas, códigos DIVIPOLA y métricas de progreso. |
| **`Special Elite`** (`--font-stamp`) | `.font-stamp` | Textos internos de sellos de tinta (`PassportStamp.tsx` y `PassportStampsSheet.tsx`). |

---

## 4. Patrones de Layout y Componentes Clave

### 4.1. Superficies y Controles Base
- **Tarjetas (`.surface-card` / `.surface-card-interactive`):** fondo `--bg-surface`, borde `1px solid var(--border-subtle)`, radio `1rem` (`rounded-2xl`), transición suave `180ms ease`.
- **Campos de entrada (`.input-field`):** fondo `--bg-surface-2`, radio `0.75rem` (`rounded-xl`), anillo de foco `0 0 0 3px var(--color-accent-light)` con borde `--color-accent`.
- **Botón primario (`.btn-accent`):** fondo `--color-accent` con texto contrastado `--color-on-accent`, brillo `1.06` en hover y microescala `0.985` al presionar.
- **Botón secundario (`.btn-secondary`):** fondo `--bg-surface-2`, borde `--border-subtle`.

### 4.2. Unificación de Exploradores (Nacional y Departamental)
- **Control segmentado `[ Mapa | Cuadrícula ]`:** flota en posición fija `top-4 left-4` dentro del contenedor cartográfico tanto en `CountryExplorer.tsx` como en `RegionalExplorer.tsx`.
- **Ancho homologado del panel derecho:** `md:w-[365px] lg:w-[410px] xl:w-[430px]` en ambas vistas para eliminar saltos visuales al entrar o salir de un departamento.
- **Orden del panel lateral:** contador de progreso → buscador en tiempo real → filtros (`Todos`, `Visitados`, `Pendientes`) → botón único de **Ruleta** (*¿A dónde ir hoy?*) → lista desplazable.
- **Vista de Cuadrícula (`PassportVisualCard.tsx`):** tarjetas verticales `rounded-3xl` con fotografía de fondo en modo `cover`, degradado cálido inferior para legibilidad y respaldo editorial `.passport-card-fallback` cuando no hay foto.

### 4.3. Ilustraciones Estilo Sello Grabado (`src/components/summaryIcons.tsx`)
Las tarjetas del resumen de visita (`VisitSummaryBento.tsx`) utilizan 5 ilustraciones vectoriales editoriales coherentes:
- **Gastronomía** (`GastronomyStampIllustration`), **Ruta** (`RouteStampIllustration`), **Clima** (`WeatherStampIllustration`, reactiva a `sun | cloudy | rain | mixed`), **Anécdotas** (`JournalStampIllustration`) y **Recomendaciones · No olvidar** (`RecommendationsStampIllustration`).
- **Especificaciones obligatorias:**
  - Trazo uniforme `strokeWidth="1.5"`, `strokeLinecap="round"`, `strokeLinejoin="round"`.
  - Color base sepia/vinotinto translúcido (`text-[#5B2834]/20` en Modo Claro y `dark:text-[#E5DDD0]/15` en Modo Oscuro) con arco punteado estilo sello y detalle relleno en `var(--color-accent)` al `15%–20%` de opacidad.
  - Posicionadas en la esquina inferior derecha con `pointer-events-none select-none` y transición sutil al hacer hover (`group-hover:scale-105`).
  - Cabecera de cada tarjeta acompañada por un **badge circular** (`28px`, fondo `#F4EFE6` / `dark:bg-white/5`, borde `#E5DDD0`) con ícono `lucide-react` (`UtensilsCrossed`, `Compass`, ícono climático, `Feather`, `BookmarkCheck`).

### 4.4. Selector Híbrido de Fechas (`DatePickerField.tsx`)
- Combina `<input type="date">` nativo (con `min="1900-01-01"` y `max="2100-12-31"` para permitir ingreso por teclado sin desbordar años) + popover de calendario propio en español (`Lu–Do`, selectores de mes/año, `Hoy`, `Limpiar fecha`) activable desde el ícono de calendario.
- Respeta `color-scheme: light` / `dark` para el indicador nativo.

### 4.5. Indicador de Bloq Mayús (`CapsLockIndicator.tsx`)
- **Píldora flotante global:** `fixed left-4 bottom-20 md:bottom-4 z-[9999] pointer-events-none`, visible solo mientras el usuario escribe con `CapsLock` activo.
- **Badge contextual (`CapsLockInlineBadge`):** 3 variantes (`leather` para portada vinotinto, `paper` para hoja clara y `surface` para modales) integrado en Login, Registro, Cambio de Contraseña y Eliminación de Cuenta.

### 4.6. Exportables (Coherencia Editorial Fuera del Navegador)
- **Informe PDF (`visitPdfGenerator.ts`):** página A4 con franja superior vinotinto `#2D0C15`, filete dorado `#C5A059`, ficha rápida de visita, tabla financiera limpia, miniaturas fotográficas con fallback silencioso y pie `Página X de Y`.
- **Postal para Historia 9:16 (`storyCardGenerator.ts`):** renderizada directamente en HTML5 Canvas 2D a `1080 × 1920 px` (nítida y libre de fallos de `html2canvas`), con foto en recorte proporcional `cover`, degradado cálido inferior, cabecera espaciada (`PASAPORTE COLOMBIA` + fecha), departamento en mayúsculas, municipio en serif `Marcellus`, frase entre comillas, calificación `★ X/5` y total invertido en COP.

---

## 5. Accesibilidad y Estándares de Interacción

- **Contraste y foco:** todos los elementos interactivos conservan foco visible (`:focus` / `focus-visible`) y contraste AA calculado dinámicamente en `colorUtils.ts`.
- **Interacción táctil y drag seguro:** en el mapa nacional SVG, el umbral `> 6 px` distingue entre arrastre (*pan*) y toque de selección, evitando abrir departamentos accidentalmente al mover el mapa.
- **Validaciones no destructivas:** al editar fechas o formularios, los errores se muestran debajo del campo sin borrar lo que el usuario ya escribió; los compañeros escritos sin pulsar `Enter` se capturan automáticamente al salir del campo (`onBlur`) o al guardar.
- **Modo Oscuro sin parpadeo (FOUC):** un script inline mínimo en `index.html` lee `theme-mode` antes del primer pintado para aplicar `html.dark` instantáneamente.
