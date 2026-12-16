# Silueta

**Quita el fondo de tus fotos con IA — gratis y 100 % privado.**

🔗 **Demo:** <https://victorzskr.github.io/silueta/>

![Silueta](public/og-image.png)

> **English summary:** Silueta is a free, privacy-first background remover that runs entirely in your browser. A segmentation model (Transformers.js, WebGPU with WASM fallback) runs in a Web Worker, so your photos never leave your device. Drop one or many images, compare before/after, pick a new background (transparent, solid colour, gradient, blurred original or your own image) and download as PNG / WebP / JPEG or copy to the clipboard. Built with Vite + React + TypeScript and deployed to GitHub Pages.

## Qué es

Silueta es una aplicación web que recorta el sujeto de una foto y elimina el fondo usando un modelo de segmentación que se ejecuta **en tu propio navegador**. No hay servidor, no hay cuentas y no se sube nada.

## Características

- Arrastra, pega (Ctrl/⌘ + V) o elige una o varias imágenes; también puedes probar con las fotos de ejemplo.
- Comparador antes / después con deslizador.
- Fondos: transparente, color sólido, degradado, **desenfoque de la foto original** o una imagen propia.
- Exporta a PNG, WebP o JPEG, o copia el resultado al portapapeles.
- Procesa varias imágenes seguidas y «Descargar todo».
- Tema claro / oscuro, accesible con teclado y lector de pantalla, pensado para móvil desde 360 px.

## Cómo funciona

1. El navegador decodifica la imagen (respetando la orientación EXIF) y la reduce a un máximo de 2560 px por lado.
2. Un modelo de segmentación se ejecuta con [Transformers.js](https://huggingface.co/docs/transformers.js) en un **Web Worker**, usando **WebGPU** cuando está disponible y **WASM** como alternativa. La interfaz no se bloquea mientras tanto.
3. El modelo se descarga una sola vez y queda en la caché del navegador; las siguientes visitas arrancan mucho más rápido.
4. La máscara resultante se compone con el fondo elegido sobre un `<canvas>` y se exporta con `canvas.toBlob`.

## Privacidad

Tus imágenes **nunca salen de tu dispositivo**: todo el procesamiento ocurre localmente. Lo único que se descarga de la red es la propia aplicación, el modelo de IA (una vez, luego en caché) y las tipografías de Google Fonts.

## Compatibilidad

| Navegador | Estado |
| --- | --- |
| Chrome / Edge 113+ | WebGPU (rápido) |
| Firefox, Safari | WASM (más lento, funciona) |
| Móviles modernos | Funciona; las imágenes grandes tardan más |

Limitaciones: los archivos **HEIC/HEIF** (iPhone) no se pueden abrir en el navegador — expórtalos antes a JPG o PNG. Safari no exporta a WebP.

## Desarrollo local

Requiere Node 22 o superior.

```bash
npm install
npm run dev      # servidor de desarrollo
npm test         # pruebas unitarias (Vitest)
npm run build    # compilación de producción en dist/
npm run preview  # sirve dist/ en local
```

Los iconos, la imagen social y las miniaturas de los ejemplos se generan con `node scripts/generate-assets.mjs` (usa `@resvg/resvg-js` y `sharp`; las fuentes del script están en `scripts/fonts/`, licencia OFL).

## Despliegue

Cada push a `main` ejecuta `.github/workflows/deploy.yml`: instala dependencias, pasa los tests, compila y publica `dist/` en **GitHub Pages**. Para activarlo, en el repositorio ve a *Settings → Pages → Build and deployment → Source* y elige **GitHub Actions**. La app se sirve desde `/silueta/` (`base` en `vite.config.ts`).

## Créditos de las fotos de ejemplo

Las fotos de `public/samples/` proceden de [Unsplash](https://unsplash.com) y se usan bajo la [licencia de Unsplash](https://unsplash.com/license) (uso libre, incluso comercial, sin atribución obligatoria). Gracias a sus autores.

| Archivo | Descripción | Origen |
| --- | --- | --- |
| `retrato.jpg` | Mujer sonriendo con jersey rojo | Unsplash, `photo-1494790108377-be9c29b29330` |
| `mascota.jpg` | Gato blanco y negro sobre fondo verde | Unsplash, `photo-1514888286974-6c03e2ca1dba` |
| `producto.jpg` | Auriculares sobre fondo amarillo | Unsplash, `photo-1505740420928-5e560c06d30e` |

Se pueden consultar en `https://images.unsplash.com/<id>`. Han sido redimensionadas a ~1100 px.

## Licencia

[MIT](LICENSE) © Silueta contributors.
