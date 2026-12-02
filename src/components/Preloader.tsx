import { useEffect, useRef, useState } from 'react';
import { preloadGameAssets } from '../utils/assetPreloader';
import { GameLogo } from './GameLogo';

interface PreloaderProps {
  onLoaded: () => void;
  autostart?: boolean;
}

/**
 * Halaman Preloader Sederhana dan Menarik
 * Sesuai spesifikasi:
 * - Tampilan warna polos (clean solid background)
 * - Logo game "Angkrek Si-Kiper" di tengah
 * - Progress bar kawaii neobrutalism di bawahnya
 * - Memuat aset gambar, audio MP3 stereo & font di latar belakang
 */
export function Preloader({ onLoaded, autostart = false }: PreloaderProps) {
  const [displayProgress, setDisplayProgress] = useState(0);
  const [statusText, setStatusText] = useState('Memuat permainan...');
  const [isExiting, setIsExiting] = useState(false);
  const targetProgressRef = useRef(0);
  const isFinishedRef = useRef(false);

  useEffect(() => {
    let animId = 0;
    const startTime = performance.now();
    // Pada autostart durasi minimal lebih singkat (300ms) agar pengujian cepat, normalnya ~850ms
    const minDurationMs = autostart ? 300 : 850;

    // Mulai memuat aset permainan asli di latar belakang
    void preloadGameAssets((info) => {
      targetProgressRef.current = Math.max(targetProgressRef.current, info.progress);
      if (info.statusText) {
        setStatusText(info.statusText);
      }
    });

    const updateFrame = (now: number) => {
      const elapsed = now - startTime;
      const timeRatio = Math.min(1.0, elapsed / minDurationMs);

      // Padukan antara progress unduhan aset nyata dengan kurva waktu yang mulus
      const currentTarget = Math.min(1.0, Math.max(timeRatio, targetProgressRef.current));

      setDisplayProgress((prev) => {
        // Interpolasi eksponensial lembut agar perpindahan angka sangat halus
        const step = (currentTarget - prev) * 0.22;
        const next = Math.min(1.0, prev + step);

        // Bila aset selesai dan waktu minimal tercapai, atau batas waktu maksimum tercapai
        const maxFallbackMs = autostart ? 500 : 2000;
        const shouldFinish =
          (targetProgressRef.current >= 0.99 && elapsed >= minDurationMs) ||
          elapsed >= maxFallbackMs;

        if (shouldFinish) {
          if (next >= 0.95 || elapsed >= maxFallbackMs) {
            if (!isFinishedRef.current) {
              isFinishedRef.current = true;
              setStatusText('Siap bertanding!');
              // Beri jeda sekejap agar angka 100% tampak jelas sebelum memudar keluar
              window.setTimeout(() => {
                setIsExiting(true);
                window.setTimeout(() => {
                  onLoaded();
                }, autostart ? 60 : 300);
              }, autostart ? 40 : 180);
            }
            return 1.0;
          }
        }
        return next;
      });

      if (!isFinishedRef.current) {
        animId = window.requestAnimationFrame(updateFrame);
      }
    };

    animId = window.requestAnimationFrame(updateFrame);

    return () => {
      window.cancelAnimationFrame(animId);
    };
  }, [autostart, onLoaded]);

  const percentInt = Math.round(displayProgress * 100);

  return (
    <div
      data-testid="preloader-page"
      role="status"
      aria-live="polite"
      aria-label={`Memuat Angkrek Si-Kiper ${percentInt}%`}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#FFFDF7] px-4 select-none transition-opacity duration-400 ease-out ${
        isExiting ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div className="flex w-full max-w-md flex-col items-center justify-center text-center">
        {/* Logo Game di Tengah dengan animasi halus */}
        <div className="animate-kawaii-pop-in mb-6 sm:mb-8">
          <GameLogo size="lg" />
        </div>

        {/* Kotak Progress Bar di Bawah Logo */}
        <div className="flex w-full flex-col items-center gap-2">
          {/* Wadah Progress Bar Kawaii Neobrutalism Bergaris Tebal */}
          <div
            data-testid="preloader-bar-container"
            className="relative h-4 w-64 max-w-[85vw] overflow-hidden rounded-full border-[2.5px] border-slate-950 bg-white p-0.5 shadow-[3px_4px_0_#0F172A] sm:h-5 sm:w-80"
          >
            {/* Indikator Progres Berwarna Cerah Dinamis */}
            <div
              data-testid="preloader-bar-fill"
              style={{ width: `${percentInt}%` }}
              className="h-full rounded-full bg-gradient-to-r from-[#FACC15] via-[#FB7185] to-[#38BDF8] transition-[width] duration-150 ease-out"
            />
            {/* Efek Kilap Lembut di Atas Progress Bar */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-2 top-0.5 h-1 rounded-full bg-white/45"
            />
          </div>

          {/* Angka Persentase & Status Teks Pemuatan Aset */}
          <div className="flex w-64 max-w-[85vw] items-center justify-between px-1 text-xs sm:w-80 sm:text-sm">
            <span
              data-testid="preloader-status"
              className="truncate font-semibold tracking-wide text-slate-600"
            >
              {statusText}
            </span>
            <span
              data-testid="preloader-percentage"
              className="font-mono-tabular font-bold text-slate-950"
            >
              {percentInt}%
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
