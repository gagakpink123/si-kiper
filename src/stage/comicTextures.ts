import * as THREE from 'three';

/**
 * Tekstur ikon ekspresi komik kawaii minimalis (kilau bintang, air mata, garis murung, not musik).
 */
export function createComicMoodTextures(maxAnisotropy = 1): {
  sparkle: THREE.CanvasTexture;
  tears: THREE.CanvasTexture;
  gloom: THREE.CanvasTexture;
  musicNote: THREE.CanvasTexture;
} {
  // 1. Kilau Bintang 4-arah simple
  const sparkleCanvas = document.createElement('canvas');
  sparkleCanvas.width = 64;
  sparkleCanvas.height = 64;
  const sCtx = sparkleCanvas.getContext('2d');
  if (sCtx) {
    sCtx.translate(32, 32);
    sCtx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? 26 : 8;
      const a = (i / 8) * Math.PI * 2;
      if (i === 0) sCtx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else sCtx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    sCtx.closePath();
    sCtx.fillStyle = '#FEF08A';
    sCtx.fill();
    sCtx.lineWidth = 4;
    sCtx.strokeStyle = '#0F172A';
    sCtx.stroke();
  }
  const sparkle = new THREE.CanvasTexture(sparkleCanvas);
  sparkle.colorSpace = THREE.SRGBColorSpace;
  sparkle.anisotropy = maxAnisotropy;

  // 2. Dua tetes air mata komik simple
  const tearsCanvas = document.createElement('canvas');
  tearsCanvas.width = 96;
  tearsCanvas.height = 64;
  const tCtx = tearsCanvas.getContext('2d');
  if (tCtx) {
    for (const dir of [-1, 1]) {
      const cx = 48 + dir * 24;
      tCtx.beginPath();
      tCtx.moveTo(cx, 12);
      tCtx.quadraticCurveTo(cx + 12, 36, cx, 50);
      tCtx.quadraticCurveTo(cx - 12, 36, cx, 12);
      tCtx.closePath();
      tCtx.fillStyle = '#60A5FA';
      tCtx.fill();
      tCtx.lineWidth = 3.5;
      tCtx.strokeStyle = '#0F172A';
      tCtx.stroke();
    }
  }
  const tears = new THREE.CanvasTexture(tearsCanvas);
  tears.colorSpace = THREE.SRGBColorSpace;
  tears.anisotropy = maxAnisotropy;

  // 3. Tiga garis murung vertikal simple
  const gloomCanvas = document.createElement('canvas');
  gloomCanvas.width = 72;
  gloomCanvas.height = 64;
  const gCtx = gloomCanvas.getContext('2d');
  if (gCtx) {
    gCtx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const x = 16 + i * 20;
      gCtx.beginPath();
      gCtx.moveTo(x, 12);
      gCtx.lineTo(x, 52);
      gCtx.lineWidth = 7;
      gCtx.strokeStyle = '#0F172A';
      gCtx.stroke();
      gCtx.lineWidth = 3.5;
      gCtx.strokeStyle = '#60A5FA';
      gCtx.stroke();
    }
  }
  const gloom = new THREE.CanvasTexture(gloomCanvas);
  gloom.colorSpace = THREE.SRGBColorSpace;
  gloom.anisotropy = maxAnisotropy;

  // 4. Not musik datar simple
  const noteCanvas = document.createElement('canvas');
  noteCanvas.width = 64;
  noteCanvas.height = 64;
  const nCtx = noteCanvas.getContext('2d');
  if (nCtx) {
    nCtx.font = "800 42px 'Fredoka', sans-serif";
    nCtx.textAlign = 'center';
    nCtx.textBaseline = 'middle';
    nCtx.lineWidth = 5;
    nCtx.strokeStyle = '#0F172A';
    nCtx.strokeText('♪', 32, 34);
    nCtx.fillStyle = '#F472B6';
    nCtx.fillText('♪', 32, 34);
  }
  const musicNote = new THREE.CanvasTexture(noteCanvas);
  musicNote.colorSpace = THREE.SRGBColorSpace;
  musicNote.anisotropy = maxAnisotropy;

  return { sparkle, tears, gloom, musicNote };
}
