// The year slider in the vertex shader. Each gated vertex or instance carries
// a `yearWindow` [from, to); one shared uniform holds the slider year, and a
// vertex outside its window collapses to nothing. With the slider off the
// uniform is TIMELINE_OFF and every vertex draws, as today. Ported from
// knowledge_press's literary timeline (Trees.tsx, gateByYear).

import type { Material } from "three";
import { TIMELINE_OFF } from "./familyTimeline";

/** The slider year every gated shader reads; the frame loop sets it. */
export const timelineYear = { value: TIMELINE_OFF };

/** The vertex prelude: the window attribute and the year uniform. */
export const GATE_PRELUDE = "attribute vec2 yearWindow; uniform float timelineYear;\n";

/** 1 when the vertex shows at the slider year, else 0. */
export const GATE_SHOWN =
  `max(step(${(TIMELINE_OFF * 0.5).toFixed(1)}, timelineYear), step(yearWindow.x, timelineYear) * (1.0 - step(yearWindow.y, timelineYear)))`;

/**
 * Gate a material by year: collapse `transformed` outside the window. Use on
 * materials without their own onBeforeCompile.
 *
 * :param material: A three.js material.
 * :param key: Its program cache key.
 */
export function gateByYear(material: Material, key: string) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.timelineYear = timelineYear;
    shader.vertexShader = GATE_PRELUDE + shader.vertexShader.replace(
      "#include <begin_vertex>", `#include <begin_vertex>\n          transformed *= ${GATE_SHOWN};`);
  };
  material.customProgramCacheKey = () => key;
}
