import { CanvasTexture, LinearFilter, SRGBColorSpace } from "three";

/** Canvas pixels per DS pixel; text is drawn finer than the LCD so it reads cleanly. */
const SCALE = 4;
const WIDTH = 256 * SCALE;
const SCREEN_HEIGHT = 192 * SCALE;

/**
 * What the screens show with no cartridge in: both screens stacked, top
 * first, matching the layout of the emulator's frames.
 */
export async function createIdleCard() {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = SCREEN_HEIGHT * 2;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.flipY = false;

  await document.fonts.load(`500 ${12 * SCALE}px "Geist Mono"`);
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;

  const screen = (top: number) => {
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
  };

  const text = (value: string, y: number, size: number, color: string, spacing: number) => {
    ctx.font = `500 ${size * SCALE}px "Geist Mono", ui-monospace, monospace`;
    ctx.letterSpacing = `${spacing * size * SCALE}px`;
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // letter spacing trails the last glyph; shift back by half of it to centre
    ctx.fillText(value, WIDTH / 2 + (spacing * size * SCALE) / 2, y);
  };

  screen(0);
  text("no cartridge", SCREEN_HEIGHT * 0.46, 15, "#ffb3c8", 0.3);
  text("drop a .nds file anywhere", SCREEN_HEIGHT * 0.6, 8, "#ffb3c880", 0.2);

  screen(SCREEN_HEIGHT);
  text("tap to load a rom", SCREEN_HEIGHT * 1.5, 11, "#ffb3c8", 0.3);

  texture.needsUpdate = true;
  return texture;
}
