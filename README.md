# Luna · Galería 💗

Una pequeña galería romántica y minimalista en tonos rosa, donde cada recuerdo vive dentro de un marco estilo **iPhone 13**.

Las fotos se cargan dinámicamente leyendo la carpeta `photos/` del propio repositorio desde la API de GitHub: **para añadir más recuerdos solo tienes que subir nuevas imágenes a esa carpeta**.

Pensada para publicarse como **GitHub Pages** desde la cuenta `chorizo007`.

## ✨ Características

- 📱 Marcos estilo iPhone 13 con ceja (notch) clásica y barra home
- 🌸 Paleta rosa cohesiva (`--bg-base`, `--bg-gradient`, `--accent-hover`, …)
- 🔠 Tipografía editorial: Playfair Display + Cormorant Garamond + Inter
- 🌀 Pétalos flotando sutilmente al fondo
- 🔍 Lightbox con navegación por teclado (← → Esc) y click fuera
- 🖼️ Lazy-loading nativo de cada foto
- 🧠 Caché de sesión (5 min) para evitar agotar el rate-limit de GitHub
- ♿ Accesible: roles ARIA, `prefers-reduced-motion` respetado
- 📱 Responsive: grid auto-fit que pasa a 1‑2 columnas en móvil

## 🚀 Publicar en GitHub Pages

1. Crea el repo `chorizo007/Luna` en GitHub (público).
2. Sube estos archivos a la **raíz**:
   - `index.html`
   - `style.css`
   - `script.js`
   - `photos/.gitkeep` (placeholder; puedes borrarlo después)
3. En GitHub ve a **Settings → Pages** y elige `Deploy from a branch` → `main` → `/ (root)`.
4. Espera 1‑2 minutos. Tu sitio quedará en:

   ```
   https://chorizo007.github.io/Luna/
   ```

## 📸 Añadir fotos (esto es lo importante 💗)

Las fotos se listan **automáticamente** desde la carpeta `photos/` del propio repo. Para añadir nuevos recuerdos:

1. Sube tus fotos (`.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`, `.heic`, `.heif`, `.avif`) a la carpeta `photos/`.
2. Haz commit + push.
3. Espera ~30 segundos (caché de la API). Abre la galería y verás los nuevos marcos.

### Cómo se ordenan

Las fotos se ordenan alfabéticamente con ordenamiento **natural**: `01-atardecer.jpg` aparecerá antes que `10-aniversario.jpg`. Si quieres controlar el orden a mano, numera los archivos (`1.jpg`, `2.jpg`, …).

### Tamaño recomendado

Vertical **9:16** (1170×2532 px o similar), al menos **1080 px** de ancho para que se vean nítidas.

### Caché y actualización

La lista de fotos se cachea en `sessionStorage` durante **5 minutos**. Tras un refresh o reconexión al cabo de 5 min se vuelve a consultar la API. Si quieres forzar la actualización inmediata tras un push:

- Abre la DevTools → Application → Storage → Clear `sessionStorage`.
- O añade `?nocache=1` a la URL (próximamente).

## ⚙️ Personalizar

### Cambiar el título del hero

En `index.html`, dentro de `<header class="hero">`:

- `.hero__eyebrow` → subtítulo pequeño arriba
- `.hero__title-line` y `.hero__title-line--italic` → las dos líneas del título
- `.hero__quote` → la frase cursiva

### Cambiar el repositorio o la carpeta de fotos

Dos formas, en este orden de prioridad:

**Opción 1** — `<meta>` en `index.html` (para todo el sitio):

```html
<meta name="gallery-repo" content="chorizo007/OtroRepo" />
<meta name="gallery-path" content="mis-fotos" />
```

**Opción 2** — atributos en `<main id="gallery">`:

```html
<main
  id="gallery"
  data-photos-repo="chorizo007/OtroRepo"
  data-photos-path="mis-fotos"
></main>
```

### Cambiar colores / tipografía

Todas las variables viven en `:root` dentro de `style.css`:

```css
:root {
  --bg-base:      #FCF4F6;
  --bg-gradient:  #FAE6EA;
  --accent-hover: #E396A6;
  /* … */
}
```

## 🛠️ Desarrollo local

No requiere build. Cualquier servidor estático basta:

```bash
python3 -m http.server 8000
# luego abre http://localhost:8000
```

> La galería usa la **API pública** de GitHub, así que verás los datos reales incluso en local.

## 🤝 Notas buenas de saber

- **Rate limit**: la API de GitHub sin token permite 60 peticiones/hora por IP. La caché de 5 min ayuda a respetarlo. Si lo necesitas, puedes añadir un PAT en local.
- **Repo privado**: la API no devuelve contenido → la galería mostrará el estado vacío. Mantén el repo público para que funcione.

---

Hecho con ♡
