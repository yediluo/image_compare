# Image Compare App

A modern web application for comparing multiple images side by side with synchronized zoom and pan capabilities.

## Features

- **Drag & Drop Interface** - Easily add images by dragging and dropping files anywhere on the page
- **Multiple Image Panels** - View and compare multiple images simultaneously in a responsive grid
- **Synchronized or Individual Zoom & Pan** - Toggle sync mode to control all images together, or disable it for individual per-image zoom controls with sliders and buttons
- **Raw Pixel Rendering** - Nearest-neighbor interpolation (no smoothing) to see actual pixel differences when comparing super-resolution results
- **Drag-to-Swap Layout** - Drag one panel header onto another panel to swap their positions instantly
- **Flexible Navigation**:
  - Mouse wheel to zoom in/out
  - Click and drag to pan around
  - Global sync zoom controls at the top-right corner
  - Fit to screen or view at actual size
- **Modern Dark UI** - Clean, professional dark theme with smooth animations

## How to Use

1. **Open the app** - Open `index.html` in any modern web browser
2. **Add images** - Drag and drop image files onto any panel, or click the drop zone to browse
3. **Compare** - With sync mode enabled (default), zoom and pan actions apply to all images together
4. **Reorder panels** - Drag a panel header and drop it onto another panel to swap their positions
5. **Global Controls** (top-right corner, when sync is on):
   - `+` / `-` buttons or mouse wheel: Zoom all images in/out
   - `⛶` button: Fit all images to screen
   - `1:1` button: View all images at actual size
6. **Individual Controls** (when sync is off):
   - Each image panel shows its own zoom slider and buttons
   - Adjust each image independently with the slider or buttons
7. **Pan** - Click and drag to pan around (synced or individual based on mode)
8. **Keyboard shortcuts**: `+`/`-` to zoom, `0` to fit, `1` for actual size

## File Structure

```
Image_compare_app/
├── index.html      # Main HTML structure
├── style.css       # Modern dark theme styling
├── script.js       # Image viewer and sync logic
└── README.md       # This file
```

## Browser Compatibility

Works in all modern browsers that support:
- HTML5 Canvas
- ES6 JavaScript
- CSS Grid and Flexbox
- File API

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `+` or `=` | Zoom in |
| `-` or `_` | Zoom out |
| `0` | Fit to screen |
| `1` | Actual size (100%) |

## Notes

- Images are processed locally in the browser - no server uploads required
- All image data stays on your device
- Large images may take a moment to load depending on your device's performance
