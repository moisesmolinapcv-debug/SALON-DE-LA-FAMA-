// Imagen de la carta de resultado para compartir (F4a). Se dibuja en un canvas, sin servidor ni librerías.
export type DatosImagen = {
  modo: string; // "EL MILLONARIO · VIERNES 16 DE OCTUBRE"
  guion: string | null; // frase en cursiva; null si revelaría la respuesta
  titulo: string;
  carreras: number;
  statNombre: string;
  statValor: string;
  rejilla: string;
};

const W = 1080;
const H = 1350;

/** Sticker de Parley, pequeño en la esquina inferior derecha; si no carga, la imagen sale igual. */
async function dibujarSticker(ctx: CanvasRenderingContext2D) {
  try {
    const sticker = new Image();
    sticker.src = "/brand/parley-sticker.webp";
    await sticker.decode();
    const ancho = 210;
    const alto = (ancho * sticker.naturalHeight) / sticker.naturalWidth;
    ctx.drawImage(sticker, W - ancho - 56, H - 56 - alto, ancho, alto);
  } catch {
    // sin sticker
  }
}

function familia(clase: string): string {
  const el = document.createElement("span");
  el.className = clase;
  el.style.position = "absolute";
  el.style.visibility = "hidden";
  document.body.appendChild(el);
  const f = getComputedStyle(el).fontFamily;
  el.remove();
  return f;
}

function ajustar(ctx: CanvasRenderingContext2D, texto: string, ancho: number, tam: number, fam: string): string[] {
  for (let t = tam; t >= 40; t -= 4) {
    ctx.font = `${t}px ${fam}`;
    const palabras = texto.split(" ");
    const lineas: string[] = [];
    let actual = "";
    for (const p of palabras) {
      const prueba = actual ? `${actual} ${p}` : p;
      if (ctx.measureText(prueba).width <= ancho) actual = prueba;
      else {
        if (actual) lineas.push(actual);
        actual = p;
      }
    }
    if (actual) lineas.push(actual);
    if (lineas.length <= 2 && lineas.every((l) => ctx.measureText(l).width <= ancho)) return [String(t), ...lineas];
  }
  return ["40", texto];
}

export async function crearImagenResultado(d: DatosImagen): Promise<Blob> {
  const marquee = familia("t-marquee");
  const script = familia("t-script");
  const stat = familia("t-stat");
  try {
    await Promise.all([`40px ${marquee}`, `40px ${script}`, `40px ${stat}`].map((f) => document.fonts.load(f)));
  } catch {
    // sin fuentes cargadas se usa la de reserva
  }
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas no disponible");

  const fondo = ctx.createLinearGradient(0, 0, 0, H);
  fondo.addColorStop(0, "#14284f");
  fondo.addColorStop(1, "#08122a");
  ctx.fillStyle = fondo;
  ctx.fillRect(0, 0, W, H);

  // Carta: marco crema, borde dorado, interior azul
  const x = 120;
  const y = 130;
  const w = W - 240;
  const h = H - 330;
  ctx.fillStyle = "#f3e7c9";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 44);
  ctx.fill();
  ctx.fillStyle = "#13294f";
  ctx.strokeStyle = "#a98a3b";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(x + 26, y + 26, w - 52, h - 52, 30);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "center";
  const cx = W / 2;
  ctx.fillStyle = "#e8c36a";
  ctx.font = `600 34px ${stat}`;
  const [, ...cab] = ajustar(ctx, d.modo, w - 140, 34, stat);
  ctx.font = `600 34px ${stat}`;
  cab.slice(0, 2).forEach((l, i) => ctx.fillText(l, cx, y + 110 + i * 44));

  let cursor = y + 250;
  if (d.guion) {
    ctx.font = `64px ${script}`;
    ctx.fillText(d.guion, cx, cursor);
  }
  cursor += 130;

  const [tam, ...lineas] = ajustar(ctx, d.titulo.toUpperCase(), w - 140, 96, marquee);
  ctx.font = `${tam}px ${marquee}`;
  lineas.forEach((l, i) => {
    ctx.fillStyle = "#6b4d12";
    ctx.fillText(l, cx + 4, cursor + i * (Number(tam) + 14) + 5);
    ctx.fillStyle = "#f3e7c9";
    ctx.fillText(l, cx, cursor + i * (Number(tam) + 14));
  });
  cursor += lineas.length * (Number(tam) + 14) + 20;

  ctx.fillStyle = "rgba(232,195,106,0.6)";
  ctx.fillRect(cx - 220, cursor, 440, 3);
  cursor += 50;

  // Recuadros de carreras y estadística
  const bw = (w - 52 - 60 - 30) / 2;
  [
    { n: "CARRERAS", v: String(d.carreras), c: "#e8c36a" },
    { n: d.statNombre.toUpperCase(), v: d.statValor, c: "#f3e7c9" },
  ].forEach((b, i) => {
    const bx = x + 56 + i * (bw + 30);
    ctx.fillStyle = "rgba(8,18,42,0.7)";
    ctx.beginPath();
    ctx.roundRect(bx, cursor, bw, 190, 20);
    ctx.fill();
    ctx.textAlign = "left";
    ctx.fillStyle = "#c9bd9c";
    ctx.font = `600 30px ${stat}`;
    ctx.fillText(b.n, bx + 28, cursor + 56);
    ctx.fillStyle = b.c;
    ctx.font = `700 96px ${stat}`;
    ctx.fillText(b.v, bx + 28, cursor + 150);
  });
  ctx.textAlign = "center";
  cursor += 190 + 70;

  // Rejilla de jugadas (emojis, en filas de hasta 12)
  const simbolos = Array.from(d.rejilla);
  ctx.font = `54px sans-serif`;
  ctx.fillStyle = "#f3e7c9";
  for (let i = 0; i < simbolos.length; i += 12) {
    ctx.fillText(simbolos.slice(i, i + 12).join(" "), cx, cursor + (i / 12) * 72);
  }

  ctx.fillStyle = "#e8c36a";
  ctx.font = `700 54px ${marquee}`;
  ctx.fillText("SALÓN DE LA FAMA", cx, H - 120);
  ctx.fillStyle = "#c9bd9c";
  ctx.font = `600 34px ${stat}`;
  ctx.fillText("La trivia de la pelota venezolana", cx, H - 66);

  await dibujarSticker(ctx);

  return new Promise((ok, fallo) => canvas.toBlob((b) => (b ? ok(b) : fallo(new Error("sin imagen"))), "image/png"));
}

/** Comparte la imagen con el menú del teléfono; si no se puede, la descarga. Devuelve cómo salió. */
export async function compartirImagen(blob: Blob, nombre: string, texto: string): Promise<"compartida" | "descargada" | "cancelada"> {
  const archivo = new File([blob], nombre, { type: "image/png" });
  if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo], text: texto });
      return "compartida";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "cancelada";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return "descargada";
}

/** Imagen de la carta del bono para compartir (sin el código ni datos de la cuenta). */
export async function crearImagenCarta(c: { id: number; nombre: string; porcentaje: number; etiqueta: string; color: string; color2: string; jugador: { posicion?: string; dato?: string } }): Promise<Blob> {
  const { retratoSvg } = await import("./retrato");
  const marquee = familia("t-marquee");
  const stat = familia("t-stat");
  try {
    await Promise.all([`40px ${marquee}`, `40px ${stat}`].map((f) => document.fonts.load(f)));
  } catch {
    // sin fuentes cargadas se usa la de reserva
  }
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas no disponible");

  const fondo = ctx.createLinearGradient(0, 0, 0, H);
  fondo.addColorStop(0, "#14284f");
  fondo.addColorStop(1, "#08122a");
  ctx.fillStyle = fondo;
  ctx.fillRect(0, 0, W, H);
  const halo = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 720);
  halo.addColorStop(0, `${c.color}88`);
  halo.addColorStop(1, "transparent");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);

  // Carta 5:7 centrada
  const cw = 700;
  const ch = 980;
  const x = (W - cw) / 2;
  const y = 120;
  const marco = ctx.createLinearGradient(x, y, x + cw, y + ch);
  marco.addColorStop(0, c.color);
  marco.addColorStop(1, c.color2);
  ctx.fillStyle = marco;
  ctx.beginPath();
  ctx.roundRect(x, y, cw, ch, 44);
  ctx.fill();
  ctx.fillStyle = "#13294f";
  ctx.beginPath();
  ctx.roundRect(x + 20, y + 20, cw - 40, ch - 40, 30);
  ctx.fill();

  // Retrato
  const px = x + 44;
  const py = y + 90;
  const pw = cw - 88;
  const ph = 400;
  try {
    const img = new Image();
    img.src = URL.createObjectURL(new Blob([retratoSvg(c.id, c.color, c.color2)], { type: "image/svg+xml" }));
    await img.decode();
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 18);
    ctx.clip();
    ctx.drawImage(img, px - 40, py, pw + 80, ph);
    ctx.restore();
  } catch {
    // sin retrato la carta sale igual
  }
  ctx.strokeStyle = c.color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 18);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = c.color;
  ctx.font = `600 30px ${stat}`;
  ctx.fillText(`Nº ${c.id}/5`, x + 48, y + 68);
  ctx.textAlign = "right";
  ctx.fillText("★".repeat(c.id), x + cw - 48, y + 68);

  ctx.textAlign = "center";
  const cx = W / 2;
  ctx.fillStyle = "#f3e7c9";
  ctx.font = `54px ${marquee}`;
  ctx.fillText(c.nombre, cx, py + ph + 80, pw);
  if (c.jugador.posicion) {
    ctx.fillStyle = c.color;
    ctx.font = `600 30px ${stat}`;
    ctx.fillText(c.jugador.posicion.toUpperCase(), cx, py + ph + 130);
  }
  if (c.jugador.dato) {
    ctx.fillStyle = "#c9bd9c";
    ctx.font = `32px ${stat}`;
    const palabras = c.jugador.dato.split(" ");
    let linea = "";
    let fila = 0;
    for (const p of palabras) {
      const prueba = linea ? `${linea} ${p}` : p;
      if (ctx.measureText(prueba).width > pw && linea) {
        ctx.fillText(linea, cx, py + ph + 180 + fila * 40);
        linea = p;
        fila++;
      } else linea = prueba;
    }
    if (linea) ctx.fillText(linea, cx, py + ph + 180 + fila * 40);
  }

  ctx.textAlign = "left";
  ctx.fillStyle = "#f3e7c9";
  ctx.font = `120px ${marquee}`;
  ctx.fillText(`${c.porcentaje}%`, x + 48, y + ch - 60);
  ctx.textAlign = "right";
  ctx.font = `38px ${marquee}`;
  ctx.fillText("DE BONO", x + cw - 48, y + ch - 100);
  ctx.fillStyle = c.color;
  ctx.fillRect(x + cw - 48 - 170, y + ch - 82, 170, 46);
  ctx.fillStyle = "#0a1224";
  ctx.font = `700 28px ${stat}`;
  ctx.textAlign = "center";
  ctx.fillText(c.etiqueta.toUpperCase(), x + cw - 48 - 85, y + ch - 49);

  ctx.fillStyle = "#e8c36a";
  ctx.font = `700 54px ${marquee}`;
  ctx.fillText("SALÓN DE LA FAMA", cx, H - 120);
  ctx.fillStyle = "#c9bd9c";
  ctx.font = `600 34px ${stat}`;
  ctx.fillText("Gana la tuya cada día", cx, H - 66);
  await dibujarSticker(ctx);

  return new Promise((ok, fallo) => canvas.toBlob((b) => (b ? ok(b) : fallo(new Error("sin imagen"))), "image/png"));
}
