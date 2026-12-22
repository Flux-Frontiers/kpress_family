// The year slider in the shaders. Each gated vertex or instance carries a
// `yearWindow` [from, to); one shared uniform holds the slider year, and a
// vertex outside its window collapses to nothing. With the slider off the
// uniform is TIMELINE_OFF and every vertex draws, as today. Ported from
// knowledge_press's literary timeline (Trees.tsx, gateByYear).
//
// Leaves and sprays (instanced) go further: past their person's death they
// turn autumn and thin out over THIN_YEARS, each leaf dropping at its own
// year, and a person whose birth year is estimated (`yearEstimated` 1) is
// drawn dithered, half there, while the slider is on.
//
// Line-tree bark goes further too (`wood`): each vertex carries `woodYear`,
// the year its person's wood stands from, and fragments of wood younger than
// the slider year are discarded. A discard, not a collapse: bark rings are
// shared between two people's wood, and collapsing one ring would stretch
// its quads to the origin.

import { Color, type Material } from "three";
import { TIMELINE_OFF } from "./familyTimeline";
import { SEASONS } from "./seasons";

/** The slider year every gated shader reads; the frame loop sets it. */
export const timelineYear = { value: TIMELINE_OFF };
/** Years over which a dead person's leaves thin out. */
export const THIN_YEARS = 4;

const autumnA = { value: new Color(SEASONS.autumn.foliage[0]) };
const autumnB = { value: new Color(SEASONS.autumn.foliage[2]) };
const OFF_EDGE = (TIMELINE_OFF * 0.5).toFixed(1);

/** Vertex declarations: the window, the year and, for instances, the estimate flag. */
export function gatePrelude(instanced: boolean): string {
  return "attribute vec2 yearWindow; uniform float timelineYear;\n"
    + (instanced ? "attribute float yearEstimated; varying float vGateAutumn; varying float vGateEstimated; varying float vGateHash;\n" : "");
}

/**
 * Vertex code after `#include <begin_vertex>`: collapse `transformed` outside
 * the window. For instances, a leaf past the window's end stays up to
 * THIN_YEARS longer by a per-leaf hash, and passes autumn and estimate to the
 * fragment.
 */
export function gateVertex(instanced: boolean): string {
  if (!instanced) {
    return `float gateOff = step(${OFF_EDGE}, timelineYear);
          transformed *= max(gateOff, step(yearWindow.x, timelineYear) * (1.0 - step(yearWindow.y, timelineYear)));`;
  }
  return `float gateOff = step(${OFF_EDGE}, timelineYear);
          float gateHash = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
          float gateEnd = yearWindow.y + ${THIN_YEARS.toFixed(1)} * gateHash;
          transformed *= max(gateOff, step(yearWindow.x, timelineYear) * (1.0 - step(gateEnd, timelineYear)));
          vGateAutumn = (1.0 - gateOff) * step(yearWindow.y, timelineYear);
          vGateEstimated = (1.0 - gateOff) * yearEstimated;
          vGateHash = gateHash;`;
}

/** Fragment declarations for instances. */
export const GATE_FRAGMENT_PRELUDE = "uniform vec3 gateAutumnA; uniform vec3 gateAutumnB; varying float vGateAutumn; varying float vGateEstimated; varying float vGateHash;\n";

/**
 * Fragment code after `#include <color_fragment>`: autumn color past death,
 * and a screen-space dither that leaves an estimated person half drawn.
 */
export const GATE_FRAGMENT = `diffuseColor.rgb = mix(diffuseColor.rgb, mix(gateAutumnA, gateAutumnB, vGateHash), vGateAutumn);
          if (vGateEstimated > 0.5 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < 0.5) discard;`;

/** Bind the gate's uniforms on a compiling shader. */
export function gateUniforms(uniforms: Record<string, unknown>) {
  uniforms.timelineYear = timelineYear;
  uniforms.gateAutumnA = autumnA;
  uniforms.gateAutumnB = autumnB;
}

/**
 * Gate a material by year. Use on materials without their own onBeforeCompile.
 *
 * :param material: A three.js material.
 * :param key: Its program cache key.
 * :param instanced: An instanced leaf or spray: thin, turn autumn and dither (color materials only).
 * :param wood: Line-tree bark: also cut wood younger than the slider year, by its `woodYear` attribute.
 */
export function gateByYear(material: Material, key: string, instanced = false, wood = false) {
  const color = instanced && !("isMeshDepthMaterial" in material);
  material.onBeforeCompile = (shader) => {
    gateUniforms(shader.uniforms);
    let vertex = gateVertex(instanced);
    if (wood) vertex += "\n          vWoodYear = woodYear;";
    shader.vertexShader = gatePrelude(instanced) + (wood ? "attribute float woodYear; varying float vWoodYear;\n" : "")
      + shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>\n          ${vertex}`);
    if (color) {
      shader.fragmentShader = GATE_FRAGMENT_PRELUDE + shader.fragmentShader.replace(
        "#include <color_fragment>", `#include <color_fragment>\n          ${GATE_FRAGMENT}`);
    }
    if (wood) {
      shader.fragmentShader = "uniform float timelineYear; varying float vWoodYear;\n" + shader.fragmentShader.replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>\n          if (timelineYear < ${OFF_EDGE} && vWoodYear > timelineYear) discard;`);
    }
  };
  material.customProgramCacheKey = () => key;
}
