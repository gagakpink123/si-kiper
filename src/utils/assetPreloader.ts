import { penaltyAudio } from '../game/penaltyAudio';

export interface PreloadProgressInfo {
  progress: number; // 0 to 1
  statusText: string;
}

const PUPPET_TEXTURE_URLS = [
  '/assets/aistudio/badan_kepala_e5d30ce8.png',
  '/assets/aistudio/tangan_kiri_cf263b45.png',
  '/assets/aistudio/tangan_kanan_d3e4fb90.png',
  '/assets/aistudio/kaki_kiri_7e30e895.png',
  '/assets/aistudio/kaki_kanan_c7708f06.png',
];

const AUDIO_PROGRESS_LABELS = [
  'Peluit pertandingan...',
  'Dentuman tendangan bola...',
  'Desiran angin whoosh...',
  'Jala gawang gol...',
  'Tangkapan sarung tangan...',
  'Pantulan tiang gawang...',
  'Sorak gol...',
  'Teriakan tepisan penyelamatan...',
  'Reaksi meleset...',
  'MP3 Sound Horeg Malang...',
  'Audio close-up Sound Horeg...',
];

function preloadImage(url: string): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  return new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = url;
  });
}

/**
 * Memuat semua aset penting permainan di latar belakang:
 * - Tekstur gambar karakter wayang kiper Angkrek
 * - Koleksi audio stereo realistis (SFX tendangan, tepisan, sorakan & MP3 Sound Horeg Malang)
 * - Font tipografi kawaii Fredoka / Plus Jakarta Sans
 */
export async function preloadGameAssets(
  onProgress?: (info: PreloadProgressInfo) => void
): Promise<void> {
  const totalSteps = PUPPET_TEXTURE_URLS.length + AUDIO_PROGRESS_LABELS.length + 1; // 5 gambar + 11 audio + 1 font
  let completedSteps = 0;

  const update = (text: string) => {
    completedSteps++;
    const raw = Math.min(1.0, completedSteps / totalSteps);
    onProgress?.({ progress: raw, statusText: text });
  };

  onProgress?.({ progress: 0.05, statusText: 'Memulai pemuatan aset...' });

  // 1. Preload font dokumen
  const fontPromise = (async () => {
    try {
      if (typeof document !== 'undefined' && 'fonts' in document) {
        await (document as unknown as { fonts: { ready: Promise<void> } }).fonts.ready;
      }
    } catch {
      // Abaikan jika browser tidak mendukung
    }
    update('Font tipografi siap...');
  })();

  // 2. Preload tekstur gambar karakter
  const imagePromises = PUPPET_TEXTURE_URLS.map(async (url, idx) => {
    await preloadImage(url);
    const labels = [
      'Badan & ekspresi wajah...',
      'Tangan kiri kiper...',
      'Tangan kanan kiper...',
      'Kaki kiri kiper...',
      'Kaki kanan kiper...',
    ];
    update(labels[idx] || 'Tekstur karakter...');
  });

  // 3. Preload audio engine & stereo soundscape Sound Horeg MP3 dengan safety timeout
  const audioPromise = Promise.race([
    penaltyAudio.preloadAll((loaded, _total) => {
      const text = AUDIO_PROGRESS_LABELS[loaded - 1] || 'Efek audio stereo...';
      update(text);
    }),
    new Promise<void>((resolve) => setTimeout(resolve, 1600)),
  ]);

  await Promise.all([fontPromise, ...imagePromises, audioPromise]);
  onProgress?.({ progress: 1.0, statusText: 'Siap bertanding!' });
}
