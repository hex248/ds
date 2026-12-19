import {
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  Vector2,
} from "three";
import { sharedUniforms, sharedUniformsGlsl } from "./shared-uniforms";
import { TRACKING_SPEED, TRACKING_WIDTH } from "./tracking";

/**
 * The post pass, split where the legible layer goes in:
 *
 * - `tape` runs at the scene's low resolution: line wobble, chroma smear, glow.
 * - `composite` runs at full resolution: it upscales the tape picture as hard
 *   pixels, lays the game screens over it with a little of the wobble, then
 *   adds tape tone, grain, dropouts and the vignette. Grain and dropouts sit on
 *   the low resolution grid so the whole frame shares one chunky picture.
 */

/** Share of the tape's slow sway the game screens get (0 = none, 1 = full). */
const SCREEN_WOBBLE = 0.35;

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const common = /* glsl */ `
${sharedUniformsGlsl}
uniform vec2 uLowResolution;
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

// slow sideways sway of the picture, smooth from line to line
float wobble(float y, float t) {
  return (sin(y * 11.0 + t * 1.3) + 0.5 * sin(y * 29.0 - t * 2.1)) * 0.0012;
}

// horizontal offset for this scanline: the sway, per-line jitter and a
// tracking band that rolls up the screen
float lineOffset(float y, float t, out float band) {
  float row = floor(y * uLowResolution.y);
  float offset = wobble(y, t);
  offset += (hash(vec2(row, floor(t * 24.0))) - 0.5) * 0.0025;
  band = smoothstep(${TRACKING_WIDTH.toFixed(4)}, 0.0, abs(y - fract(t * ${TRACKING_SPEED.toFixed(4)})));
  offset += band * (hash(vec2(row, fract(t))) - 0.5) * 0.012;
  return offset;
}
`;

const tapeFragment = /* glsl */ `
${common}
uniform sampler2D uScene;
uniform float uGlowThreshold;
uniform float uGlowRadius;
uniform float uGlowStrength;

#define GLOW_TAPS 32
#define GOLDEN_ANGLE 2.39996

const mat3 RGB_TO_YIQ = mat3(0.299, 0.596, 0.211, 0.587, -0.274, -0.523, 0.114, -0.322, 0.312);
const mat3 YIQ_TO_RGB = mat3(1.0, 1.0, 1.0, 0.956, -0.272, -1.106, 0.621, -0.647, 1.703);

// thresholds on luminance and keeps the hue, so pink glows pink
vec3 bright(vec2 uv) {
  vec3 c = texture2D(uScene, uv).rgb;
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  return c * (max(luma - uGlowThreshold, 0.0) / max(luma, 1e-4));
}

// single pass glow: a golden-angle spiral of taps over a disc, weighted toward
// the centre, with a per-pixel rotation that turns banding into grain
vec3 glow(vec2 uv) {
  float rotation = hash(gl_FragCoord.xy) * 6.28318;
  float aspect = uLowResolution.y / uLowResolution.x;
  vec3 sum = vec3(0.0);
  float weights = 0.0;
  for (int i = 0; i < GLOW_TAPS; i++) {
    float f = (float(i) + 0.5) / float(GLOW_TAPS);
    float a = float(i) * GOLDEN_ANGLE + rotation;
    vec2 offset = vec2(cos(a) * aspect, sin(a)) * sqrt(f) * uGlowRadius;
    float w = exp(-3.0 * f);
    sum += bright(uv + offset) * w;
    weights += w;
  }
  return sum / weights;
}

// sharp luma, with chroma smeared over a few pixels and shifted right, as
// tape stores colour at a fraction of the luma bandwidth
vec3 smear(vec2 uv) {
  float px = 1.0 / uLowResolution.x;
  float luma = (RGB_TO_YIQ * texture2D(uScene, uv).rgb).x;
  vec2 chroma = vec2(0.0);
  for (int i = 0; i < 4; i++) {
    vec2 tap = uv - vec2((float(i) + 0.5) * px, 0.0);
    chroma += (RGB_TO_YIQ * texture2D(uScene, tap).rgb).yz;
  }
  return max(YIQ_TO_RGB * vec3(luma, chroma / 4.0), 0.0);
}

void main() {
  float band;
  vec2 uv = vUv;
  uv.x += lineOffset(vUv.y, uTime, band);
  vec3 color = smear(uv);
  color += glow(uv) * uGlowStrength;
  color += uFlash * vec3(1.0, 0.45, 0.6) * 0.08;
  gl_FragColor = vec4(color, 1.0);
}
`;

const compositeFragment = /* glsl */ `
${common}
uniform sampler2D uTape;
uniform sampler2D uScreens;
/** 1 = the screens skip the tape effects entirely. */
uniform float uCleanScreens;

void main() {
  vec3 color = texture2D(uTape, vUv).rgb;

  // the screens sway a little with the tape but skip its jitter and tracking
  // band, which would tear their edges and text. sampled whole pixels at a
  // time, so the sway never blurs them.
  float band;
  lineOffset(vUv.y, uTime, band);
  float sway = wobble(vUv.y, uTime) * ${SCREEN_WOBBLE.toFixed(2)} * (1.0 - uCleanScreens);
  vec2 screenUv = vUv + vec2(sway, 0.0);
  // premultiplied: rgb is already scaled by coverage
  vec4 screens = texture2D(uScreens, screenUv);
  float clean = screens.a * uCleanScreens;
  color = color * (1.0 - screens.a * (1.0 - uCleanScreens)) + screens.rgb * (1.0 - uCleanScreens);

  vec2 cell = floor(vUv * uLowResolution);

  // washed-out tape tone: slightly desaturated, lifted blacks, cool shadows
  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = mix(vec3(luma), color, 0.85);
  color = color * 0.95 + vec3(0.0012, 0.0008, 0.002);

  // animated grain, stronger inside the tracking band
  float grain = hash(cell + fract(uTime * 7.0) * 113.0) - 0.5;
  color += grain * (0.005 + band * 0.012);

  // rare white dropout streaks across a single line
  float dropout = step(0.9993, hash(vec2(cell.y, floor(uTime * 15.0))));
  float streak = hash(vec2(floor(vUv.x * 12.0), cell.y + floor(uTime * 15.0)));
  color += dropout * streak * 0.35;

  // soft vignette
  vec2 centred = vUv - 0.5;
  color *= 1.0 - dot(centred, centred) * 0.6;

  // clean screens go on last, untouched
  color = color * (1.0 - clean) + screens.rgb * uCleanScreens;

  gl_FragColor = vec4(max(color, 0.0), 1.0);
  #include <colorspace_fragment>
}
`;

function fullScreen(material: ShaderMaterial) {
  // one oversized triangle covers the screen without a diagonal seam
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  return new Scene().add(mesh);
}

export function createPost() {
  const lowResolution = { value: new Vector2(1, 1) };

  const tape = new ShaderMaterial({
    vertexShader,
    fragmentShader: tapeFragment,
    uniforms: {
      ...sharedUniforms,
      uLowResolution: lowResolution,
      uScene: { value: null },
      // linear scene luminance above this bleeds into the glow
      uGlowThreshold: { value: 0.3 },
      // glow radius as a fraction of screen height
      uGlowRadius: { value: 0.085 },
      uGlowStrength: { value: 1.6 },
    },
    depthTest: false,
    depthWrite: false,
  });

  const composite = new ShaderMaterial({
    vertexShader,
    fragmentShader: compositeFragment,
    uniforms: {
      ...sharedUniforms,
      uLowResolution: lowResolution,
      uTape: { value: null },
      uScreens: { value: null },
      uCleanScreens: { value: 0 },
    },
    depthTest: false,
    depthWrite: false,
  });

  return {
    camera: new OrthographicCamera(),
    tape: { material: tape, scene: fullScreen(tape) },
    composite: { material: composite, scene: fullScreen(composite) },
    lowResolution: lowResolution.value,
  };
}
