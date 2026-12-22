import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, InstancedBufferAttribute, InstancedMesh, MeshDepthMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, RepeatWrapping, RGBADepthPacking, SRGBColorSpace } from "three";
import { COARSE_POINTER, textureAnisotropy } from "./Environment";
import { openPerson } from "./FamilyReader";
import { HUB_PLAQUE_DIR, HUB_PLAQUE_DIST, type Forest } from "./forest";
import type { SeasonName } from "./seasons";
import { Lectern } from "./Signposts";
import { useGame } from "./store";
import { gateByYear } from "./timelineGate";
import { UplightFixtures, useUplitMaterials } from "./Uplights";

// Redwoods are evergreen: the crown keeps its colour through the year, a touch
// fresher in spring and frosted in winter.
const FOLIAGE: Record<SeasonName, string> = {
  spring: "#3d6236",
  summer: "#2f5130",
  autumn: "#35502e",
  winter: "#4a5d52",
};

/** Seamless value noise on a gx by gy lattice, smoothly interpolated; u and v in [0, 1). */
function tiledNoise(u: number, v: number, gx: number, gy: number, seed: number): number {
  const hash = (i: number, j: number) => {
    let h = (((i % gx) + gx) % gx) * 374761393 + (((j % gy) + gy) % gy) * 668265263 + seed * 2147483647;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const x = u * gx, y = v * gy;
  const i = Math.floor(x), j = Math.floor(y);
  const fx = x - i, fy = y - j;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/**
 * Redwood bark, drawn once: long fibrous ridges between deep furrows that
 * wander as they climb, cinnamon on the ridges and near-black in the cracks.
 * A height field gives both the colour and the normal map, and every term is
 * periodic, so the tile repeats without a seam (REDWOOD_BARK sets its size).
 */
export function redwoodBark() {
  const W = 256, H = 512, RIDGES = 8;
  const height = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      // Furrows meander: whole-number frequencies in both directions keep the tile seamless.
      const wander = 0.22 * Math.sin(2 * Math.PI * (2 * v + u)) + 0.14 * Math.sin(2 * Math.PI * (3 * v - 2 * u) + 1.3)
        + 0.5 * (tiledNoise(u, v, 8, 3, 1) - 0.5);
      const t = (((u * RIDGES + wander) % 1) + 1) % 1;
      const ridge = Math.pow(Math.sin(Math.PI * t), 0.55);
      // Fibres: noise stretched up the trunk, fine across it.
      const fibre = tiledNoise(u, v, 96, 10, 2) * 0.6 + tiledNoise(u, v, 48, 5, 3) * 0.4;
      height[y * W + x] = ridge * (0.72 + 0.28 * fibre) - 0.12 * tiledNoise(u, v, 16, 4, 4);
    }
  }
  const color = document.createElement("canvas");
  const normal = document.createElement("canvas");
  color.width = normal.width = W;
  color.height = normal.height = H;
  const cctx = color.getContext("2d")!, nctx = normal.getContext("2d")!;
  const cimg = cctx.createImageData(W, H), nimg = nctx.createImageData(W, H);
  const at = (x: number, y: number) => height[((y + H) % H) * W + ((x + W) % W)]!;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const h = Math.max(0, at(x, y));
      const k = (y * W + x) * 4;
      const tone = Math.pow(h, 1.3);
      // Furrow (38, 17, 11) to cinnamon ridge (156, 74, 44), greying a little on the most weathered tops.
      const grey = Math.max(0, h - 0.82) * 1.6;
      cimg.data[k] = 38 + (156 - 38) * tone + (150 - 156) * grey;
      cimg.data[k + 1] = 17 + (74 - 17) * tone + (118 - 74) * grey;
      cimg.data[k + 2] = 11 + (44 - 11) * tone + (100 - 44) * grey;
      cimg.data[k + 3] = 255;
      // Tangent-space normal, +v up the image (textures load flipped).
      const dx = (at(x + 1, y) - at(x - 1, y)) * 3.2, dy = (at(x, y + 1) - at(x, y - 1)) * 3.2;
      const len = Math.hypot(dx, dy, 1);
      nimg.data[k] = ((-dx / len) * 0.5 + 0.5) * 255;
      nimg.data[k + 1] = ((dy / len) * 0.5 + 0.5) * 255;
      nimg.data[k + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      nimg.data[k + 3] = 255;
    }
  }
  cctx.putImageData(cimg, 0, 0);
  nctx.putImageData(nimg, 0, 0);
  const wrap = (c: HTMLCanvasElement, srgb: boolean) => {
    const tex = new CanvasTexture(c);
    tex.wrapS = tex.wrapT = RepeatWrapping;
    tex.anisotropy = textureAnisotropy(8);
    if (srgb) tex.colorSpace = SRGBColorSpace;
    return tex;
  };
  return new MeshStandardMaterial({ map: wrap(color, true), normalMap: wrap(normal, false), roughness: 0.95, metalness: 0 });
}

/**
 * One flat redwood spray, drawn once: a stem from the base (left) to the tip,
 * short flat needles either side, longest mid-spray. Near-white so each
 * instance's colour tints it; the transparent ground is cut away by alphaTest.
 */
function sprayTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#c9d3ad";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(4, 64);
  ctx.lineTo(250, 64);
  ctx.stroke();
  ctx.lineWidth = 5;
  for (let x = 10; x < 248; x += 6) {
    const t = (x - 10) / 238;
    const len = 54 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95)) + 6;
    for (const side of [-1, 1]) {
      const l = 78 + ((x * 7 + side * 13) % 17);
      ctx.strokeStyle = `hsl(95 30% ${l}%)`;
      ctx.beginPath();
      ctx.moveTo(x, 64);
      ctx.lineTo(x + len * 0.3, 64 + side * len);
      ctx.stroke();
    }
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = textureAnisotropy(4);
  return tex;
}

const REDWOOD_BODY =
  "The home tree is one person's whole family. Their ancestors are the roots, under the glass: " +
  "parents one tier down, grandparents two, doubling as they go. Their descendants are the crown. " +
  "Every limb is a parent and a child, and every limb is as thick as the family it carries. " +
  "Click the tree for their record, or press B to browse every line and jump to its tree.";

const ANCESTORS_BODY =
  "This is the home tree turned over: one person's ancestors rise as the crown, parents one tier " +
  "up, grandparents two, doubling as they go. Every limb is a child and a parent. Switch back to " +
  "the whole family from the hub card. Click the tree for their record, or press B to browse every line.";

function pointer(on: boolean) {
  document.body.style.cursor = on ? "pointer" : "";
}

function RedwoodPlaque({ forest }: { forest: Forest }) {
  const c = forest.corpusTree;
  const byline = `${c.totalChunks.toLocaleString("en-US")} people · ${forest.trees.length} lines · ${Math.round(c.height)} m`;
  const x = Math.cos(HUB_PLAQUE_DIR) * HUB_PLAQUE_DIST;
  const z = Math.sin(HUB_PLAQUE_DIR) * HUB_PLAQUE_DIST;
  const body = c.ancestors ? ANCESTORS_BODY : REDWOOD_BODY;
  // Tapping the plaque shows it at reading size.
  return (
    <group position={[x, 0, z]} rotation={[0, Math.atan2(x, z), 0]}
      onClick={(e) => { e.stopPropagation(); useGame.getState().openPlaque({ title: c.focalName, byline, body }); }}
      onPointerOver={() => pointer(true)} onPointerOut={() => pointer(false)}>
      <Lectern title={c.focalName} byline={byline} body={body} />
    </group>
  );
}

/** The hub's redwood: one bark mesh and one instanced draw of foliage sprays. */
/**
 * The home tree at the hub: its bark and foliage, and its plaque and uplights.
 *
 * :param wood: Draw the tree itself; schematic mode (Schematic.tsx) draws it
 *     as a diagram and keeps only the plaque and lights.
 */
export function CorpusRedwood({ forest, season, wood = true }: { forest: Forest; season: SeasonName; wood?: boolean }) {
  const c = forest.corpusTree;
  const bark = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(c.bark.pos, 3));
    g.setAttribute("normal", new BufferAttribute(c.bark.normal, 3));
    g.setAttribute("uv", new BufferAttribute(c.bark.uv, 2));
    g.setIndex(new BufferAttribute(c.bark.index, 1));
    g.computeBoundingSphere();
    return g;
  }, [c]);
  const barkMat = useMemo(redwoodBark, []);
  // Floodlit from lamps round the root flare at night (Uplights.tsx), fading up the trunk.
  useUplitMaterials(useMemo(() => [barkMat], [barkMat]), "#ffe2c0", 1.0, 8);
  // A unit card in the ground plane: x along the spray, z across it.
  // Each spray carries its person's window for the year slider (timelineGate.ts).
  const spray = useMemo(() => {
    const g = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const windows = new Float32Array(Math.max(1, c.foliage.count) * 2).fill(1e7);
    for (let k = 0; k < windows.length; k += 2) windows[k] = -1e7;
    if (forest.timeline) windows.set(forest.timeline.spray);
    g.setAttribute("yearWindow", new InstancedBufferAttribute(windows, 2));
    const estimated = new Float32Array(Math.max(1, c.foliage.count));
    if (forest.timeline) estimated.set(forest.timeline.sprayEstimated);
    g.setAttribute("yearEstimated", new InstancedBufferAttribute(estimated, 1));
    return g;
  }, [c, forest.timeline]);
  const sprayMap = useMemo(sprayTexture, []);
  const sprayMat = useMemo(() => {
    const m = new MeshStandardMaterial({ map: sprayMap, alphaTest: 0.5, side: DoubleSide, roughness: 0.85 });
    gateByYear(m, "redwood-spray-gate-v2", true);
    return m;
  }, [sprayMap]);
  const sprayDepth = useMemo(() => {
    const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, map: sprayMap, alphaTest: 0.5, side: DoubleSide });
    gateByYear(m, "redwood-spray-depth-gate-v2", true);
    return m;
  }, [sprayMap]);
  useEffect(() => () => bark.dispose(), [bark]);
  useEffect(() => () => {
    barkMat.map?.dispose();
    barkMat.normalMap?.dispose();
    barkMat.dispose();
    sprayMap.dispose();
    sprayMat.dispose();
    sprayDepth.dispose();
  }, [barkMat, sprayMap, sprayMat, sprayDepth]);
  useEffect(() => () => spray.dispose(), [spray]);

  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const { pos, scale, quat, shade, count } = c.foliage;
    const o = new Object3D();
    const base = new Color(FOLIAGE[season]);
    const color = new Color();
    for (let i = 0; i < count; i++) {
      o.position.set(pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!);
      o.scale.set(scale[i * 3]!, scale[i * 3 + 1]!, scale[i * 3 + 2]!);
      o.quaternion.set(quat[i * 4]!, quat[i * 4 + 1]!, quat[i * 4 + 2]!, quat[i * 4 + 3]!);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, color.copy(base).offsetHSL(0, 0, (shade[i]! - 3.5) * 0.012));
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [c, season]);

  return (
    <group>
      {wood ? (<>
      {/* Touch devices skip the redwood's shadows, as they do the book trees' leaves. */}
      <mesh geometry={bark} material={barkMat} castShadow={!COARSE_POINTER} receiveShadow />
      {/* Tapping the trunk opens the home person's record, or lists every line when their
          line is not planted. An invisible cone takes the click:
          hit-testing the bark itself, one limb per book, on every pointer move costs too much. */}
      <mesh position={[0, c.height * 0.3, 0]}
        onClick={(e) => {
          e.stopPropagation();
          const own = forest.homeLine ? forest.trees[forest.homeLine.tree] : undefined;
          if (own) openPerson(own.line.slug, c.focal);
          else useGame.getState().openCatalog(null);
        }}
        onPointerOver={() => pointer(true)} onPointerOut={() => pointer(false)}>
        <cylinderGeometry args={[c.baseRadius * 0.35, c.baseRadius, c.height * 0.6, 12]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <instancedMesh ref={ref} args={[spray, sprayMat, Math.max(1, c.foliage.count)]} customDepthMaterial={sprayDepth}
        castShadow={!COARSE_POINTER} receiveShadow={!COARSE_POINTER} />
      </>) : null}
      <RedwoodPlaque forest={forest} />
      <UplightFixtures radius={c.baseRadius + 0.5} count={6} pool={3.5} />
    </group>
  );
}
