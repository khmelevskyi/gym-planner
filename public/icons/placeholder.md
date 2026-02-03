# PWA Icons

This directory should contain the following PNG icons for PWA support:

## Required Icons

| File | Size | Purpose |
|------|------|---------|
| `icon-72.png` | 72×72 | Android Chrome |
| `icon-96.png` | 96×96 | Android Chrome |
| `icon-128.png` | 128×128 | Chrome Web Store |
| `icon-144.png` | 144×144 | Windows tiles |
| `icon-152.png` | 152×152 | iOS |
| `icon-192.png` | 192×192 | Android Chrome (required) |
| `icon-384.png` | 384×384 | Android Chrome |
| `icon-512.png` | 512×512 | Android splash (required) |
| `icon-512-maskable.png` | 512×512 | Maskable icon with safe zone padding |

## Also in `/public`:

| File | Size | Purpose |
|------|------|---------|
| `apple-touch-icon.png` | 180×180 | iOS home screen |
| `favicon.svg` | - | Modern browsers |

## How to Generate

### Option 1: Use the included script

```bash
# Install sharp-cli
npm install -D sharp-cli

# Run the generator
node scripts/generate-icons.js
```

### Option 2: Online Tools

1. **Real Favicon Generator** - https://realfavicongenerator.net
   - Upload `icon.svg` from this directory
   - Download complete favicon package

2. **Maskable.app** - https://maskable.app/editor
   - Create properly padded maskable icons
   - Preview how they look on different devices

### Option 3: Manual with ImageMagick

```bash
# Install ImageMagick
brew install imagemagick  # macOS

# Generate all sizes
for size in 72 96 128 144 152 192 384 512; do
  convert icon.svg -resize ${size}x${size} icon-${size}.png
done

# Generate apple-touch-icon
convert icon.svg -resize 180x180 ../apple-touch-icon.png
```

## Maskable Icon Notes

Maskable icons should have a "safe zone" - the center 80% of the icon.
Important content should be within this zone as different platforms
may crop the edges differently.

For more info: https://web.dev/maskable-icon/

