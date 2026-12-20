import { type Color, DoubleSide, ShaderMaterial, type Texture, Vector4 } from "three";
import { PALETTE } from "./look";
import { sharedUniforms, sharedUniformsGlsl } from "./shared-uniforms";

const surfaceVertex = /* glsl */ `
varying vec3 vNormal;
varying vec3 vViewPosition;
#ifdef USE_DETAIL
varying vec2 vUv;
#endif

void main() {
#ifdef USE_DETAIL
  vUv = uv;
#endif
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vViewPosition = -mvPosition.xyz;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPosition;
}
`;

// wrapped diffuse from a fixed key light, a rim, and emission brightest at the silhouette
const shadeGlsl = /* glsl */ `
vec3 shade(vec3 base, vec3 emissive, vec3 normal, vec3 viewPosition) {
  vec3 n = normalize(normal);
  vec3 v = normalize(viewPosition);
  // key light from upper left, in view space
  vec3 l = normalize(vec3(-0.5, 0.7, 0.6));
  // wrapped so the far side never goes fully black
  float diffuse = clamp((dot(n, l) + 0.35) / 1.35, 0.0, 1.0);
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  vec3 color = base * (0.12 + 0.9 * diffuse);
  color += base * rim * 0.6;
  // self-lit edges cross 1.0, so they glow
  color += emissive * (0.6 + 0.8 * rim);
  return color;
}

// a flash tints everything with the hue rather than bleaching it, then fog
vec3 finish(vec3 color, vec3 viewPosition) {
  color = mix(color, vec3(1.0, 0.7, 0.8), uFlash * 0.4);
  float fog = smoothstep(uFogNear, uFogFar, length(viewPosition));
  return mix(color, uFogColor, fog);
}
`;

// a glossy surface's highlights: a lamp's, a broad soft light reflected across
// it and a sheen towards grazing angles, all tighter and brighter as it gets
// glossier. matte surfaces keep only a dim, wide highlight. the lamp hangs
// close above the device, a little to the left (the camera is about 4 units
// back), so its highlight sweeps across the closed lid rather than filling it.
const specularGlsl = /* glsl */ `
vec3 specular(float gloss, vec3 normal, vec3 viewPosition) {
  vec3 n = normalize(normal);
  vec3 v = normalize(viewPosition);
  vec3 l = normalize(vec3(-0.4, 2.4, -3.4) + viewPosition);
  float highlight = pow(max(dot(n, normalize(l + v)), 0.0), mix(6.0, 60.0, gloss)) * mix(0.04, 0.6, gloss);
  float facing = dot(reflect(-v, n), normalize(vec3(-0.55, 0.62, 0.56)));
  float softbox = smoothstep(0.45, 0.85, facing) * gloss * 0.22;
  float fresnel = pow(1.0 - max(dot(n, v), 0.0), 5.0) * gloss * 0.35;
  return vec3(1.0, 0.86, 0.9) * (highlight + softbox + fresnel);
}
`;

const surfaceFragment = /* glsl */ `
${sharedUniformsGlsl}
uniform vec3 uColor;
uniform vec3 uEmissive;
/** 0..1, light leaking out of a pressed button or a lit LED. */
uniform float uGlow;
uniform vec3 uGlowColor;
#ifdef USE_DETAIL
/** Baked detail (scripts/model/detail.js): r occlusion, g gloss, b share of the tone colour. */
uniform sampler2D uDetail;
uniform vec3 uToneColor;
uniform vec3 uToneEmissive;
varying vec2 vUv;
#endif

varying vec3 vNormal;
varying vec3 vViewPosition;
${shadeGlsl}
${specularGlsl}

void main() {
#ifdef USE_DETAIL
  vec3 detail = texture2D(uDetail, vUv).rgb;
  vec3 base = mix(uColor, uToneColor, detail.b);
  vec3 emissive = mix(uEmissive, uToneEmissive, detail.b);
  vec3 color = (shade(base, emissive, vNormal, vViewPosition) + specular(detail.g, vNormal, vViewPosition)) * detail.r;
#else
  vec3 color = shade(uColor, uEmissive, vNormal, vViewPosition);
#endif
  color += uGlowColor * uGlow;
  gl_FragColor = vec4(finish(color, vViewPosition), 1.0);
}
`;

export interface SurfaceOptions {
  /** Colour of the light leaking out (`uGlow`). */
  glowColor?: Color;
  /**
   * The handheld's baked detail atlas, read with the mesh's first uvs. Its tone
   * channel blends towards `toneColor`, self-lit by `toneEmission`.
   */
  detail?: Texture | null;
  toneColor?: Color;
  toneEmission?: number;
}

/** Shell, buttons and trim: wrapped diffuse, rim and silhouette emission, plus gloss and occlusion with a detail atlas. */
export function createSurfaceMaterial(color: Color, emission: number, options: SurfaceOptions = {}) {
  const { glowColor = PALETTE.hot, detail = null, toneColor = PALETTE.trim, toneEmission = 0.12 } = options;
  return new ShaderMaterial({
    vertexShader: surfaceVertex,
    fragmentShader: surfaceFragment,
    defines: detail ? { USE_DETAIL: "" } : {},
    uniforms: {
      ...sharedUniforms,
      uColor: { value: color.clone() },
      uEmissive: { value: color.clone().multiplyScalar(emission) },
      uGlow: { value: 0 },
      uGlowColor: { value: glowColor.clone() },
      uDetail: { value: detail },
      uToneColor: { value: toneColor.clone() },
      uToneEmissive: { value: toneColor.clone().multiplyScalar(toneEmission) },
    },
  });
}

/** Shared by both screens: 1 while drawing the full resolution legible layer. */
export const screenSharp = { value: 0 };

/** How bright the screens are in the low resolution scene, so their light glows into the frame. */
const SCREEN_GLOW = 1.5;
/** Darkening where the LCD meets the glass, at the very edge, 0..1. */
const LCD_EDGE_SHADOW = 0.65;
/** Width of that shadow, as a fraction of the screen's height. */
const LCD_EDGE_WIDTH = 0.025;
/** Darkening of the gaps between LCD pixels once they're big enough to see, 0..1. */
const LCD_GRID = 0.14;

const glassVertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewPosition;

void main() {
  vUv = uv;
  vNormal = normalize(normalMatrix * normal);
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vViewPosition = -mvPosition.xyz;
  gl_Position = projectionMatrix * mvPosition;
}
`;

// the glass over the screens and their black margins: a soft light reflected
// as a broad diagonal streak, plus a sheen that grows towards grazing angles.
// it's worked out in view space, so it runs unbroken across glass and LCD.
const glassGlsl = /* glsl */ `
vec3 glassReflection(vec3 normal, vec3 viewPosition) {
  vec3 n = normalize(normal);
  vec3 v = normalize(viewPosition);
  vec3 r = reflect(-v, n);
  float facing = dot(r, normalize(vec3(-0.55, 0.62, 0.56)));
  float streak = exp(-pow((facing - 0.62) / 0.05, 2.0)) * 0.05;
  float wash = smoothstep(0.45, 0.75, facing) * 0.025;
  float fresnel = pow(1.0 - max(dot(n, v), 0.0), 5.0) * 0.2;
  return vec3(1.0, 0.86, 0.9) * (streak + wash + fresnel);
}
`;

const glassFragment = /* glsl */ `
${sharedUniformsGlsl}
uniform vec3 uColor;
/** The shell the glass sits in, and its emission. */
uniform vec3 uShellColor;
uniform vec3 uShellEmissive;
uniform float uSharp;
varying vec3 vNormal;
varying vec3 vViewPosition;
${shadeGlsl}
${glassGlsl}

void main() {
  // the low resolution copy is jittered and smeared by the tape, and would
  // poke dark blocks out past the crisp glass; shading it as the shell it
  // sits in hides that, and the full resolution pass draws the real glass
  vec3 color = uSharp > 0.5
    ? uColor + glassReflection(vNormal, vViewPosition)
    : shade(uShellColor, uShellEmissive, vNormal, vViewPosition);
  gl_FragColor = vec4(finish(color, vViewPosition), 1.0);
}
`;

/** Black glass around the screens, legible-pass only; see glassFragment. */
export function createGlassMaterial(color: Color, shellColor: Color, shellEmission: number) {
  return new ShaderMaterial({
    vertexShader: glassVertex,
    fragmentShader: glassFragment,
    uniforms: {
      ...sharedUniforms,
      uColor: { value: color.clone() },
      uShellColor: { value: shellColor.clone() },
      uShellEmissive: { value: shellColor.clone().multiplyScalar(shellEmission) },
      uSharp: screenSharp,
    },
  });
}

// sharp bilinear: nearest-neighbour texels with a one-pixel blend at their
// edges, so magnified pixels stay square without shimmering at an angle.
const sharpUvGlsl = /* glsl */ `
vec2 sharpUv(vec2 uv, vec2 size) {
  vec2 texel = uv * size;
  vec2 width = max(fwidth(texel), vec2(1e-4));
  vec2 f = fract(texel) - 0.5;
  texel = floor(texel) + 0.5 + clamp(f / width, -0.5, 0.5);
  return texel / size;
}
`;

const screenFragment = /* glsl */ `
${sharedUniformsGlsl}
uniform sampler2D uFrame;
uniform sampler2D uIdle;
uniform vec2 uFrameSize;
/** This screen's picture in the frame texture: u, v of its corner, then its width and height in uv. */
uniform vec4 uRect;
/** This screen's size in pixels. */
uniform vec2 uPicture;
/** 0 = top screen, 1 = bottom screen (each is half of the stacked idle card). */
uniform float uHalf;
/** 0 = game frame, 1 = the idle card (no cartridge). */
uniform float uIdleMix;
/** 0..1 backlight. */
uniform float uPower;
/** 1 in the full resolution legible pass, 0 in the low resolution scene. */
uniform float uSharp;
/** Controller stylus: x, y in screen pixels, z = touching, w = visible. */
uniform vec4 uCursor;

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewPosition;
${shadeGlsl}
${glassGlsl}

${sharpUvGlsl}

// thin dark lines between LCD pixels, faded in only once a DS pixel covers
// several display pixels, so they never alias
float lcdGrid(vec2 uv, vec2 size) {
  vec2 texel = uv * size;
  vec2 width = max(fwidth(texel), vec2(1e-4));
  float magnification = 1.0 / max(width.x, width.y);
  vec2 distance = abs(fract(texel) - 0.5);
  vec2 line = smoothstep(vec2(0.5) - width * 0.9, vec2(0.5), distance);
  float amount = max(line.x, line.y) * smoothstep(2.5, 4.5, magnification);
  return 1.0 - amount * ${LCD_GRID.toFixed(2)};
}

void main() {
  // the frame holds both screens, top first, row 0 at v = 0. glTF uvs run
  // top down too, so v = 0 is the top of the picture.
  vec2 uv = uRect.xy + vUv * uRect.zw;
  vec3 game = texture2D(uFrame, sharpUv(uv, uFrameSize)).rgb * lcdGrid(uv, uFrameSize);
  vec3 idle = texture2D(uIdle, vec2(vUv.x, (vUv.y + uHalf) * 0.5)).rgb;
  vec3 color = mix(game, idle, uIdleMix) * uPower;

  // controller stylus: a ring with a dark halo, so it reads on any picture,
  // and a dot in the middle while it touches
  vec2 px = vUv * uPicture;
  float d = length(px - uCursor.xy);
  float halo = smoothstep(7.5, 6.5, d) * smoothstep(3.0, 4.0, d);
  float ring = smoothstep(6.5, 5.5, d) * smoothstep(4.0, 5.0, d);
  float tip = smoothstep(2.5, 1.5, d) * uCursor.z;
  color = mix(color, vec3(0.05, 0.0, 0.02), halo * 0.6 * uCursor.w);
  color = mix(color, vec3(1.0, 0.62, 0.74), max(ring, tip) * uCursor.w);

  if (uSharp < 0.5) {
    color *= ${SCREEN_GLOW.toFixed(2)};
    color = finish(color, vViewPosition);
  } else {
    // the LCD sits a little below the glass: its edges fall into shadow
    vec2 edge = min(vUv, 1.0 - vUv) * vec2(uPicture.x / uPicture.y, 1.0);
    float inset = smoothstep(0.0, ${LCD_EDGE_WIDTH.toFixed(3)}, min(edge.x, edge.y));
    color *= mix(1.0 - ${LCD_EDGE_SHADOW.toFixed(2)}, 1.0, inset);
    color += glassReflection(vNormal, vViewPosition);
  }
  gl_FragColor = vec4(color, 1.0);
}
`;

export function createScreenMaterial(frame: Texture, idle: Texture, half: 0 | 1) {
  return new ShaderMaterial({
    vertexShader: glassVertex,
    fragmentShader: screenFragment,
    uniforms: {
      ...sharedUniforms,
      uFrame: { value: frame },
      uIdle: { value: idle },
      uFrameSize: { value: [256, 384] },
      uRect: { value: new Vector4(0, half * 0.5, 1, 0.5) },
      uPicture: { value: [256, 192] },
      uHalf: { value: half },
      uIdleMix: { value: 1 },
      uPower: { value: 0 },
      uSharp: screenSharp,
      // hidden (w = 0) until the stylus is shown; a bare Vector4 would start visible at w = 1
      uCursor: { value: new Vector4(0, 0, 0, 0) },
    },
  });
}

const labelFragment = /* glsl */ `
${sharedUniformsGlsl}
uniform sampler2D uLabel;
uniform vec2 uLabelSize;
/** 0..1, lift and light while the cartridge is under the pointer. */
uniform float uGlow;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewPosition;
${shadeGlsl}
${glassGlsl}
${sharpUvGlsl}

void main() {
  vec4 label = texture2D(uLabel, sharpUv(vUv, uLabelSize));
  vec3 color = shade(label.rgb, label.rgb * (0.08 + uGlow * 0.25), vNormal, vViewPosition);
  // printed paper with a faint gloss
  color += glassReflection(vNormal, vViewPosition) * 0.5;
  color = finish(color, vViewPosition);
  // premultiplied, so the legible pass composites a see-through label cleanly
  gl_FragColor = vec4(color * label.a, label.a);
}
`;

/**
 * A cartridge's printed label, drawn in both passes: lit like the shell, with
 * its pixel art kept square. `texture` should be nearest filtered, with flipY off.
 */
export function createLabelMaterial(texture: Texture) {
  const image = texture.image as { width: number; height: number };
  return new ShaderMaterial({
    vertexShader: glassVertex,
    fragmentShader: labelFragment,
    uniforms: {
      ...sharedUniforms,
      uLabel: { value: texture },
      uLabelSize: { value: [image.width, image.height] },
      uGlow: { value: 0 },
    },
    transparent: true,
    premultipliedAlpha: true,
  });
}

// skinned (its sleeves bend with its arms), carrying the occlusion baked into its
// vertex colours: red for a surface's outside, green for its inside
const wraithVertex = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
varying vec3 vNormal;
varying vec3 vViewPosition;
varying vec2 vOcclusion;

void main() {
#if defined( USE_COLOR_ALPHA ) || defined( USE_COLOR )
  vOcclusion = color.rg;
#else
  vOcclusion = vec2(1.0);
#endif
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vNormal = normalize(transformedNormal);
  vViewPosition = -mvPosition.xyz;
}
`;

const wraithFragment = /* glsl */ `
${sharedUniformsGlsl}
uniform vec3 uColor;
/** Self-lit share, for the eyes' faint glow. */
uniform float uEmission;
/** 0 swallowed by the dark, 1 fully there. */
uniform float uFade;
/** How strong the cold light from below is. */
uniform float uUnderlight;
/** How far its dark has drawn back, in world units: the fog, pushed away as it's revealed. */
uniform float uDarkness;
varying vec3 vNormal;
varying vec3 vViewPosition;
varying vec2 vOcclusion;
${shadeGlsl}

void main() {
  // cloth is seen from both sides, each with its own shading
  vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
  float occlusion = gl_FrontFacing ? vOcclusion.r : vOcclusion.g;
  occlusion *= occlusion;
  vec3 v = normalize(vViewPosition);
  // lit from below and in front, as if by the broken screen's last glow, with a thin cold rim
  vec3 under = normalize(vec3(0.15, -0.75, 0.65));
  float light = clamp((dot(n, under) + 0.1) / 1.1, 0.0, 1.0);
  float rim = pow(1.0 - max(dot(n, v), 0.0), 4.0);
  vec3 cold = vec3(0.78, 0.86, 1.0);
  vec3 color = uColor * cold * (light * light * uUnderlight + 0.02) * occlusion + cold * rim * 0.08 * uUnderlight * occlusion;
  color += uColor * uEmission;
  color = mix(color, vec3(1.0, 0.7, 0.8), uFlash * 0.4);
  float fog = smoothstep(uFogNear + uDarkness, uFogFar + uDarkness * 1.6, length(vViewPosition));
  // faded last, so out of sight means black, not the fog's colour
  gl_FragColor = vec4(mix(color, uFogColor, fog) * uFade, 1.0);
}
`;

/**
 * The thing behind the handheld: lit only from below, in cold light, shaded by
 * its baked occlusion, and faded out of (and back into) the dark by `uFade`.
 * Seen from both sides, for the inside of its hood.
 */
export function createWraithMaterial(color: Color, emission: number, darkness: { value: number }) {
  return new ShaderMaterial({
    vertexShader: wraithVertex,
    fragmentShader: wraithFragment,
    side: DoubleSide,
    vertexColors: true,
    uniforms: {
      ...sharedUniforms,
      uColor: { value: color.clone() },
      uEmission: { value: emission },
      uFade: { value: 0 },
      uUnderlight: { value: 1 },
      uDarkness: darkness,
    },
  });
}
