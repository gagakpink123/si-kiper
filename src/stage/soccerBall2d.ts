export interface BallVec3 {
  x: number;
  y: number;
  z: number;
}

export interface PentagonFace {
  center: BallVec3;
  verts: BallVec3[];
}

export interface SeamEdge {
  a: BallVec3;
  b: BallVec3;
}

export interface SoccerBall2DOptions {
  yaw: number;
  pitch: number;
  roll: number;
  outlineWidth?: number;
  seamWidth?: number;
  withCelShade?: boolean;
  withHighlight?: boolean;
}

export function normBallVec(x: number, y: number, z: number): BallVec3 {
  const len = Math.hypot(x, y, z) || 1;
  return { x: x / len, y: y / len, z: z / len };
}

function dot(a: BallVec3, b: BallVec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function cross(a: BallVec3, b: BallVec3): BallVec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

/**
 * Geometri bola sepak standar (truncated icosahedron):
 * 12 panel segilima hitam + 30 jahitan tepi penghubung (yang membentuk 20 segienam putih).
 */
export function buildSoccerBallGeometry(): { faces: PentagonFace[]; seams: SeamEdge[] } {
  const phi = (1 + Math.sqrt(5)) / 2;
  const centers: BallVec3[] = [];
  for (const s1 of [-1, 1]) {
    for (const s2 of [-1, 1]) {
      centers.push(normBallVec(0, s1, s2 * phi));
      centers.push(normBallVec(s1, s2 * phi, 0));
      centers.push(normBallVec(s2 * phi, 0, s1));
    }
  }

  const faces: PentagonFace[] = [];
  const seams: SeamEdge[] = [];

  for (let i = 0; i < centers.length; i++) {
    const c = centers[i];
    const neighbors: number[] = [];
    for (let j = 0; j < centers.length; j++) {
      if (i !== j && dot(c, centers[j]) > 0.4) {
        neighbors.push(j);
      }
    }

    // Basis ortonormal lokal di pusat segilima untuk mengurutkan 5 tetangga secara siklik
    const refAxis: BallVec3 = Math.abs(c.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
    const crossRef = cross(refAxis, c);
    const tangentU = normBallVec(crossRef.x, crossRef.y, crossRef.z);
    const tangentV = cross(c, tangentU);

    neighbors.sort((ia, ib) => {
      const pa = centers[ia];
      const pb = centers[ib];
      const angA = Math.atan2(dot(pa, tangentV), dot(pa, tangentU));
      const angB = Math.atan2(dot(pb, tangentV), dot(pb, tangentU));
      return angA - angB;
    });

    const verts = neighbors.map((j) => {
      const nb = centers[j];
      return normBallVec(2 * c.x + nb.x, 2 * c.y + nb.y, 2 * c.z + nb.z);
    });

    faces.push({ center: c, verts });

    for (const j of neighbors) {
      if (i < j) {
        const nb = centers[j];
        const vA = normBallVec(2 * c.x + nb.x, 2 * c.y + nb.y, 2 * c.z + nb.z);
        const vB = normBallVec(2 * nb.x + c.x, 2 * nb.y + c.y, 2 * nb.z + c.z);
        seams.push({ a: vA, b: vB });
      }
    }
  }

  return { faces, seams };
}

export const SOCCER_BALL_GEOMETRY = buildSoccerBallGeometry();

export function rotateBallVec(v: BallVec3, yaw: number, pitch: number, roll: number): BallVec3 {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const x1 = v.x * cy + v.z * sy;
  const y1 = v.y;
  const z1 = -v.x * sy + v.z * cy;

  const cx = Math.cos(pitch);
  const sx = Math.sin(pitch);
  const x2 = x1;
  const y2 = y1 * cx - z1 * sx;
  const z2 = y1 * sx + z1 * cx;

  const cz = Math.cos(roll);
  const sz = Math.sin(roll);
  return {
    x: x2 * cz - y2 * sz,
    y: x2 * sz + y2 * cz,
    z: z2,
  };
}

/**
 * Menggambar bola sepak flat graphic design identik dengan bola permainan asli
 * (truncated icosahedron 12 segilima hitam #182030 + 20 segienam putih #FFFFFF + garis tepi #0F172A).
 * Selalu cerah tanpa terpengaruh filter pencahayaan siang/sore/malam.
 */
export function drawFlatSoccerBall2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  options: SoccerBall2DOptions
): void {
  if (radius <= 0.5) return;

  const {
    yaw,
    pitch,
    roll,
    outlineWidth = Math.max(1.5, radius * 0.095),
    seamWidth = Math.max(0.75, radius * 0.045),
    withCelShade = true,
    withHighlight = true,
  } = options;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.clip();

  if (withCelShade) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.02, 0, Math.PI * 2);
    ctx.arc(cx - radius * 0.26, cy - radius * 0.26, radius * 0.98, 0, Math.PI * 2, true);
    ctx.fillStyle = '#E2E8F0';
    ctx.fill();
  }

  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = seamWidth;
  ctx.lineCap = 'round';
  for (const seam of SOCCER_BALL_GEOMETRY.seams) {
    const ra = rotateBallVec(seam.a, yaw, pitch, roll);
    const rb = rotateBallVec(seam.b, yaw, pitch, roll);
    if (ra.z < -0.05 && rb.z < -0.05) continue;
    const mid = normBallVec((ra.x + rb.x) * 0.5, (ra.y + rb.y) * 0.5, (ra.z + rb.z) * 0.5);
    ctx.beginPath();
    ctx.moveTo(cx + ra.x * radius, cy - ra.y * radius);
    ctx.lineTo(cx + mid.x * radius, cy - mid.y * radius);
    ctx.lineTo(cx + rb.x * radius, cy - rb.y * radius);
    ctx.stroke();
  }

  for (const face of SOCCER_BALL_GEOMETRY.faces) {
    const rc = rotateBallVec(face.center, yaw, pitch, roll);
    if (rc.z < -0.22) continue;

    const pts = face.verts.map((v) => rotateBallVec(v, yaw, pitch, roll));
    ctx.beginPath();
    for (let k = 0; k < pts.length; k++) {
      const curr = pts[k];
      const next = pts[(k + 1) % pts.length];
      const mid = normBallVec(
        (curr.x + next.x) * 0.5,
        (curr.y + next.y) * 0.5,
        (curr.z + next.z) * 0.5
      );
      if (k === 0) {
        ctx.moveTo(cx + curr.x * radius, cy - curr.y * radius);
      }
      ctx.lineTo(cx + mid.x * radius, cy - mid.y * radius);
      ctx.lineTo(cx + next.x * radius, cy - next.y * radius);
    }
    ctx.closePath();
    ctx.fillStyle = '#182030';
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = seamWidth;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  if (withHighlight) {
    ctx.beginPath();
    ctx.ellipse(
      cx - radius * 0.36,
      cy - radius * 0.38,
      radius * 0.17,
      radius * 0.09,
      -0.65,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fill();
  }

  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = outlineWidth;
  ctx.stroke();
}
