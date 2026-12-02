import { SpinningGameBall } from './SpinningGameBall';

interface GameLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Logo Lencana Kawaii Vektor Datar "Angkrek Si-Kiper"
 * Dilengkapi dengan tipografi tebal membulat timbul dan bola sepak 3D berotasi looping.
 */
export function GameLogo({ className = '', size = 'md' }: GameLogoProps) {
  const sizeClasses =
    size === 'sm'
      ? 'h-16 sm:h-20'
      : size === 'lg'
        ? 'h-[105px] sm:h-[135px] max-w-[92vw]'
        : 'h-[88px] sm:h-[108px] [@media(max-height:520px)]:h-14 max-w-[94vw]';

  return (
    <div
      data-testid="game-logo"
      className={`relative inline-flex items-center justify-center ${className}`}
    >
      <svg
        viewBox="0 0 480 132"
        className={`w-auto ${sizeClasses}`}
        role="img"
        aria-label="Angkrek Si-Kiper"
      >
        {/* Sayap pita lencana datar kanan-kiri */}
        <path
          d="M14 48 L56 36 L56 96 L14 84 L28 66 Z"
          fill="#0F172A"
          transform="translate(0, 5)"
        />
        <path
          d="M14 48 L56 36 L56 96 L14 84 L28 66 Z"
          fill="#FB7185"
          stroke="#0F172A"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        <path
          d="M466 48 L424 36 L424 96 L466 84 L452 66 Z"
          fill="#0F172A"
          transform="translate(0, 5)"
        />
        <path
          d="M466 48 L424 36 L424 96 L466 84 L452 66 Z"
          fill="#34D399"
          stroke="#0F172A"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />

        {/* Lencana perisai kartun datar dengan efek timbul solid */}
        <path
          d="M54 20 Q240 6 426 20 Q436 62 418 100 Q240 124 62 100 Q44 62 54 20 Z"
          fill="#0F172A"
          transform="translate(0, 6)"
        />
        <path
          d="M54 20 Q240 6 426 20 Q436 62 418 100 Q240 124 62 100 Q44 62 54 20 Z"
          fill="#FFFFFF"
          stroke="#0F172A"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <path
          d="M66 28 Q240 16 414 28 Q422 61 408 92 Q240 113 72 92 Q58 61 66 28 Z"
          fill="#FEF08A"
          stroke="#F59E0B"
          strokeWidth="3"
          strokeLinejoin="round"
        />

        {/* Medali lingkaran kiri tempat bola game berotasi */}
        <circle cx="96" cy="61" r="31" fill="#0F172A" transform="translate(0, 3)" />
        <circle
          cx="96"
          cy="61"
          r="31"
          fill="#38BDF8"
          stroke="#0F172A"
          strokeWidth="4"
        />

        {/* Ikon sarung tangan / lencana kiper kawaii di sisi kanan */}
        <circle cx="384" cy="61" r="28" fill="#0F172A" transform="translate(0, 3)" />
        <circle
          cx="384"
          cy="61"
          r="28"
          fill="#A7F3D0"
          stroke="#0F172A"
          strokeWidth="4"
        />
        <path
          d="M372 72 L372 55 C372 51 376 51 376 55 L376 47 C376 43 381 43 381 47 L381 45 C381 41 386 41 386 45 L386 48 C386 44 391 44 391 48 L391 56 L395 53 C398 51 401 55 398 59 L392 72 Z"
          fill="#FB923C"
          stroke="#0F172A"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <rect
          x="373"
          y="72"
          width="19"
          height="6"
          rx="2.5"
          fill="#FFFFFF"
          stroke="#0F172A"
          strokeWidth="2.8"
        />

        {/* Bintang kecil kawaii gaya vektor datar */}
        <polygon
          points="139,30 142,36 148,37 143,41 145,47 139,44 133,47 135,41 130,37 136,36"
          fill="#FB7185"
          stroke="#0F172A"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <polygon
          points="341,30 344,36 350,37 345,41 347,47 341,44 335,47 337,41 332,37 338,36"
          fill="#38BDF8"
          stroke="#0F172A"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />

        {/* Tipografi tebal membulat warna cerah + efek timbul (bayangan offset + garis tepi tebal) */}
        <text
          x="240"
          y="60"
          textAnchor="middle"
          fill="#0F172A"
          stroke="#0F172A"
          strokeWidth="8"
          strokeLinejoin="round"
          fontFamily="'Fredoka', 'Plus Jakarta Sans', sans-serif"
          fontSize="38"
          fontWeight="700"
          letterSpacing="1.4"
          transform="translate(0, 4)"
        >
          ANGKREK
        </text>
        <text
          x="240"
          y="60"
          textAnchor="middle"
          fill="#FACC15"
          stroke="#0F172A"
          strokeWidth="7.5"
          paintOrder="stroke fill"
          strokeLinejoin="round"
          fontFamily="'Fredoka', 'Plus Jakarta Sans', sans-serif"
          fontSize="38"
          fontWeight="700"
          letterSpacing="1.4"
        >
          ANGKREK
        </text>

        <text
          x="240"
          y="91"
          textAnchor="middle"
          fill="#0F172A"
          stroke="#0F172A"
          strokeWidth="7"
          strokeLinejoin="round"
          fontFamily="'Fredoka', 'Plus Jakarta Sans', sans-serif"
          fontSize="27"
          fontWeight="700"
          letterSpacing="2.2"
          transform="translate(0, 3)"
        >
          SI-KIPER
        </text>
        <text
          x="240"
          y="91"
          textAnchor="middle"
          fill="#38BDF8"
          stroke="#0F172A"
          strokeWidth="6.5"
          paintOrder="stroke fill"
          strokeLinejoin="round"
          fontFamily="'Fredoka', 'Plus Jakarta Sans', sans-serif"
          fontSize="27"
          fontWeight="700"
          letterSpacing="2.2"
        >
          SI-KIPER
        </text>
      </svg>

      {/* Animasi bola looping berotasi dari aset game, sejajar tepat pada medali kiri lencana */}
      <SpinningGameBall className="absolute left-[20%] top-[46.2%] h-[53%] w-auto aspect-square -translate-x-1/2 -translate-y-1/2" />
    </div>
  );
}
