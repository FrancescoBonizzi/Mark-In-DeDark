import { CanvasSource, Rectangle, Texture } from "pixi.js";

/**
 * Sagome bianche dei fotogrammi: stessa forma e stessa misura, colore bianco pieno dove il fotogramma è opaco. Con
 * una tinta, una sagoma si disegna esattamente di quel colore, cosa che la texture vera non permette (la tinta la
 * moltiplica). Servono alla mappa dei piedi di ShadowSystem.
 *
 * Ogni sagoma è una tela piccola, fatta la prima volta che il fotogramma compare e poi riusata. Un fotogramma ruotato
 * nell'atlas, o la cui immagine non si può disegnare su una tela, non ha sagoma (null). Le chiavi sono deboli perché la
 * caduta in trappola crea un ritaglio per ogni riga che affonda, e le loro tele resterebbero in memoria per sempre.
 */
const sagome = new WeakMap<Texture, Texture | null>();

type Disegnabile = CanvasImageSource & { width: number; height: number };

export function sagomaDi(texture: Texture): Texture | null {
  const pronta = sagome.get(texture);
  if (pronta !== undefined) return pronta;
  const fatta = crea(texture);
  sagome.set(texture, fatta);
  return fatta;
}

function crea(texture: Texture): Texture | null {
  const source = texture.source;
  const immagine = source.resource as Disegnabile | null;
  if (texture.rotate !== 0 || !immagine || typeof immagine.width !== "number") return null;
  const r = source.resolution;
  const { x, y, width, height } = texture.frame;
  const w = Math.round(width * r);
  const h = Math.round(height * r);
  if (w <= 0 || h <= 0) return null;

  const tela = document.createElement("canvas");
  tela.width = w;
  tela.height = h;
  const ctx = tela.getContext("2d");
  if (!ctx) return null;
  try {
    ctx.drawImage(immagine, Math.round(x * r), Math.round(y * r), w, h, 0, 0, w, h);
  } catch {
    return null;
  }
  // Tiene l'alfa del fotogramma e mette il bianco dove c'è.
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);

  const sagoma = new CanvasSource({ resource: tela, resolution: r, scaleMode: source.style.scaleMode });
  return new Texture({
    source: sagoma,
    frame: new Rectangle(0, 0, width, height),
    orig: texture.orig,
    ...(texture.trim ? { trim: texture.trim } : {}),
    ...(texture.defaultAnchor ? { defaultAnchor: texture.defaultAnchor } : {}),
  });
}
