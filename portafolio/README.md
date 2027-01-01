# Portafolio de David Valencia

Página en 3D en tiempo real: el código se escribe, arma cada sección y un flujo automático conecta todo.
No necesita compilarse. Para verla en tu equipo:

    python -m http.server 8000      (dentro de esta carpeta; luego abre http://localhost:8000)

No abre con doble clic, porque el navegador bloquea los módulos sin servidor.

| Archivo | Qué contiene |
|---|---|
| `index.html` | Los textos de cada sección |
| `estilos.css` | Colores por sección (`data-zona`), tipografía y versión celular |
| `app.js` | Scroll, cámara, estaciones, cables y clics |
| `editor.js` | La ventana de código y la figura que arma en cada sección |
| `blender/modelos.py` | Las 14 estaciones modeladas en Blender; genera `modelos.js` |
| `capturas/` | Pantallas de Reservalope con datos de prueba |
| `lib/` | Three.js (licencia MIT, incluida) |

Si el equipo va justo, la página baja primero la nitidez y luego las sombras. Respeta la opción de reducir movimiento del sistema.
