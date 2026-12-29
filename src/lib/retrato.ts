// Retrato ilustrado propio de cada carta: silueta de jugador con gorra sobre rayos, estilo carta de los 70.
// Es una ilustración de estilo, no el rostro de la persona. Texto SVG generado aquí (no viene de usuarios).

export function retratoSvg(id: number, c1: string, c2: string): string {
  const rayos = Array.from({ length: 14 }, (_, i) => {
    const a0 = (i / 14) * Math.PI * 2;
    const a1 = ((i + 0.5) / 14) * Math.PI * 2;
    const p = (a: number) => `${(100 + Math.cos(a) * 220).toFixed(1)},${(62 + Math.sin(a) * 220).toFixed(1)}`;
    return `<polygon points="100,62 ${p(a0)} ${p(a1)}" fill="#fff" fill-opacity="0.13"/>`;
  }).join("");
  // El fondo cambia con la rareza: rombos, estrellas o nada
  const adorno =
    id >= 4
      ? Array.from({ length: 9 }, (_, i) => `<text x="${14 + ((i * 23) % 180)}" y="${16 + ((i * 37) % 120)}" font-size="${9 + (i % 3) * 4}" fill="#fff" fill-opacity="0.55">✦</text>`).join("")
      : id === 3
        ? Array.from({ length: 6 }, (_, i) => `<text x="${20 + i * 32}" y="${i % 2 ? 22 : 140}" font-size="12" fill="#fff" fill-opacity="0.4">★</text>`).join("")
        : "";
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice">` +
    `<defs><radialGradient id="rg${id}" cx="50%" cy="42%" r="75%"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient></defs>` +
    `<rect width="200" height="150" fill="url(#rg${id})"/>${rayos}${adorno}` +
    // hombros y camiseta
    `<path d="M10 150 C16 116 58 106 100 106 C142 106 184 116 190 150 Z" fill="#0e1b31"/>` +
    `<path d="M78 108 L100 134 L122 108" fill="none" stroke="#f3e7c9" stroke-width="5" stroke-linejoin="round"/>` +
    `<path d="M10 150 C16 116 58 106 100 106" fill="none" stroke="${c1}" stroke-width="2" stroke-opacity="0.8"/>` +
    // cuello y cabeza
    `<rect x="87" y="86" width="26" height="26" rx="8" fill="#0e1b31"/>` +
    `<ellipse cx="100" cy="68" rx="27" ry="31" fill="#0e1b31"/>` +
    `<path d="M73 70 C73 98 127 98 127 70" fill="none" stroke="${c1}" stroke-width="2" stroke-opacity="0.7"/>` +
    // gorra
    `<path d="M71 58 C71 28 129 28 129 58 Z" fill="#1c3358" stroke="${c1}" stroke-width="2"/>` +
    `<path d="M66 58 L134 58 C150 58 154 64 150 67 L66 64 Z" fill="#14233f" stroke="${c1}" stroke-width="2"/>` +
    `<text x="100" y="50" text-anchor="middle" font-size="17" fill="${c1}">★</text>` +
    `</svg>`
  );
}
