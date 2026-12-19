// renders the favicon: the open handheld on black, run through a small take
// on the site's tape pass (low-res pixels, chroma smear, glow, grain, scanlines).

/** the tape picture is this many pixels across; the icon upscales it as hard pixels */
const LOW = 64;
const SCALE = 4;
const SIZE = LOW * SCALE;
const CORNER = 44;

// the site's palette (src/scene/look.ts), as srgb hex
const palette = {
  Body: "#c42f66",
  Trim: "#6e1433",
  Button: "#ffc4d5",
  Bezel: "#0c0609",
  Screen: "#0c0609",
  Led: "#ffd9e4",
};

function linear(hex) {
  return [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
}

function hash(x, y) {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

const clamp = (v) => Math.min(Math.max(v, 0), 1);

/** reads a bottom-up rgba image into a top-down array of [r, g, b, a] rows */
function readPixels(image) {
  const [w, h] = image.size;
  const raw = new Float32Array(w * h * 4);
  image.pixels.foreach_get(raw);
  const out = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) out.set(raw.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  return out;
}

function tape(src) {
  const at = (x, y) => (Math.min(Math.max(y, 0), LOW - 1) * LOW + Math.min(Math.max(x, 0), LOW - 1)) * 4;
  // composite onto black first
  const rgb = new Float32Array(LOW * LOW * 3);
  for (let i = 0; i < LOW * LOW; i++) {
    const a = src[i * 4 + 3];
    for (let c = 0; c < 3; c++) rgb[i * 3 + c] = src[i * 4 + c] * a;
  }
  const px = (x, y) => {
    const i = (at(x, y) / 4) * 3;
    return [rgb[i], rgb[i + 1], rgb[i + 2]];
  };

  // a tracking band across the lower third tears a few lines sideways
  const bandCentre = 0.7 * LOW;
  const shift = (y) => {
    const band = Math.max(0, 1 - Math.abs(y - bandCentre) / 3);
    return Math.round(band * (hash(y, 3) - 0.3) * 4);
  };

  const out = new Float32Array(LOW * LOW * 3);
  for (let y = 0; y < LOW; y++) {
    const dx = shift(y);
    const band = Math.max(0, 1 - Math.abs(y - bandCentre) / 3);
    for (let x = 0; x < LOW; x++) {
      const sx = x - dx;
      // sharp luma, chroma smeared over a few pixels and pulled right
      const [r, g, b] = px(sx, y);
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      let i = 0;
      let q = 0;
      for (let t = 0; t < 3; t++) {
        const [cr, cg, cb] = px(sx - 1 - t, y);
        i += 0.596 * cr - 0.274 * cg - 0.322 * cb;
        q += 0.211 * cr - 0.523 * cg + 0.312 * cb;
      }
      i /= 3;
      q /= 3;
      let color = [luma + 0.956 * i + 0.621 * q, luma - 0.272 * i - 0.647 * q, luma - 1.106 * i + 1.703 * q];

      // glow: bright pixels bleed into their neighbours, keeping their hue
      const glow = [0, 0, 0];
      let weights = 0;
      for (let oy = -4; oy <= 4; oy++) {
        for (let ox = -4; ox <= 4; ox++) {
          const d = Math.hypot(ox, oy);
          if (d > 4) continue;
          const w = Math.exp(-d * 0.7);
          const c = px(sx + ox, y + oy);
          const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
          const k = Math.max(l - 0.4, 0) / Math.max(l, 1e-4);
          for (let ch = 0; ch < 3; ch++) glow[ch] += c[ch] * k * w;
          weights += w;
        }
      }
      color = color.map((v, ch) => v + (glow[ch] / weights) * 2.2);

      // washed-out tape tone, grain, vignette
      const l = 0.2126 * color[0] + 0.7152 * color[1] + 0.0722 * color[2];
      color = color.map((v) => l + (v - l) * 0.9);
      const grain = (hash(x, y) - 0.5) * (0.035 + band * 0.1);
      const vx = x / LOW - 0.5;
      const vy = y / LOW - 0.5;
      const vignette = 1 - (vx * vx + vy * vy) * 0.6;
      for (let ch = 0; ch < 3; ch++) out[(y * LOW + x) * 3 + ch] = clamp((color[ch] + grain + 0.012) * vignette);
    }
  }
  return out;
}

/** upscales as hard pixels with a dark line under each row, inside a rounded tile */
function upscale(low) {
  const out = new Float32Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    const scan = y % SCALE === SCALE - 1 ? 0.72 : 1;
    for (let x = 0; x < SIZE; x++) {
      const li = (Math.floor(y / SCALE) * LOW + Math.floor(x / SCALE)) * 3;
      // rounded corners, antialiased over a pixel
      const cx = Math.max(CORNER - x - 0.5, x + 0.5 - (SIZE - CORNER), 0);
      const cy = Math.max(CORNER - y - 0.5, y + 0.5 - (SIZE - CORNER), 0);
      const alpha = clamp(CORNER - Math.hypot(cx, cy) + 0.5);
      // stored bottom row first
      const o = ((SIZE - 1 - y) * SIZE + x) * 4;
      for (let c = 0; c < 3; c++) out[o + c] = low[li + c] * scan;
      out[o + 3] = alpha;
    }
  }
  return out;
}

export async function renderFavicon({ ba, D, C, lid, path }) {
  lid.rotation_euler = [(105 * Math.PI) / 180, 0, 0];
  for (const [name, hex] of Object.entries(palette)) D.materials.get(name).diffuse_color = [...linear(hex), 1];
  C.view_layer.update();

  const scene = C.scene;
  scene.render.engine = "BLENDER_WORKBENCH";
  scene.render.film_transparent = true;
  scene.view_settings.view_transform = "Standard";
  scene.display.shading.light = "STUDIO";
  scene.display.shading.studio_light = "paint.sl";
  scene.display.shading.color_type = "MATERIAL";
  scene.display.shading.show_cavity = true;
  scene.display.render_aa = "OFF";

  const frame = await ba.render.frame({
    width: LOW,
    height: LOW,
    view: { location: [0.25, -3.0, 1.4], target: [0, 0, 0.32], lens: 56 },
    attach: "none",
  });

  const source = D.images.load(frame.path);
  const low = tape(readPixels(source));
  D.images.remove(source);

  const icon = D.images.new("Favicon", SIZE, SIZE, { alpha: true });
  icon.pixels.foreach_set(upscale(low));
  const saved = await ba.image.save({ image: icon.name, path, raw: true });
  D.images.remove(icon);
  return saved;
}
