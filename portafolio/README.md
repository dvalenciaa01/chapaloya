# Portafolio de David Valencia

Página estática: `index.html`, `estilos.css` y `app.js`, sin frameworks ni compilación. Al bajar, la cámara recorre una placa madre en 3D y cada zona es una sección.

## Cambiar textos y proyectos

- Todo el texto está en `index.html`. Cada `<section>` es una zona de la placa; `data-parada` indica cuál.
- Las capturas están en `capturas/`.
- Los nombres escritos sobre la placa (memorias, chips, pasos) son parte del render: se cambian en `blender/placa.py` y hay que volver a renderizar. Las instrucciones están al inicio de ese archivo.

## Verla en tu computadora

Abre `index.html` con doble clic, o desde esta carpeta: `python -m http.server 8000`.

## Publicarla

Es una carpeta independiente: se puede copiar a su propio repositorio y activar GitHub Pages (Settings → Pages → rama `main`, carpeta `/ (root)`), o subirla a Cloudflare Pages sin comando de build. La carpeta `blender/` no hace falta en el sitio publicado.

## Cómo está hecha

- `cuadros/`: 201 imágenes del recorrido, renderizadas con Cycles.
- `ruta.js`: pistas en 3D, cámara de cada cuadro y qué puntos quedan tapados. Con eso `app.js` dibuja en vivo los pulsos de luz sobre las pistas.
- Con "reducir movimiento" activado en el sistema, la página muestra una imagen fija por sección.

Letras: Chakra Petch, IBM Plex Sans y Big Shoulders Display (SIL Open Font License 1.1).
