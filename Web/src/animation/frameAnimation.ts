import { Spritesheet, Texture } from "pixi.js";
import { getTexture } from "../assets/AssetsLoader";
import { SpriteAnimation } from "./SpriteAnimation";

/** Durata di un frame dei personaggi non ancora rifatti (C# CharactersAnimationsMillisecondsBetweenFrames). */
export const FRAME_DURATION_MS = 150;

/**
 * Animazione dai frame `<baseName>_1..frameCount` di un atlas, con le normal `_normal` accanto. Comune a Mark e
 * ai nemici. Una normal mancante non dà errore ma fa slittare le altre sugli ultimi frame: i frame rifatti ne
 * hanno sempre una ciascuno. Con `withNormals` falso non le cerca: per ciò che non ne ha mai (le ombre, la morte
 * di Mark sopra il buio).
 */
export function buildFrameAnimation(
  sheets: Spritesheet[],
  baseName: string,
  frameCount: number,
  loop = true,
  frameDurationMs = FRAME_DURATION_MS,
  withNormals = true,
): SpriteAnimation {
  const frames: Texture[] = [];
  const normals: Texture[] = [];
  for (let i = 1; i <= frameCount; i++) {
    frames.push(getTexture(sheets, `${baseName}_${i}`));
    if (!withNormals) continue;
    try {
      normals.push(getTexture(sheets, `${baseName}_${i}_normal`));
    } catch {
      /* frame senza normal */
    }
  }
  return new SpriteAnimation(frames, normals, frameDurationMs, loop);
}
