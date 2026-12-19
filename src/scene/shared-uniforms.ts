import { Color } from "three";

/**
 * Uniforms shared by every custom material. Materials reference these objects
 * directly (not copies), so one per-frame update reaches all of them.
 */
export const sharedUniforms = {
  uTime: { value: 0 },
  /** 0..1, brief full-frame flash for events (a cartridge going in, a state saved). */
  uFlash: { value: 0 },
  uFogColor: { value: new Color(0x000000) },
  uFogNear: { value: 3 },
  uFogFar: { value: 8 },
};

/** GLSL declarations matching `sharedUniforms`. */
export const sharedUniformsGlsl = /* glsl */ `
uniform float uTime;
uniform float uFlash;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
`;
