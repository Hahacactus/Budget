# Icone PWA

L'icona vettoriale di base è `icon.svg`. Per installare la PWA su iOS/Android servono anche i raster PNG:

- `icon-192.png` (192×192)
- `icon-512.png` (512×512)
- `apple-touch-icon.png` (180×180)
- `maskable-512.png` (512×512, "maskable")

## Come generarli

Da terminale, dopo `npm install`:

```bash
npx sharp-cli -i public/icons/icon.svg -o public/icons/icon-192.png resize 192 192
npx sharp-cli -i public/icons/icon.svg -o public/icons/icon-512.png resize 512 512
npx sharp-cli -i public/icons/icon.svg -o public/icons/apple-touch-icon.png resize 180 180
```

Oppure usa qualsiasi tool online di SVG → PNG: il file `icon.svg` è già ottimizzato per le icone maskable (zona sicura 80%).
