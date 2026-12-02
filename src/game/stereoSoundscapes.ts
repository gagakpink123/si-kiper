/**
 * Procedural Realistic Stereo Soundscape for Game Background Scene
 * - Truk Sound Horeg Khas Malang (sound_horeg)
 */

export type BackgroundSituationId = 'sound_horeg';

export interface StereoBufferData {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  duration: number;
}

/**
 * Pseudo-random generator dengan seed deterministik agar konsisten & bebas memory leak
 */
function createSeededRandom(initialSeed: number) {
  let s = initialSeed;
  return () => {
    s = (s * 16807 + 11) % 2147483647;
    return (s / 2147483647) * 2 - 1; // rentang -1 .. 1
  };
}

/**
 * Menerapkan crossfade mulus pada awal dan akhir buffer agar perulangan (loop) tidak menimbulkan bunyi klik/pop
 */
function applySeamlessLoopCrossfade(left: Float32Array, right: Float32Array, crossfadeSamples: number): void {
  const len = left.length;
  const cf = Math.min(crossfadeSamples, Math.floor(len / 4));
  if (cf <= 1 || len <= 2) return;

  const diffL = left[0] - left[len - 1];
  const diffR = right[0] - right[len - 1];

  for (let i = 0; i < cf; i++) {
    const smoothHead = 0.5 * (0.5 + 0.5 * Math.cos((i / cf) * Math.PI));
    left[i] -= diffL * smoothHead;
    right[i] -= diffR * smoothHead;

    const tailIdx = len - cf + i;
    const smoothTail = 0.5 * (0.5 - 0.5 * Math.cos(((i + 1) / cf) * Math.PI));
    left[tailIdx] += diffL * smoothTail;
    right[tailIdx] += diffR * smoothTail;
  }

  // Ensure absolute mathematical identity at the seam sample
  left[len - 1] = left[0];
  right[len - 1] = right[0];
}

/**
 * Truk Sound Horeg Khas Malang (sound_horeg)
 * - Sub-bass "horeg glerr" 48-52 Hz berdaya besar dengan saturation punch (136 BPM)
 * - Rhythmical rolling bassline dangdut/koplo remix ala parade horeg
 * - Horn tweeter hi-hats tajam khas sound system raksasa
 * - Sorak-sorai kerumunan penonton meriah dalam stereo
 */
export function createSoundHoregSoundscape(sampleRate = 44100): StereoBufferData {
  // 136 BPM: 1 beat = 60 / 136 ≈ 0.441176s; 16 beats = 7.058823s (loop sempurna secara musikal)
  const duration = (16 * 60) / 136;
  const totalSamples = Math.floor(sampleRate * duration);
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);
  const rand = createSeededRandom(9876543);

  const beatSec = 60 / 136;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const beatIndex = Math.floor(t / beatSec);
    const beatTime = t - beatIndex * beatSec;

    // 1. Kick Sub-bass "Horeg Glerr" pada setiap ketukan:
    // Transien turun dari 115 Hz ke 48 Hz dengan ekor sub-bass bertenaga
    const kickEnv = Math.exp(-beatTime * 7.2);
    const kickFreq = 48 + Math.exp(-beatTime * 45) * 67;
    let kick = Math.sin(beatTime * Math.PI * 2 * kickFreq) * kickEnv;
    // Saturasi soft-clip untuk rasa getaran sub-bass horeg
    kick = Math.tanh(kick * 2.2) * 0.48;

    // 2. Rolling bassline 8th notes (ketukan kedua di antara ketukan utama)
    const eighthIndex = Math.floor(t / (beatSec * 0.5));
    const eighthTime = t - eighthIndex * (beatSec * 0.5);
    const isOffbeat = eighthIndex % 2 === 1;
    let subBass = 0;
    if (isOffbeat) {
      const notes = [48, 54, 65, 58];
      const noteFreq = notes[beatIndex % notes.length];
      const bassEnv = Math.exp(-eighthTime * 6.5);
      subBass = Math.sin(eighthTime * Math.PI * 2 * noteFreq) * bassEnv * 0.32;
      subBass = Math.tanh(subBass * 1.8);
    }

    // 3. Sizzling Horn Tweeter Hi-Hats pada setiap 16th note
    const sixteenthTime = (t % (beatSec * 0.25)) / (beatSec * 0.25);
    const hatEnv = Math.exp(-sixteenthTime * 18);
    const hatNoise = (rand() * 2 - 1) * hatEnv * 0.12;

    // 4. Sorak-sorai penonton meriah di latar belakang (stereo crowd murmurs & cheers)
    const crowdNoiseL = rand() * 0.08 * (1 + Math.sin(t * 3.2) * 0.4);
    const crowdNoiseR = rand() * 0.08 * (1 + Math.cos(t * 3.2) * 0.4);

    const monoBass = kick + subBass;
    left[i] = monoBass * 0.95 + hatNoise * 0.7 + crowdNoiseL;
    right[i] = monoBass * 0.95 + hatNoise * 0.7 + crowdNoiseR;
  }

  applySeamlessLoopCrossfade(left, right, Math.floor(sampleRate * 0.35));
  return { left, right, sampleRate, duration };
}
