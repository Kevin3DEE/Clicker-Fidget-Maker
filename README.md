# Clicker fidget maker

Turn a picture, some words or a 3D model into a fidget clicker with a real keyboard switch inside, then save it ready for 3D printing.

**[Open the app](https://kevin3dee.github.io/Clicker-Fidget-Maker/)** or [download the single-file version](download/clicker-maker.html), which works offline.

![Clicker maker with a cat clicker in the preview](docs/screenshot.png)

## What it does

- Uses your own pictures (PNG, JPG, WebP, SVG), 3D models (STL, OBJ, 3MF, GLB, PLY) or text
- Fits a socket for MX style keyboard switches, from one to six of them
- Buttons that sit on top or inside the body, printed keycaps, or a deep plunger
- 12 ready-made colour pairs, or a colour for each part
- Raised textures such as waves, honeycomb, knitted and hearts
- Extras: can opener, keychain loop and magnet pockets
- Click it on screen, take it apart or cut it open to see inside
- Saves 3MF with colours kept, STL files, or a small fit test to check your switches first

Your files stay in your browser. Nothing is sent to a server.

## Run it on your own computer

The easiest way is to open `download/clicker-maker.html`.

To work on the source, serve the folder, because browsers won't load the separate files from disk:

```
python -m http.server 8000
```

Then open http://localhost:8000. There is no build step. The single-file version is packed separately, so it doesn't pick up changes to the source by itself.

## Source files

| File | What's in it |
| --- | --- |
| `index.html` | Page and styles |
| `app.js` | Categories, settings, 3D preview, saving and loading |
| `engine.js` | Clicker geometry, picture tracing, STL and 3MF files |
| `texture.js` | Outside textures |
| `fonts.js` | Lettering fonts |

## See also

[Golf ball marker maker](https://github.com/Kevin3DEE/golfball-marker-maker)

## Credits

Built with [three.js](https://threejs.org), [Manifold](https://github.com/elalish/manifold), [fflate](https://github.com/101arrowz/fflate) and fonts from Google Fonts. Their licences are in [THIRD-PARTY.md](THIRD-PARTY.md).

## More makers

See [kevin3dee.github.io](https://kevin3dee.github.io/) for my other apps, and [MakerWorld](https://makerworld.com/en/@kevin3dee) for models that are ready to print.
