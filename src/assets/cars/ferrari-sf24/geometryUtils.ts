import * as THREE from 'three';

/**
 * High-precision parametric geometry builders for Formula 1 bodywork,
 * multi-element airfoils, sculpted lofted surfaces, and streamlined struts.
 *
 * Coordinate convention: +Y up, +Z forward, +X driver's left (right-handed, meters).
 */

export interface LoftSectionOptions {
  /** Whether each section forms a closed loop around the cross-section. */
  closed?: boolean;
  /** Add end cap on the first section. */
  capStart?: boolean;
  /** Add end cap on the last section. */
  capEnd?: boolean;
  /** Compute world-scale UVs instead of normalized 0..1 parametric UVs. */
  metricUV?: boolean;
  /** Flip triangle winding if needed. */
  flipWinding?: boolean;
  /** Optional smooth resampling along Z/index using Catmull-Rom interpolation. */
  subdivideAlong?: number;
  /** Custom UV scaling (uScale, vScale). */
  uvScale?: [number, number];
  /** Override normals to outward radial directions from section centroids for glossy bodywork. */
  smoothClosedSeam?: boolean;
}

/**
 * Build a smooth lofted BufferGeometry from an ordered array of cross-section rings.
 * Every section must have the same number of Vector3 points.
 */
export function buildLoftGeometry(
  rawSections: THREE.Vector3[][],
  options: LoftSectionOptions = {},
): THREE.BufferGeometry {
  const {
    closed = true,
    capStart = false,
    capEnd = false,
    metricUV = false,
    flipWinding = false,
    subdivideAlong = 0,
    uvScale = [1, 1],
    smoothClosedSeam = closed,
  } = options;

  if (rawSections.length < 2) {
    throw new Error('buildLoftGeometry requires at least 2 cross-sections');
  }
  const cols = rawSections[0].length;
  for (let i = 1; i < rawSections.length; i++) {
    if (rawSections[i].length !== cols) {
      throw new Error(
        `Loft section ${i} has ${rawSections[i].length} points, expected ${cols}`,
      );
    }
  }

  // Optional Catmull-Rom smoothing along the loft direction
  let sections = rawSections;
  if (subdivideAlong > 0 && rawSections.length >= 3) {
    const numRows = subdivideAlong;
    const Curves: THREE.CatmullRomCurve3[] = [];
    for (let j = 0; j < cols; j++) {
      const pts = rawSections.map((sec) => sec[j]);
      Curves.push(new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5));
    }
    sections = [];
    for (let r = 0; r <= numRows; r++) {
      const t = r / numRows;
      const row: THREE.Vector3[] = [];
      for (let j = 0; j < cols; j++) {
        row.push(Curves[j].getPoint(t));
      }
      sections.push(row);
    }
  }

  const rows = sections.length;
  const ringVerts = closed ? cols + 1 : cols;

  // Arc lengths for clean UV mapping
  const rowArc: number[] = [0];
  let totalRowLen = 0;
  for (let r = 1; r < rows; r++) {
    const cPrev = sectionCentroid(sections[r - 1]);
    const cCurr = sectionCentroid(sections[r]);
    totalRowLen += cPrev.distanceTo(cCurr);
    rowArc.push(totalRowLen);
  }
  if (totalRowLen < 1e-6) totalRowLen = 1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rows; r++) {
    const sec = sections[r];
    let ringLen = 0;
    const colArc: number[] = [0];
    for (let j = 1; j < ringVerts; j++) {
      const p0 = sec[(j - 1) % cols];
      const p1 = sec[j % cols];
      ringLen += p0.distanceTo(p1);
      colArc.push(ringLen);
    }
    if (ringLen < 1e-6) ringLen = 1;

    const vCoord = metricUV ? rowArc[r] * uvScale[1] : (rowArc[r] / totalRowLen) * uvScale[1];

    for (let j = 0; j < ringVerts; j++) {
      const p = sec[j % cols];
      positions.push(p.x, p.y, p.z);
      const uCoord = metricUV ? colArc[j] * uvScale[0] : (colArc[j] / ringLen) * uvScale[0];
      uvs.push(uCoord, vCoord);
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let j = 0; j < (closed ? cols : cols - 1); j++) {
      const a = r * ringVerts + j;
      const b = r * ringVerts + j + 1;
      const c = (r + 1) * ringVerts + j + 1;
      const d = (r + 1) * ringVerts + j;
      if (flipWinding) {
        indices.push(a, c, b);
        indices.push(a, d, c);
      } else {
        indices.push(a, b, c);
        indices.push(a, c, d);
      }
    }
  }

  // Optional caps using centroid fan
  if (closed && capStart) {
    const c = sectionCentroid(sections[0]);
    const centerIdx = positions.length / 3;
    positions.push(c.x, c.y, c.z);
    uvs.push(0.5, 0.5);
    for (let j = 0; j < cols; j++) {
      const a = j;
      const b = (j + 1) % cols;
      if (flipWinding) {
        indices.push(centerIdx, a, b);
      } else {
        indices.push(centerIdx, b, a);
      }
    }
  }

  if (closed && capEnd) {
    const lastRow = rows - 1;
    const base = lastRow * ringVerts;
    const c = sectionCentroid(sections[lastRow]);
    const centerIdx = positions.length / 3;
    positions.push(c.x, c.y, c.z);
    uvs.push(0.5, 0.5);
    for (let j = 0; j < cols; j++) {
      const a = base + j;
      const b = base + ((j + 1) % cols);
      if (flipWinding) {
        indices.push(centerIdx, b, a);
      } else {
        indices.push(centerIdx, a, b);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Ensure closed seam vertices share averaged smooth normals
  if (closed && smoothClosedSeam) {
    const normAttr = geo.getAttribute('normal') as THREE.BufferAttribute;
    const n0 = new THREE.Vector3();
    const n1 = new THREE.Vector3();
    for (let r = 0; r < rows; r++) {
      const iStart = r * ringVerts;
      const iEnd = r * ringVerts + cols;
      n0.fromBufferAttribute(normAttr, iStart);
      n1.fromBufferAttribute(normAttr, iEnd);
      n0.add(n1).normalize();
      if (n0.lengthSq() > 1e-6) {
        normAttr.setXYZ(iStart, n0.x, n0.y, n0.z);
        normAttr.setXYZ(iEnd, n0.x, n0.y, n0.z);
      }
    }
    normAttr.needsUpdate = true;
  }

  return geo;
}

/**
 * Checks whether a closed loft's normals point outward from section centroids.
 * Reverses triangle winding if the average dot product is negative.
 */
export function ensureOutwardNormals(geo: THREE.BufferGeometry, center?: THREE.Vector3): void {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const norm = geo.getAttribute('normal') as THREE.BufferAttribute;
  const idx = geo.getIndex();
  if (!pos || !norm) return;

  const ref = center ?? new THREE.Vector3();
  if (!center) {
    geo.computeBoundingBox();
    geo.boundingBox?.getCenter(ref);
  }

  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  let sum = 0;
  const step = Math.max(1, Math.floor(pos.count / 256));
  for (let i = 0; i < pos.count; i += step) {
    p.fromBufferAttribute(pos, i).sub(ref);
    n.fromBufferAttribute(norm, i);
    sum += p.dot(n);
  }

  if (sum < 0 && idx) {
    const arr = idx.array as Uint16Array | Uint32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = tmp;
    }
    idx.needsUpdate = true;
    geo.computeVertexNormals();
  }
}

export function sectionCentroid(pts: THREE.Vector3[]): THREE.Vector3 {
  const c = new THREE.Vector3();
  for (const p of pts) c.add(p);
  c.divideScalar(pts.length);
  return c;
}

/**
 * Generate a closed superellipse cross-section loop centered at (cx, cy, cz).
 * Points ordered CCW when looking from +Z toward -Z so lofting forward->rear yields outward normals.
 * Supports asymmetric top/bottom exponents and flat floor bottoming.
 */
export function makeSuperellipseSection(params: {
  cx?: number;
  cy: number;
  z: number;
  halfWidth: number;
  heightTop: number;
  heightBottom: number;
  nTop?: number;
  nBottom?: number;
  segments?: number;
  /** Optional width factor at the bottom edge (tapered underbelly / boat hull). */
  bottomWidthFactor?: number;
  /** Flatten bottom curve above this factor (0 = flat bottom). */
  crownTop?: number;
}): THREE.Vector3[] {
  const {
    cx = 0,
    cy,
    z,
    halfWidth,
    heightTop,
    heightBottom,
    nTop = 2.4,
    nBottom = 2.8,
    segments = 32,
    bottomWidthFactor = 1.0,
    crownTop = 0,
  } = params;

  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const ct = Math.cos(theta);
    const st = Math.sin(theta);
    const isTop = st >= 0;
    const n = isTop ? nTop : nBottom;
    const pow = 2 / n;

    const sx = Math.sign(ct) * Math.pow(Math.abs(ct), pow);
    const sy = Math.sign(st) * Math.pow(Math.abs(st), pow);

    let wScale = 1.0;
    if (!isTop) {
      wScale = THREE.MathUtils.lerp(1.0, bottomWidthFactor, Math.abs(sy));
    }

    const x = cx + sx * halfWidth * wScale;
    let y = cy + (isTop ? sy * heightTop : sy * heightBottom);
    if (isTop && crownTop !== 0) {
      y += crownTop * Math.pow(st, 2);
    }
    pts.push(new THREE.Vector3(x, y, z));
  }
  return pts;
}

/**
 * Generate a 2D airfoil profile (inverted for downforce when aoaDeg > 0!).
 * Returns points ordered from trailing edge -> upper surface -> leading edge -> lower surface.
 */
export function makeAirfoilPoints2D(params: {
  chord: number;
  thicknessRatio?: number;
  /** Negative camber = inverted wing producing downforce (standard F1 wing!). */
  camber?: number;
  camberPos?: number;
  samples?: number;
}): THREE.Vector2[] {
  const {
    chord,
    thicknessRatio = 0.14,
    camber = -0.09,
    camberPos = 0.36,
    samples = 18,
  } = params;

  const upper: THREE.Vector2[] = [];
  const lower: THREE.Vector2[] = [];

  for (let i = 0; i <= samples; i++) {
    // Cosine spacing concentrates detail at leading/trailing edges
    const beta = (i / samples) * Math.PI;
    const u = 0.5 * (1 - Math.cos(beta)); // 0 = LE, 1 = TE
    const yt =
      5 *
      thicknessRatio *
      chord *
      (0.2969 * Math.sqrt(Math.max(u, 0)) -
        0.126 * u -
        0.3516 * u * u +
        0.2843 * u * u * u -
        0.1036 * u * u * u * u);

    let yc = 0;
    let dyc = 0;
    if (Math.abs(camber) > 1e-6) {
      if (u < camberPos) {
        yc = (camber / (camberPos * camberPos)) * (2 * camberPos * u - u * u) * chord;
        dyc = ((2 * camber) / (camberPos * camberPos)) * (camberPos - u);
      } else {
        const omt = 1 - camberPos;
        yc =
          (camber / (omt * omt)) *
          (1 - 2 * camberPos + 2 * camberPos * u - u * u) *
          chord;
        dyc = ((2 * camber) / (omt * omt)) * (camberPos - u);
      }
    }

    const theta = Math.atan(dyc);
    const localZ = (0.5 - u) * chord; // +Z = leading edge, -Z = trailing edge
    upper.push(new THREE.Vector2(localZ + yt * Math.sin(theta), yc + yt * Math.cos(theta)));
    lower.push(new THREE.Vector2(localZ - yt * Math.sin(theta), yc - yt * Math.cos(theta)));
  }

  // Combine into closed CCW loop starting at TE upper -> LE -> TE lower
  const loop: THREE.Vector2[] = [];
  for (let i = samples; i >= 0; i--) {
    loop.push(upper[i]);
  }
  for (let i = 1; i < samples; i++) {
    loop.push(lower[i]);
  }
  return loop;
}

/**
 * Loft a multi-station 3D wing element from parametric airfoil descriptors along span X.
 */
export interface WingSpanStation {
  x: number;
  zLead: number;
  yLead: number;
  chord: number;
  aoaDeg: number; // positive tilts TE UP (downforce orientation)
  thicknessRatio?: number;
  camber?: number;
  dihedralOffsetY?: number;
}

export function buildWingElementGeometry(
  stations: WingSpanStation[],
  profileSamples = 14,
): THREE.BufferGeometry {
  const sections: THREE.Vector3[][] = stations.map((st) => {
    const pts2d = makeAirfoilPoints2D({
      chord: st.chord,
      thicknessRatio: st.thicknessRatio ?? 0.13,
      camber: st.camber ?? -0.09,
      samples: profileSamples,
    });
    const rad = THREE.MathUtils.degToRad(st.aoaDeg);
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    // Anchor rotation near leading edge (x = +0.5 * chord in local coords)
    return pts2d.map((p) => {
      const dz = p.x - 0.5 * st.chord; // 0 at LE, negative toward TE
      const dy = p.y;
      const rz = dz * c + dy * s;
      const ry = -dz * s + dy * c;
      return new THREE.Vector3(st.x, st.yLead + ry + (st.dihedralOffsetY ?? 0), st.zLead + rz);
    });
  });

  const geo = buildLoftGeometry(sections, {
    closed: true,
    capStart: true,
    capEnd: true,
    metricUV: true,
    uvScale: [1.5, 1.5],
  });
  ensureOutwardNormals(geo);
  return geo;
}

/**
 * Build a streamlined airfoil-section strut (for F1 wishbones, pushrods, pullrods, halo mounts).
 * Connects point A to point B cleanly with zero gaps.
 */
export function buildAeroStrutGeometry(
  a: THREE.Vector3,
  b: THREE.Vector3,
  chord: number,
  thickness: number,
  upHint: THREE.Vector3 = new THREE.Vector3(0, 1, 0),
  segments = 16,
  /** Optional curvature bulge along the middle of the strut */
  bowOffset?: THREE.Vector3,
  rows = 6,
): THREE.BufferGeometry {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  if (len < 1e-5) {
    return new THREE.BoxGeometry(0.01, 0.01, 0.01);
  }
  dir.normalize();

  // Streamline chord aligned roughly with Z (airflow direction) projected perpendicular to strut axis
  const airflow = new THREE.Vector3(0, 0, 1);
  let chordDir = airflow.clone().sub(dir.clone().multiplyScalar(airflow.dot(dir)));
  if (chordDir.lengthSq() < 1e-4) {
    chordDir = upHint.clone().sub(dir.clone().multiplyScalar(upHint.dot(dir)));
  }
  chordDir.normalize();
  const thickDir = new THREE.Vector3().crossVectors(dir, chordDir).normalize();

  // Symmetric streamlined teardrop/oval section
  const profile: [number, number][] = [];
  for (let i = 0; i < segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const u = Math.cos(theta); // +1 leading edge, -1 trailing edge
    const v = Math.sin(theta);
    // Slight teardrop sharpening at trailing edge
    const tear = u < 0 ? 1 + 0.35 * u : 1;
    profile.push([u * chord * 0.5, v * thickness * 0.5 * tear]);
  }

  const sections: THREE.Vector3[][] = [];
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const center = new THREE.Vector3().lerpVectors(a, b, t);
    if (bowOffset) {
      center.addScaledVector(bowOffset, Math.sin(t * Math.PI));
    }
    const endTaper = 1.0 - 0.12 * Math.pow(Math.abs(t - 0.5) * 2, 4);
    const ring = profile.map(([pu, pv]) =>
      center
        .clone()
        .addScaledVector(chordDir, pu * endTaper)
        .addScaledVector(thickDir, pv * endTaper),
    );
    sections.push(ring);
  }

  const geo = buildLoftGeometry(sections, {
    closed: true,
    capStart: true,
    capEnd: true,
    metricUV: true,
  });
  ensureOutwardNormals(geo);
  return geo;
}

/**
 * Create a smooth symmetric mirrored geometry copy across X=0 with corrected winding.
 */
export function mirrorGeometryX(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const dst = src.clone();
  const pos = dst.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    pos.setX(i, -pos.getX(i));
  }
  pos.needsUpdate = true;

  const idx = dst.getIndex();
  if (idx) {
    const arr = idx.array as Uint16Array | Uint32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = tmp;
    }
    idx.needsUpdate = true;
  } else {
    // Non-indexed triangle soup: swap vertex 1 and 2 of each tri
    const arr = pos.array as Float32Array;
    for (let i = 0; i < arr.length; i += 9) {
      for (let k = 0; k < 3; k++) {
        const tmp = arr[i + 3 + k];
        arr[i + 3 + k] = arr[i + 6 + k];
        arr[i + 6 + k] = tmp;
      }
    }
    pos.needsUpdate = true;
  }
  dst.computeVertexNormals();
  return dst;
}

/**
 * Build a swept closed tube with variable elliptical/rounded radius along a 3D spline.
 * Used for the curved Halo titanium protection ring and mirror fairings.
 */
export function buildSweptTubeGeometry(
  curve: THREE.Curve<THREE.Vector3>,
  radiusFn: (t: number) => { rx: number; ry: number; rotX?: number; flattenBottom?: number },
  tubularSegments = 36,
  radialSegments = 16,
  upRef: THREE.Vector3 = new THREE.Vector3(0, 1, 0),
): THREE.BufferGeometry {
  const frames = computeStableFrames(curve, tubularSegments, upRef);
  const sections: THREE.Vector3[][] = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = frames.points[i];
    const normal = frames.normals[i];
    const binormal = frames.binormals[i];
    const { rx, ry, flattenBottom = 0 } = radiusFn(t);

    const ring: THREE.Vector3[] = [];
    for (let j = 0; j < radialSegments; j++) {
      const a = (j / radialSegments) * Math.PI * 2;
      const ca = Math.cos(a);
      let sa = Math.sin(a);
      if (flattenBottom > 0 && sa < 0) {
        sa *= 1 - flattenBottom;
      }
      const v = p
        .clone()
        .addScaledVector(binormal, ca * rx)
        .addScaledVector(normal, sa * ry);
      ring.push(v);
    }
    sections.push(ring);
  }

  const geo = buildLoftGeometry(sections, {
    closed: true,
    capStart: true,
    capEnd: true,
    metricUV: true,
  });
  ensureOutwardNormals(geo);
  return geo;
}

function computeStableFrames(
  curve: THREE.Curve<THREE.Vector3>,
  segments: number,
  upRef: THREE.Vector3,
) {
  const points: THREE.Vector3[] = [];
  const tangents: THREE.Vector3[] = [];
  const normals: THREE.Vector3[] = [];
  const binormals: THREE.Vector3[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    points.push(curve.getPointAt(t));
    tangents.push(curve.getTangentAt(t).normalize());
  }

  // Initial frame aligned with upRef
  const t0 = tangents[0];
  let b0 = new THREE.Vector3().crossVectors(t0, upRef);
  if (b0.lengthSq() < 1e-4) {
    b0 = new THREE.Vector3(1, 0, 0);
  }
  b0.normalize();
  const n0 = new THREE.Vector3().crossVectors(b0, t0).normalize();
  binormals.push(b0);
  normals.push(n0);

  // Parallel transport to avoid flipping
  for (let i = 1; i <= segments; i++) {
    const prevT = tangents[i - 1];
    const currT = tangents[i];
    const nPrev = normals[i - 1].clone();
    const axis = new THREE.Vector3().crossVectors(prevT, currT);
    if (axis.lengthSq() > 1e-8) {
      axis.normalize();
      const angle = Math.acos(THREE.MathUtils.clamp(prevT.dot(currT), -1, 1));
      nPrev.applyAxisAngle(axis, angle);
    }
    nPrev.normalize();
    const bCurr = new THREE.Vector3().crossVectors(currT, nPrev).normalize();
    normals.push(nPrev);
    binormals.push(bCurr);
  }

  return { points, tangents, normals, binormals };
}

/**
 * Re-project planar box/side/top UVs onto a geometry so canvas decals/stripes map cleanly
 * along the car's world coordinates without stretching.
 */
export function applyPlanarUVs(
  geo: THREE.BufferGeometry,
  axis: 'side' | 'top' | 'front',
  bounds: { minU: number; maxU: number; minV: number; maxV: number },
): void {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const uvs = new Float32Array(pos.count * 2);
  const du = Math.max(1e-5, bounds.maxU - bounds.minU);
  const dv = Math.max(1e-5, bounds.maxV - bounds.minV);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    let u = 0;
    let v = 0;
    if (axis === 'side') {
      u = (z - bounds.minU) / du;
      v = (y - bounds.minV) / dv;
    } else if (axis === 'top') {
      u = (x - bounds.minU) / du;
      v = (z - bounds.minV) / dv;
    } else {
      u = (x - bounds.minU) / du;
      v = (y - bounds.minV) / dv;
    }
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

/**
 * Smoothly interpolate a value across sorted [z, val] control points using monotone cubic or linear-cosine.
 */
export function sampleProfile(
  keys: [number, number][],
  z: number,
): number {
  if (z <= keys[0][0]) return keys[0][1];
  const last = keys[keys.length - 1];
  if (z >= last[0]) return last[1];

  for (let i = 0; i < keys.length - 1; i++) {
    const [z0, v0] = keys[i];
    const [z1, v1] = keys[i + 1];
    if (z >= z0 && z <= z1) {
      const t = (z - z0) / Math.max(1e-6, z1 - z0);
      const s = t * t * (3 - 2 * t); // Hermite smoothstep
      return v0 + (v1 - v0) * s;
    }
  }
  return last[1];
}
