# Icone PWA

Le icone derivano dal logo iVault (`/public/logo-ivault.png`): si ritaglia
l'**emblema** (scudo + anello + freccia, sopra il wordmark "iVault") e lo si
centra su un quadrato. Il wordmark resta testo nell'app, quindi le icone sono
solo emblema.

- `icon-mark.png` (512×512) — master, usato anche come mark nell'app/header
- `icon-192.png` (192×192)
- `icon-512.png` (512×512)
- `apple-touch-icon.png` (180×180)

## Come rigenerarle

Da una sola immagine sorgente del logo (con wordmark in basso), via Pillow:

```python
from PIL import Image
src = Image.open("logo-ivault.png").convert("RGBA")
w, h = src.size
bg = (241, 245, 248, 255)          # sfondo chiaro del logo (media angoli)
emblem = src.crop((0, 0, w, 286))  # sopra il gap del wordmark (~y258-290)
canvas = Image.new("RGBA", (w, w), bg)
canvas.paste(emblem, (0, (w - 286) // 2))
for name, size in [("icon-mark", 512), ("icon-512", 512), ("icon-192", 192), ("apple-touch-icon", 180)]:
    canvas.resize((size, size), Image.LANCZOS).save(f"icons/{name}.png")
```

I valori del crop (`286`) e dello sfondo vanno ritarati se il logo sorgente
cambia proporzioni.
