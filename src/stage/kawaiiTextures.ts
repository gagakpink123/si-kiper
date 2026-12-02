import * as THREE from 'three';

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * Membangun pola bola sepak asli (truncated icosahedron: 12 segilima hitam + 20 segienam putih)
 * dipetakan mulus 3D-ke-equirectangular dengan gaya flat graphic design yang tajam dan tanpa distorsi kutub.
 */
export function createKawaiiBallTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const w = 768;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(w, h);
  const data = imgData.data;

  const phi = (1 + Math.sqrt(5)) / 2;
  const norm = (x: number, y: number, z: number): Vec3 => {
    const len = Math.hypot(x, y, z) || 1;
    return { x: x / len, y: y / len, z: z / len };
  };

  // 12 titik pusat segilima hitam (vertex ikosahedron beraturan)
  const pentagons: Vec3[] = [];
  for (const s1 of [-1, 1]) {
    for (const s2 of [-1, 1]) {
      pentagons.push(norm(0, s1, s2 * phi));
      pentagons.push(norm(s1, s2 * phi, 0));
      pentagons.push(norm(s2 * phi, 0, s1));
    }
  }

  // 20 titik pusat segienam putih (centroid tiap segitiga ikosahedron)
  const hexagons: Vec3[] = [];
  for (let i = 0; i < 12; i++) {
    for (let j = i + 1; j < 12; j++) {
      const dij =
        pentagons[i].x * pentagons[j].x +
        pentagons[i].y * pentagons[j].y +
        pentagons[i].z * pentagons[j].z;
      if (dij < 0.4) continue;
      for (let k = j + 1; k < 12; k++) {
        const dik =
          pentagons[i].x * pentagons[k].x +
          pentagons[i].y * pentagons[k].y +
          pentagons[i].z * pentagons[k].z;
        const djk =
          pentagons[j].x * pentagons[k].x +
          pentagons[j].y * pentagons[k].y +
          pentagons[j].z * pentagons[k].z;
        if (dik > 0.4 && djk > 0.4) {
          hexagons.push(
            norm(
              pentagons[i].x + pentagons[j].x + pentagons[k].x,
              pentagons[i].y + pentagons[j].y + pentagons[k].y,
              pentagons[i].z + pentagons[j].z + pentagons[k].z
            )
          );
        }
      }
    }
  }

  // Jarak bidang eksak agar sisi segilima & segienam tepat sama panjang membentuk bola sepak standar
  const invSqrt5 = 1 / Math.sqrt(5);
  const d5 = (2 + invSqrt5) / 3;
  const d6 = Math.sqrt((1 + 2 * invSqrt5) / 3);
  const invD5 = 1 / d5;
  const invD6 = 1 / d6;

  // Warna flat graphic design bersih (putih solid, segilima hitam pekat, garis jahitan tajam)
  const BLACK_R = 24;
  const BLACK_G = 32;
  const BLACK_B = 48;
  const WHITE_R = 255;
  const WHITE_G = 255;
  const WHITE_B = 255;
  const SEAM_R = 15;
  const SEAM_G = 23;
  const SEAM_B = 42;

  for (let py = 0; py < h; py++) {
    const theta = ((py + 0.5) / h) * Math.PI;
    const sinTheta = Math.sin(theta);
    const cosTheta = Math.cos(theta);

    for (let px = 0; px < w; px++) {
      const phiAngle = ((px + 0.5) / w) * Math.PI * 2;
      const vx = -Math.cos(phiAngle) * sinTheta;
      const vy = cosTheta;
      const vz = Math.sin(phiAngle) * sinTheta;

      let best = -1e9;
      let second = -1e9;
      let bestIsPent = false;

      for (let i = 0; i < 12; i++) {
        const p = pentagons[i];
        const s = (p.x * vx + p.y * vy + p.z * vz) * invD5;
        if (s > best) {
          second = best;
          best = s;
          bestIsPent = true;
        } else if (s > second) {
          second = s;
        }
      }

      for (let m = 0; m < 20; m++) {
        const hx = hexagons[m];
        const s = (hx.x * vx + hx.y * vy + hx.z * vz) * invD6;
        if (s > best) {
          second = best;
          best = s;
          bestIsPent = false;
        } else if (s > second) {
          second = s;
        }
      }

      // Garis jahitan antar-panel tajam gaya flat graphic design
      const edgeGap = (best - second) / Math.max(0.001, best);
      const seamMix =
        edgeGap <= 0.011 ? 1 : edgeGap >= 0.02 ? 0 : (0.02 - edgeGap) / 0.009;

      const baseR = bestIsPent ? BLACK_R : WHITE_R;
      const baseG = bestIsPent ? BLACK_G : WHITE_G;
      const baseB = bestIsPent ? BLACK_B : WHITE_B;

      const idx = (py * w + px) * 4;
      data[idx] = Math.round(baseR + (SEAM_R - baseR) * seamMix);
      data[idx + 1] = Math.round(baseG + (SEAM_G - baseG) * seamMix);
      data[idx + 2] = Math.round(baseB + (SEAM_B - baseB) * seamMix);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Tekstur lapangan bola flat design cel-shading neobrutalist dengan garis tebal bertepi tinta #0F172A,
 * pola rumput belang cerah, aksen rumput vektor, bunga kawaii, dan lintasan lari di tepi luar.
 */
export function createPitchGrassTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // 1. Strip rumput datar berselang-seling gaya flat graphic design
  const stripeCount = 14;
  const stripeH = h / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#4ADE80' : '#22C55E';
    ctx.fillRect(0, i * stripeH, w, stripeH + 1);
  }

  // Pemetaan bidang 28m x 26m berpusat di (x = 0, z = -2.5) -> X: [-14, 14], Z: [-15.5, 10.5]
  const worldToPxX = (wx: number) => ((wx + 14) / 28) * w;
  const worldToPxZ = (wz: number) => ((wz + 15.5) / 26) * h;

  // Koordinat batas lapangan
  const gxLeft = worldToPxX(-10.5);
  const gxRight = worldToPxX(10.5);
  const gzGoal = worldToPxZ(-7.0); // Garis gawang tepat di GOAL_Z = -7.0
  const gzPitchEnd = worldToPxZ(9.0); // Batas depan lapangan

  // 2. Area apron di belakang gawang (z < -7.0) dengan rumput hijau tua bermotif catur flat
  ctx.fillStyle = '#16A34A';
  ctx.fillRect(0, 0, w, gzGoal);

  // Motif catur halus pada apron belakang gawang gaya cel-shading
  const checkSize = 32;
  ctx.fillStyle = '#15803D';
  for (let cy = 0; cy < gzGoal; cy += checkSize) {
    for (let cx = 0; cx < w; cx += checkSize) {
      if ((Math.floor(cx / checkSize) + Math.floor(cy / checkSize)) % 2 === 0) {
        ctx.fillRect(cx, cy, checkSize, Math.min(checkSize, gzGoal - cy));
      }
    }
  }

  // 3. Lintasan lari / tepi perimeter luar di kiri & kanan lapangan (luar garis tepi)
  ctx.fillStyle = '#FB7185';
  ctx.fillRect(0, gzGoal, gxLeft, h - gzGoal);
  ctx.fillRect(gxRight, gzGoal, w - gxRight, h - gzGoal);

  // Garis batas lintasan lari flat putih dengan outline tinta
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, gzGoal, gxLeft - 8, h - gzGoal - 4);
  ctx.strokeRect(gxRight + 4, gzGoal, w - gxRight - 8, h - gzGoal - 4);

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, gzGoal, gxLeft - 8, h - gzGoal - 4);
  ctx.strokeRect(gxRight + 4, gzGoal, w - gxRight - 8, h - gzGoal - 4);

  // Garis putus-putus lajur lari gaya flat vector
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 3;
  ctx.setLineDash([16, 12]);
  ctx.beginPath();
  ctx.moveTo(gxLeft * 0.5, gzGoal);
  ctx.lineTo(gxLeft * 0.5, h);
  ctx.moveTo(gxRight + (w - gxRight) * 0.5, gzGoal);
  ctx.lineTo(gxRight + (w - gxRight) * 0.5, h);
  ctx.stroke();
  ctx.setLineDash([]);

  // 4. Ornamen Rerumputan Vektor Flat (🌱) & Bunga Kawaii di Lapangan
  const grassClumps = [
    { x: -8.5, z: -5.0 },
    { x: -6.0, z: -2.0 },
    { x: -3.5, z: -4.5 },
    { x: 3.5, z: -4.5 },
    { x: 6.0, z: -2.0 },
    { x: 8.5, z: -5.0 },
    { x: -5.0, z: 1.0 },
    { x: 5.0, z: 1.0 },
    { x: -2.5, z: 5.0 },
    { x: 2.5, z: 5.0 },
    { x: -8.0, z: 6.5 },
    { x: 8.0, z: 6.5 },
  ];

  for (const gc of grassClumps) {
    const px = worldToPxX(gc.x);
    const pz = worldToPxZ(gc.z);

    ctx.save();
    ctx.translate(px, pz);
    ctx.strokeStyle = '#15803D';
    ctx.fillStyle = '#15803D';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';

    // Rumpun 3 helai rumput flat
    ctx.beginPath();
    ctx.moveTo(-6, 4);
    ctx.quadraticCurveTo(-10, -6, -12, -10);
    ctx.moveTo(0, 5);
    ctx.quadraticCurveTo(0, -8, 0, -13);
    ctx.moveTo(6, 4);
    ctx.quadraticCurveTo(10, -6, 12, -10);
    ctx.stroke();

    // Kilau daun mint
    ctx.fillStyle = '#86EFAC';
    ctx.beginPath();
    ctx.arc(-1, -12, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // Bunga kawaii mungil di dekat tepi lapangan
  const flowers = [
    { x: -9.8, z: -6.0, color: '#FB7185' },
    { x: -9.7, z: -1.0, color: '#FACC15' },
    { x: -9.9, z: 4.5, color: '#38BDF8' },
    { x: 9.8, z: -6.0, color: '#FACC15' },
    { x: 9.7, z: -1.0, color: '#FB7185' },
    { x: 9.9, z: 4.5, color: '#FACC15' },
  ];

  for (const fl of flowers) {
    const px = worldToPxX(fl.x);
    const pz = worldToPxZ(fl.z);

    ctx.save();
    ctx.translate(px, pz);

    // Tangkai
    ctx.strokeStyle = '#15803D';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 7);
    ctx.stroke();

    // 5 Kelopak bunga flat
    ctx.fillStyle = fl.color;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 4.5, Math.sin(a) * 4.5, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pusat bunga
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // 5. Garis Lapangan Flat Design: Garis Putih Tegas dengan Tepi Tinta #0F172A
  const strokeFieldLine = (drawPath: () => void, lineWidth = 8) => {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Outline tinta luar gelap neobrutalist
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = lineWidth + 6;
    drawPath();
    ctx.stroke();

    // Garis putih flat bersih
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = lineWidth;
    drawPath();
    ctx.stroke();
  };

  // Garis gawang utama (z = -7.0) yang persis menghubungkan tiang gawang
  strokeFieldLine(() => {
    ctx.beginPath();
    ctx.moveTo(gxLeft, gzGoal);
    ctx.lineTo(gxRight, gzGoal);
  }, 10);

  // Garis batas samping (sidelines)
  strokeFieldLine(() => {
    ctx.beginPath();
    ctx.moveTo(gxLeft, gzGoal);
    ctx.lineTo(gxLeft, gzPitchEnd);
    ctx.moveTo(gxRight, gzGoal);
    ctx.lineTo(gxRight, gzPitchEnd);
  }, 8);

  // Kotak kiper (goal area 6-yard box): x = [-4.6, +4.6], z = [-7.0, -2.8]
  strokeFieldLine(() => {
    ctx.beginPath();
    ctx.rect(
      worldToPxX(-4.6),
      gzGoal,
      worldToPxX(4.6) - worldToPxX(-4.6),
      worldToPxZ(-2.8) - gzGoal
    );
  }, 8);

  // Kotak penalti besar (penalty box 18-yard box): x = [-7.8, +7.8], z = [-7.0, 3.8]
  strokeFieldLine(() => {
    ctx.beginPath();
    ctx.rect(
      worldToPxX(-7.8),
      gzGoal,
      worldToPxX(7.8) - worldToPxX(-7.8),
      worldToPxZ(3.8) - gzGoal
    );
  }, 8);

  // Busur penalti (penalty arc) melengkung di depan kotak penalti
  const spotX = worldToPxX(0);
  const spotZ = worldToPxZ(2.4); // Tepat di titik bola penalti BALL_START_Z = 2.4
  const arcRadius = ((3.0) / 28) * w;
  strokeFieldLine(() => {
    ctx.beginPath();
    ctx.arc(spotX, spotZ, arcRadius, 0.18 * Math.PI, 0.82 * Math.PI);
  }, 8);

  // Titik Putih Penalti Bergaya Lambang Target Flat Design (z = 2.4)
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(spotX, spotZ, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(spotX, spotZ, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(spotX, spotZ, 5, 0, Math.PI * 2);
  ctx.fill();

  // Lengkungan Sudut Lapangan (Corner Arcs)
  const cornerR = 24;
  const drawCornerArc = (cx: number, cy: number, startA: number, endA: number) => {
    // Sektor warna kuning flat
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, cornerR, startA, endA);
    ctx.closePath();
    ctx.fill();

    strokeFieldLine(() => {
      ctx.beginPath();
      ctx.arc(cx, cy, cornerR, startA, endA);
    }, 6);
  };

  drawCornerArc(gxLeft, gzGoal, 0, Math.PI * 0.5);
  drawCornerArc(gxRight, gzGoal, Math.PI * 0.5, Math.PI);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Tekstur jaring gawang flat design bergaya kartun/vektor neobrutalist dengan kisi heksagonal bersih,
 * latar lembut semi-transparan berbayang tinta, dan klip pengikat warna-warni cerah.
 */
export function createGoalNetTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Bersihkan kanvas menjadi 100% transparan agar parade sound horeg di belakang gawang terlihat jelas
  ctx.clearRect(0, 0, size, size);

  // Pola jaring heksagonal / belah ketupat flat design yang rapi
  const step = 40;
  const halfStep = step / 2;

  // Garis bayangan tinta #0F172A di bawah tali jaring flat design
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  for (let y = -step; y <= size + step; y += step) {
    ctx.beginPath();
    for (let x = 0; x <= size; x += step) {
      ctx.lineTo(x, y + 1.5);
      ctx.lineTo(x + halfStep, y + halfStep + 1.5);
    }
    ctx.stroke();

    ctx.beginPath();
    for (let x = 0; x <= size; x += step) {
      ctx.lineTo(x, y + halfStep + 1.5);
      ctx.lineTo(x + halfStep, y + 1.5);
    }
    ctx.stroke();
  }

  // Tali jaring putih flat bersih neobrutalist
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  for (let y = -step; y <= size + step; y += step) {
    ctx.beginPath();
    for (let x = 0; x <= size; x += step) {
      ctx.lineTo(x, y);
      ctx.lineTo(x + halfStep, y + halfStep);
    }
    ctx.stroke();

    ctx.beginPath();
    for (let x = 0; x <= size; x += step) {
      ctx.lineTo(x, y + halfStep);
      ctx.lineTo(x + halfStep, y);
    }
    ctx.stroke();
  }

  // Titik simpul ikatan jaring flat design
  ctx.fillStyle = '#CBD5E1';
  for (let y = 0; y <= size; y += step) {
    for (let x = 0; x <= size; x += step) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.arc(x + halfStep, y + halfStep, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Pita pengikat tepi jaring (border tape) atas & samping bergaya kartun
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, size, 12);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, size, 12);

  // Klip pengikat warna-warni pada pita jaring
  const clipColors = ['#FB7185', '#FBBF24', '#38BDF8', '#4ADE80'];
  for (let i = 16; i < size; i += 48) {
    const col = clipColors[Math.floor(i / 48) % clipColors.length];
    ctx.fillStyle = col;
    ctx.fillRect(i, 2, 10, 8);
    ctx.strokeRect(i, 2, 10, 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 4);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Tekstur papan sponsor stadion di belakang gawang bergaya Flat Design & Neobrutalist
 * lengkap dengan logo sponsor lucu, border hitam tebal, dan warna pop-art.
 */
export function createStadiumBoardTexture(
  boardIndex: number,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const boardConfigs = [
    {
      bg: '#FB7185',
      badgeBg: '#FFF1F2',
      tag: 'OFFICIAL GAME',
      title: 'SI-KIPER',
      sub: 'PENALTY HERO',
      icon: '⚽',
      textColor: '#0F172A',
    },
    {
      bg: '#FBBF24',
      badgeBg: '#FFFBEB',
      tag: 'MALANG AUDIO',
      title: 'SOUND HOREG',
      sub: '100% SUB-BASS',
      icon: '🔊',
      textColor: '#0F172A',
    },
    {
      bg: '#38BDF8',
      badgeBg: '#F0F9FF',
      tag: 'LIGA KAMPUNG',
      title: 'ANGKREK FC',
      sub: 'JUARA TARKAM',
      icon: '👑',
      textColor: '#0F172A',
    },
    {
      bg: '#A78BFA',
      badgeBg: '#F5F3FF',
      tag: 'HOREG MANIA',
      title: 'MALANG JOSS',
      sub: 'SUBWOOFER GLORY',
      icon: '⚡',
      textColor: '#0F172A',
    },
  ];

  const cfg = boardConfigs[boardIndex % boardConfigs.length];

  // Latar papan utama
  ctx.fillStyle = cfg.bg;
  ctx.fillRect(0, 0, w, h);

  // Pola garis strip diagonal dekoratif flat design
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  for (let x = -h; x < w; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 16, 0);
    ctx.lineTo(x + 16 + h, h);
    ctx.lineTo(x + h, h);
    ctx.closePath();
    ctx.fill();
  }

  // Border luar hitam tebal neobrutalist
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#0F172A';
  ctx.strokeRect(4, 4, w - 8, h - 8);

  // Kotak kartu putih di tengah dengan drop shadow #0F172A
  const cardX = 20;
  const cardY = 16;
  const cardW = w - 40;
  const cardH = h - 32;

  // Shadow kartu
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(cardX + 4, cardY + 4, cardW, cardH);

  // Badan kartu
  ctx.fillStyle = cfg.badgeBg;
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#0F172A';
  ctx.strokeRect(cardX, cardY, cardW, cardH);

  // Tipografi Flat Design
  ctx.fillStyle = cfg.textColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  // Ikon Grafis
  ctx.font = '40px sans-serif';
  ctx.fillText(cfg.icon, cardX + 16, cardY + cardH * 0.5);

  // Judul Besar Sponsor
  ctx.font = "900 34px 'Fredoka', 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(cfg.title, cardX + 72, cardY + cardH * 0.42);

  // Subtitle / Tagline
  ctx.font = "800 13px 'Fredoka', 'Plus Jakarta Sans', sans-serif";
  ctx.fillStyle = '#475569';
  ctx.fillText(`${cfg.tag} · ${cfg.sub}`, cardX + 74, cardY + cardH * 0.76);

  // Bintang dekorasi di kanan
  ctx.fillStyle = '#F59E0B';
  ctx.font = '24px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('★ ★ ★', cardX + cardW - 16, cardY + cardH * 0.5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

