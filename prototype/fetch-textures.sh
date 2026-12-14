#!/bin/sh
# Downloads the prototype's planet textures into public/textures (not committed).
# Source: Solar System Scope, https://www.solarsystemscope.com/textures/ (CC BY 4.0,
# based on NASA data). Credit required wherever they're shown.
set -e
cd "$(dirname "$0")/public/textures" 2>/dev/null || { mkdir -p "$(dirname "$0")/public/textures"; cd "$(dirname "$0")/public/textures"; }
BASE=https://www.solarsystemscope.com/textures/download
for f in 2k_sun.jpg 2k_mercury.jpg 2k_venus_atmosphere.jpg 2k_earth_daymap.jpg 2k_earth_nightmap.jpg \
         2k_earth_clouds.jpg 2k_mars.jpg 2k_jupiter.jpg 2k_saturn.jpg 2k_saturn_ring_alpha.png \
         2k_uranus.jpg 2k_neptune.jpg; do
  [ -f "$f" ] || curl -fsSL -o "$f" "$BASE/$f"
done
# The star map ships at 8192 px; many phones cap textures at 4096.
if [ ! -f 4k_stars_milky_way.jpg ]; then
  curl -fsSL -o 8k_stars_milky_way.jpg "$BASE/8k_stars_milky_way.jpg"
  python3 -c "from PIL import Image; Image.open('8k_stars_milky_way.jpg').resize((4096,2048)).save('4k_stars_milky_way.jpg', quality=85)"
  rm 8k_stars_milky_way.jpg
fi
echo "textures ready"
