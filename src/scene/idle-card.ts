import { CanvasTexture, LinearFilter, SRGBColorSpace } from "three";

const WIDTH = 256;
const SCREEN_HEIGHT = 192;

/**
 * What the screens show before a game draws its first frame: both screens
 * stacked, top first, matching the layout of the emulator's frames. Just the
 * unlit panel, with a faint glow in the middle.
 */
export function createIdleCard() {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = SCREEN_HEIGHT * 2;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.flipY = false;

  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  for (const top of [0, SCREEN_HEIGHT]) {
    const gradient = ctx.createRadialGradient(
      WIDTH / 2,
      top + SCREEN_HEIGHT / 2,
      0,
      WIDTH / 2,
      top + SCREEN_HEIGHT / 2,
      WIDTH * 0.7,
    );
    gradient.addColorStop(0, "#1a0b11");
    gradient.addColorStop(1, "#060204");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, top, WIDTH, SCREEN_HEIGHT);
  }

  texture.needsUpdate = true;
  return texture;
}
