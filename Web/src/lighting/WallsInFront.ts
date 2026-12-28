import { Container, RenderTexture, Sprite, Texture, type Renderer } from "pixi.js";
import { Z_OVERALL } from "../grid/ZIndexCalculator";
import { GAME_PIXEL_UNITS, RENDER_H, RENDER_W, snappedSpritePosition } from "../world/pixelGrid";
import { copertoDaMuro } from "./piedi";

/** Il buco, in pixel della RT: largo quanto un corridoio visto da Mark, col bordo che sfuma. */
const HOLE_W = 512;
const HOLE_H = 256;
/** Il suo centro sotto quello di Mark, in pixel di gioco: i muri davanti gli coprono le gambe, non la testa. */
const HOLE_BELOW = 13;
/** Quanto del muro si toglie al centro: sopra Mark ne resta un velo, sul pavimento niente (la luce scarta le alfe sotto 0,5). */
const HOLE_STRENGTH = 0.94;

/** A quanto dal centro di un pezzo si guarda il pavimento che copre: per un pilastro, le due celle fra cui sta. */
const COVER_SPREAD = 40;

type IsFloor = (x: number, y: number) => boolean;
type Draw = (container: Container, target: RenderTexture, clear: boolean) => void;

/** Muri da bucare, e ciò che si ridisegna sopra di loro: nell'ordine, dal più lontano al più vicino. */
interface Layer { walls: Sprite[]; over: Sprite[] }

interface Tools {
  target: RenderTexture;
  /** I muri da bucare, in coordinate di mondo, col buco sopra. */
  wallsScene: Container;
  walls: Container;
  soft: Sprite;
  hard: Sprite;
  /** I muri bucati, e in coordinate di mondo ciò che hanno davanti. */
  overScene: Container;
  over: Container;
}

/**
 * I muri che stanno davanti a Mark si aprono attorno a lui, così in un corridoio stretto si vedono i suoi piedi e la
 * cella in cui sta. Vale per ogni passata degli oggetti: colore, piedi, normal, specular e luce propria.
 *
 * Si bucano solo i pezzi segnati come muro (`segnaMuro`) che coprono pavimento: un mostro davanti a Mark resta intero, e
 * così i fianchi di un corridoio, dietro cui c'è il vuoto. I muri si disegnano a
 * parte, perché cancellare nella scena toglierebbe anche Mark.
 */
export class WallsInFront {
  /** Chi si deve vedere: null, e i muri restano interi. */
  mark: Sprite | null = null;
  /** Se in quel punto del mondo si cammina. */
  isFloor: IsFloor = () => false;

  private readonly _layers = new Map<Container, Layer[]>();
  private readonly _hidden: Sprite[] = [];
  /** Creati al primo muro davanti a Mark: nei livelli larghi non servono mai. */
  private _tools: Tools | null = null;

  /** Una volta a fotogramma: quali muri bucare in ogni contenitore, e cosa ridisegnarci sopra. */
  follow(...containers: Container[]): void {
    this._layers.clear();
    const { mark } = this;
    if (!mark || mark.destroyed) return;
    for (const container of containers) this._layers.set(container, layersInFront(container, mark, this.isFloor));
  }

  /** `camera` è il contenitore del mondo, da cui si prende l'inquadratura; `draw` disegna un contenitore del mondo. */
  render(renderer: Renderer, camera: Container, container: Container, target: RenderTexture, clear: boolean, isHardEdged: boolean, draw: Draw): void {
    const layers = this._layers.get(container);
    if (!layers?.length || !this.mark) {
      draw(container, target, clear);
      return;
    }
    for (const { walls } of layers) {
      for (const s of walls) {
        if (!s.visible) continue;
        s.visible = false;
        this._hidden.push(s);
      }
    }
    try {
      draw(container, target, clear);
    } finally {
      for (const s of this._hidden) s.visible = true;
      this._hidden.length = 0;
    }

    const tools = (this._tools ??= createTools());
    for (const world of [tools.walls, tools.over]) {
      world.position.copyFrom(camera.position);
      world.scale.copyFrom(camera.scale);
      world.pivot.copyFrom(camera.pivot);
    }
    tools.soft.visible = !isHardEdged;
    tools.hard.visible = isHardEdged;
    // In pixel interi di gioco, due della RT l'uno.
    const x = 2 * Math.round(((this.mark.x - camera.pivot.x) * camera.scale.x + camera.position.x) / 2);
    const y = 2 * Math.round(((this.mark.y - camera.pivot.y) * camera.scale.y + camera.position.y) / 2 + HOLE_BELOW);
    tools.soft.position.set(x, y);
    tools.hard.position.set(x, y);
    for (const { walls, over } of layers) {
      copyInto(tools.walls, walls);
      renderer.render({ container: tools.wallsScene, target: tools.target, clear: true });
      copyInto(tools.over, over);
      renderer.render({ container: tools.overScene, target, clear: false });
    }
  }

  destroy(): void {
    this.mark = null;
    this._layers.clear();
    if (!this._tools) return;
    const { target, wallsScene, overScene, soft, hard } = this._tools;
    for (const hole of [soft, hard]) hole.destroy({ texture: true, textureSource: true });
    wallsScene.destroy({ children: true });
    overScene.destroy({ children: true });
    target.destroy(true);
  }
}

/**
 * Copie degli sprite come sono adesso, sul pixel di gioco e con texture e tinta della passata in corso: spostare gli
 * originali ne cambierebbe l'ordine nel loro contenitore, e a pari zIndex decide lui chi sta sopra.
 */
function copyInto(world: Container, sprites: readonly Sprite[]): void {
  while (world.children.length < sprites.length) world.addChild(new Sprite());
  world.children.forEach((child, i) => {
    const copy = child as Sprite;
    const s = sprites[i];
    copy.visible = s !== undefined && s.visible;
    if (!s) return;
    const p = snappedSpritePosition(s);
    copy.texture = s.texture;
    copy.anchor.copyFrom(s.anchor);
    copy.position.set(p.x, p.y);
    copy.scale.copyFrom(s.scale);
    copy.rotation = s.rotation;
    copy.tint = s.tint;
    copy.alpha = s.alpha;
  });
}

interface Box { left: number; top: number; right: number; bottom: number }

function boxOf(sprite: Sprite): Box {
  const { width, height } = sprite.texture.orig;
  const p = snappedSpritePosition(sprite);
  const left = p.x - sprite.anchor.x * width;
  const top = p.y - sprite.anchor.y * height;
  return { left, top, right: left + width, bottom: top + height };
}

const overlap = (a: Box, b: Box): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** I muri davanti a Mark toccati dal buco, più ciò che si disegna dopo uno di loro e gli sta sopra. */
function layersInFront(container: Container, mark: Sprite, isFloor: IsFloor): Layer[] {
  const halfW = (HOLE_W / 4) * GAME_PIXEL_UNITS;
  const halfH = (HOLE_H / 4) * GAME_PIXEL_UNITS;
  const y = mark.y + HOLE_BELOW * GAME_PIXEL_UNITS;
  const hole: Box = { left: mark.x - halfW, right: mark.x + halfW, top: y - halfH, bottom: y + halfH };
  const inFront: Piece[] = [];
  for (const sprite of container.children) {
    if (!(sprite instanceof Sprite) || !sprite.visible || sprite.zIndex <= mark.zIndex) continue;
    const box = boxOf(sprite);
    // Ciò che è sopra a tutto (l'arco di un portone, la cima di un muro crollato) resta intero: Mark ci passa sotto.
    inFront.push({ sprite, box, isWall: sprite.zIndex < Z_OVERALL && overlap(box, hole) && coversFloor(sprite, isFloor), layer: 0 });
  }
  if (!inFront.some((p) => p.isWall)) return [];
  // A pari zIndex vale l'ordine nel contenitore, che `sort` conserva.
  inFront.sort((a, b) => a.sprite.zIndex - b.sprite.zIndex);
  const layers: Layer[] = [];
  const drawn: Piece[] = [];
  for (const piece of inFront) {
    const below = drawn.filter((p) => overlap(p.box, piece.box));
    // Chi non copre nessun muro bucato è già al suo posto nella scena.
    if (!piece.isWall && below.length === 0) continue;
    // Un muro che copre qualcosa di ridisegnato va nel giro dopo; quasi sempre ne basta uno.
    piece.layer = Math.max(0, ...below.map((p) => p.layer + (piece.isWall && !p.isWall ? 1 : 0)));
    const layer = (layers[piece.layer] ??= { walls: [], over: [] });
    (piece.isWall ? layer.walls : layer.over).push(piece.sprite);
    drawn.push(piece);
  }
  return layers;
}

function coversFloor(sprite: Sprite, isFloor: IsFloor): boolean {
  const covered = copertoDaMuro(sprite);
  return covered !== undefined && isFloor(covered.x - COVER_SPREAD, covered.y) && isFloor(covered.x + COVER_SPREAD, covered.y);
}

interface Piece { sprite: Sprite; box: Box; isWall: boolean; layer: number }

function createTools(): Tools {
  // NOTE: su una RT già disegnata la fusione vale solo per chi sta dentro un contenitore, non per lo sprite alla radice.
  const target = RenderTexture.create({ width: RENDER_W, height: RENDER_H });
  const [walls, over, wallsScene, overScene] = [new Container(), new Container(), new Container(), new Container()];
  const [soft, hard] = [holeSprite(false), holeSprite(true)];
  wallsScene.addChild(walls, soft, hard);
  overScene.addChild(new Sprite(target), over);
  return { target, walls, over, wallsScene, overScene, soft, hard };
}

/** `isHard`: il bordo netto a metà della sfumatura. */
function holeSprite(isHard: boolean): Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = HOLE_W;
  canvas.height = HOLE_H;
  const context = canvas.getContext("2d")!;
  const image = context.createImageData(HOLE_W, HOLE_H);
  const fall = (from: number, to: number, v: number): number => {
    const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
    return 1 - t * t * (3 - 2 * t);
  };
  for (let y = 0; y < HOLE_H; y++) {
    for (let x = 0; x < HOLE_W; x++) {
      const side = fall(0.45, 1, Math.abs(x + 0.5 - HOLE_W / 2) / (HOLE_W / 2));
      const a = side * fall(150, 200, y) * (1 - fall(0, 24, y)) * HOLE_STRENGTH;
      image.data.set([255, 255, 255, isHard ? (a > 0.5 ? 255 : 0) : Math.round(a * 255)], (y * HOLE_W + x) * 4);
    }
  }
  context.putImageData(image, 0, 0);
  const sprite = new Sprite(Texture.from(canvas, true));
  sprite.anchor.set(0.5);
  sprite.blendMode = "erase";
  return sprite;
}
