# Manual de Usuario — Pasaporte de Viajes Colombia

> **Autora / Desarrolladora:** Maria Fernanda Palacio Agudelo

¡Bienvenido a **Pasaporte de Viajes Colombia**! Esta guía te explica de forma sencilla cómo usar tu bitácora digital para registrar tus recorridos por los **32 departamentos, Bogotá D.C. y los 1.122 municipios** de Colombia, llevar el control de tus gastos y guardar tus recuerdos fotográficos.

---

## 1. Primeros Pasos: Crear Cuenta e Iniciar Sesión

Al abrir la aplicación verás tu **Pasaporte de Viajes** abierto:

1. **Crear cuenta nueva:** haz clic en **Crear cuenta**, escribe tu nombre (como quieres que aparezca en tu pasaporte), tu correo electrónico y una contraseña segura.
2. **Iniciar sesión:** si ya tienes cuenta, ingresa tu correo y contraseña y pulsa **Entrar a mi pasaporte**.
3. **Aviso de Mayúsculas (`Bloq Mayús`):** si tienes activada la tecla de mayúsculas en tu teclado, verás un aviso discreto junto al campo de contraseña y en la esquina inferior izquierda para evitar errores al escribir tu clave.
4. **Privacidad:** cada persona tiene su propia bitácora privada; tus visitas, fotos y gastos solo los puedes ver tú con tu cuenta.

---

## 2. Explorar Colombia: Mapa, Cuadrícula y Ruleta

En la pestaña principal **Explorar** tienes el mapa de todo el país a la izquierda y tu libreta de avance a la derecha:

```mermaid
flowchart LR
  A["Mapa Nacional\n(32 departamentos + Bogotá)"] -->|"Toca un departamento"| B["Mapa Departamental\n(Municipios del departamento)"]
  B -->|"Toca un municipio"| C["Detalle del Municipio\n(Casa o Visitas)"]
  A -.->|"Botón ¿A dónde ir?"| D["Ruleta de Destinos\n(Elige un municipio pendiente)"]
```

### Cómo moverte por los mapas
- **Acercar y alejar en el mapa nacional:** usa la rueda del ratón, los botones `+` / `-`, o pellizca con dos dedos en el celular. Puedes arrastrar el mapa para explorar zonas como el Eje Cafetero, Boyacá o San Andrés, y pulsar **Restablecer** para volver a ver todo el país.
- **Cambiar entre Mapa y Cuadrícula:** en la esquina superior izquierda del mapa encontrarás el selector **`Mapa | Cuadrícula`**. La vista de **Cuadrícula** muestra tarjetas fotográficas grandes de cada departamento o municipio.
- **Buscar y filtrar:** en el panel derecho escribe el nombre de cualquier departamento o municipio en el buscador, o filtra por **`Todos`**, **`Visitados`** o **`Pendientes`**.
- **Ruleta (*¿A dónde ir hoy?*):** ¿no sabes qué destino visitar en tu próximo puente? Pulsa el botón de la **Ruleta** en el panel derecho y la aplicación escogerá al azar un municipio que todavía no hayas visitado (en todo Colombia o dentro del departamento que estés viendo).

---

## 3. Marcar tu Hogar (`Casa`)

Si vives en un municipio y quieres señalarlo como tu hogar sin crear un viaje turístico:

1. Entra al municipio donde vives.
2. Pulsa el botón **Marcar como mi hogar**.
3. El municipio recibirá un **sello especial de residencia** y mostrará la tarjeta **"Estás en casa"**, contándose automáticamente en tu avance territorial.
4. Si algún día te mudas, puedes cambiarlo desde el mismo municipio o desde tu hoja de **Mi Pasaporte**.

---

## 4. Registrar y Editar tus Visitas

Puedes registrar **una o varias visitas** al mismo municipio (por ejemplo, una visita en 2024 y otra en 2026).

### Crear una visita nueva
1. Abre el municipio que visitaste y pulsa **Registrar visita** (o **+ Nueva visita** si ya tienes visitas anteriores).
2. Completa los datos iniciales:
   - **Fecha de inicio y Fecha de regreso (opcional):** puedes elegir la fecha haciendo clic en el ícono del calendario o escribirla directamente con el teclado (`día / mes / año`).
   - **¿Cuántas personas viajaron?:** usa los botones `-` / `+` o los accesos rápidos (`1`, `2`, `4`).
   - **Compañeros de viaje (opcional):** escribe los nombres de quienes viajaron contigo (por ejemplo: *Mamá, Hermano*). Puedes confirmarlos con `Enter`, con una coma, tocando el botón `+`, o simplemente pasando al siguiente campo. Tus compañeros frecuentes aparecerán luego como sugerencias rápidas en **Recientes** (y puedes quitar cualquier sugerencia con su `×`).
   - **Etiquetas del viaje (opcional):** elige estilos como *Naturaleza*, *Puebliar*, *Gastronómico*, *Familiar*, *Aventura*, entre otros.
   - **Hospedaje (opcional):** escribe dónde te quedaste (hotel, finca, casa familiar o pasadía).
3. Pulsa **Guardar visita**. El municipio pasará automáticamente a **Visitado** y se coloreará en tu mapa.

### Las 5 pestañas de cada visita
Dentro de cada visita puedes navegar por 5 secciones organizadas:

| Pestaña | Qué puedes hacer aquí |
| --- | --- |
| **Resumen** | Vista rápida tipo postal de tu visita: calificación con estrellas, fechas, personas, compañeros, etiquetas, tarjetas ilustradas de gastronomía, ruta, clima, anécdotas y recordatorios, además del resumen total de gastos. |
| **Finanzas** | Registra cada gasto en pesos colombianos (COP) en categorías como *Comida*, *Transporte*, *Hospedaje*, *Actividades*, *Compras* o categorías propias. Si viajaron varias personas, verás también el **promedio por persona**. |
| **Experiencia** | Edita las fechas, el número de personas, tus compañeros, las etiquetas, el hospedaje, la calificación (`1` a `5` estrellas), tu plato favorito y opinión gastronómica, las anécdotas del viaje y la lista **"No olvidar"** para futuras visitas. |
| **Ruta y clima** | Anota en qué viajaste, el estado de la carretera, la cantidad de peajes y notas de ruta. La app consulta automáticamente el **clima histórico** de esa fecha y sugiere el **piso térmico** (caliente, templado, frío o páramo), donde también puedes anotar cómo sentiste el clima. |
| **Fotos** | Sube tus mejores fotografías (la app las optimiza automáticamente para que carguen rápido), añade un **título** y una **descripción** a cada recuerdo, ábrelas en pantalla completa o elimínalas cuando quieras. |

> **Tip:** Si tienes más de una visita en el mismo municipio, verás una franja horizontal en la parte superior para cambiar rápidamente entre una visita y otra.

---

## 5. Compartir y Descargar Recuerdos (PDF y Postal para Historia)

En la parte superior del detalle de cualquier visita tienes dos botones de descarga directa:

- **Botón `PDF`:** descarga al instante un informe completo de tu visita en formato **PDF** con encabezado estilo pasaporte, ficha de la visita, ruta, gastronomía, anécdotas, recomendaciones, tabla de gastos (con total y promedio por persona) y miniaturas de tus fotos.
- **Botón `Historia` (Postal 9:16):** abre una vista previa vertical pensada para compartir en historias de Instagram o WhatsApp. Al pulsar **Descargar PNG**, se guarda automáticamente una imagen de alta nitidez con la foto de tu visita, el departamento, el municipio, tu frase destacada, la calificación y el gasto total.

---

## 6. Muro de Recuerdos

Desde el menú principal entra a **Recuerdos** para revivir todas las fotografías de tus viajes en un solo lugar:

- Las fotos se organizan por visita en una fila limpia; si una visita tiene más de 4 fotos, verás un recuadro **`+N`** sobre la cuarta imagen para abrir la galería completa de esa visita.
- Haz clic en cualquier fotografía para verla en grande con su título, descripción, municipio y fecha.
- Usa el buscador y el filtro por departamento para encontrar un recuerdo específico al instante.

---

## 7. Reportes, Sellos del Pasaporte y Exportación a Excel

En la pestaña **Reportes** puedes ver el panorama completo de tus viajes por Colombia:

- **Resumen financiero:** total invertido en todos tus viajes, distribución por categoría de gasto y detalle por departamento.
- **Avance territorial:** cuántos municipios llevas visitados y cuántos te faltan en cada uno de los 32 departamentos y Bogotá D.C.
- **Sellos del Pasaporte:** a medida que alcanzas hitos (como tu *Primer Sello*, *10 municipios*, *5 regiones*, *4 Climas de Colombia* o completar un departamento al 100 %), desbloquearás sellos especiales con aviso visual y una hoja de colección dentro de Reportes.
- **Descargar Excel:** pulsa el botón de exportación para guardar una hoja de cálculo (`.xlsx`) con el consolidado de tus viajes y gastos.

---

## 8. Mi Pasaporte (Perfil, Copia de Seguridad y Cuenta)

En la pestaña **Mi Pasaporte** encuentras tu hoja oficial de viajero y las opciones de tu cuenta:

- **Tu hoja de datos:** muestra tu nombre, correo, hogar, fecha desde la que viajas y barra de avance territorial. Puedes pulsar el ícono de editar junto a tu nombre para cambiar cómo aparece en tu pasaporte.
- **Exportar bitácora completa:** pulsa **Descargar copia de seguridad** para guardar en tu dispositivo un respaldo completo con tu perfil, tu hogar, tus sellos y todas tus visitas, gastos y recuerdos.
- **Cambiar contraseña:** actualiza tu clave de acceso en cualquier momento. Al cambiarla, se cerrará tu sesión en los demás dispositivos por seguridad.
- **Eliminar cuenta:** si decides dejar de usar la aplicación, puedes borrar de forma permanente tu cuenta, tus visitas, gastos, sellos y fotografías confirmando tu contraseña.

---

## 9. Personalizar Tema, Color e Instalar en tu Celular o PC

### Cambiar apariencia (Modo Claro / Oscuro y Color)
En la esquina inferior derecha siempre tienes el botón flotante de **Paleta**:
- Cambia entre **Modo Claro** (papel crema cálido) y **Modo Oscuro** (noche elegante).
- Elige tu color favorito para iluminar los municipios visitados y botones entre los tonos sugeridos (*Rosa Pastel*, *Azul Cielo*, *Verde Menta*, *Lavanda*, *Durazno Dorado*) o escoge cualquier color libremente en el selector.

### Instalar como aplicación en tu dispositivo
**Pasaporte de Viajes Colombia** se puede instalar para abrirla como una app normal sin barras del navegador:
- **En computador (Chrome / Edge) o Android:** pulsa el botón **Instalar** en la barra superior o dentro del menú flotante de paleta.
- **En iPhone / iPad (Safari):** toca el botón **Compartir** y elige **Agregar a pantalla de inicio**.

### Uso cuando pierdes señal en carretera
Si estás de viaje y se va el internet, verás un aviso discreto en la parte superior. Puedes seguir consultando tus mapas y escribiendo cambios en tus visitas: la aplicación los guarda de forma segura en tu dispositivo y los sincroniza automáticamente apenas recuperes conexión.
