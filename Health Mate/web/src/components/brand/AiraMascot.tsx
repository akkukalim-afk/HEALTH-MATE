import { motion } from 'framer-motion';

interface AiraMascotProps {
  size?: 'sm' | 'md' | 'lg';
  mood?: 'happy' | 'listening' | 'alert';
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-20 h-20',
  md: 'w-32 h-32 md:w-36 md:h-36',
  lg: 'w-56 h-56 md:w-64 md:h-64',
};

export function AiraMascot({ size = 'lg', mood = 'happy', className = '' }: AiraMascotProps) {
  const visorAccent = mood === 'alert' ? '#EF4444' : mood === 'listening' ? '#38BDF8' : '#7C74FF';

  return (
    <motion.div
      animate={{ y: [0, -7, 0] }}
      transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
      className={`relative inline-flex items-center justify-center select-none ${SIZE_MAP[size]} ${className}`}
      aria-label="AIRA AI Hospital Assistant Mascot"
    >
      <svg viewBox="0 0 240 240" className="w-full h-full drop-shadow-xl" fill="none">
        <defs>
          <linearGradient id="aira-body" x1="60" y1="70" x2="180" y2="210" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#E6DFFF" />
          </linearGradient>
          <linearGradient id="aira-head" x1="55" y1="35" x2="185" y2="130" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#EAE4FF" />
          </linearGradient>
          <linearGradient id="aira-visor" x1="75" y1="58" x2="165" y2="112" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2B2D5B" />
            <stop offset="100%" stopColor="#1D1F45" />
          </linearGradient>
          <linearGradient id="aira-primary" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6C63FF" />
            <stop offset="100%" stopColor="#5B5BF0" />
          </linearGradient>
        </defs>

        {/* Ground shadow */}
        <ellipse cx="120" cy="222" rx="52" ry="9" fill="#2E2A8C" fillOpacity="0.12" />

        {/* Headset headband */}
        <path
          d="M52 90C52 49 82 24 120 24C158 24 188 49 188 90"
          stroke="#5B5BF0"
          strokeWidth="9"
          strokeLinecap="round"
        />
        {/* Antenna */}
        <line x1="120" y1="24" x2="120" y2="11" stroke="#5B5BF0" strokeWidth="5" strokeLinecap="round" />
        <circle cx="120" cy="9" r="6" fill={visorAccent} />

        {/* Left & Right Ear Cups */}
        <rect x="40" y="70" width="20" height="38" rx="10" fill="url(#aira-primary)" />
        <rect x="180" y="70" width="20" height="38" rx="10" fill="url(#aira-primary)" />
        {/* Mic boom */}
        <path d="M52 104C54 122 72 126 94 123" stroke="#2E2A8C" strokeWidth="4" strokeLinecap="round" />
        <circle cx="96" cy="123" r="4.5" fill={visorAccent} />

        {/* Left Arm (resting) */}
        <path
          d="M66 138C47 146 42 167 51 178C58 186 69 178 72 164"
          fill="url(#aira-body)"
          stroke="#D7CEFF"
          strokeWidth="3"
        />

        {/* Right Arm (waving) */}
        <motion.g
          animate={{ rotate: [0, 12, -4, 10, 0] }}
          transition={{ duration: 2.6, repeat: Infinity, repeatDelay: 1.8, ease: 'easeInOut' }}
          style={{ originX: '174px', originY: '140px' }}
        >
          <path
            d="M174 140C196 128 212 107 204 94C198 84 184 92 178 109"
            fill="url(#aira-body)"
            stroke="#D7CEFF"
            strokeWidth="3"
          />
          <circle cx="202" cy="93" r="9" fill="#FFFFFF" stroke="#D7CEFF" strokeWidth="2.5" />
        </motion.g>

        {/* Robot Body */}
        <rect x="68" y="128" width="104" height="82" rx="38" fill="url(#aira-body)" stroke="#D7CEFF" strokeWidth="3" />
        {/* Chest collar */}
        <path d="M90 130C105 139 135 139 150 130" stroke="#C5B8FF" strokeWidth="3" strokeLinecap="round" />

        {/* Heart Badge on Chest */}
        <circle cx="120" cy="168" r="19" fill="#F2EEFF" stroke="#D9CFFF" strokeWidth="2" />
        <path
          d="M120 179s-10-6.2-12.5-11.7c-1.8-3.9 0-9.1 4.6-9.6 2.8-.3 5.3 1.2 7.9 3.9 2.6-2.7 5.1-4.2 7.9-3.9 4.6.5 6.4 5.7 4.6 9.6C130 172.8 120 179 120 179Z"
          fill="#FF5B8A"
        />
        <path d="M118.6 163.5h2.8v3h3v2.8h-3v3h-2.8v-3h-3v-2.8h3v-3Z" fill="#FFFFFF" />

        {/* Robot Head */}
        <rect x="58" y="38" width="124" height="88" rx="38" fill="url(#aira-head)" stroke="#D7CEFF" strokeWidth="3" />

        {/* Visor / Screen Face */}
        <rect x="74" y="54" width="92" height="56" rx="22" fill="url(#aira-visor)" />

        {/* Smiling eyes */}
        {mood === 'listening' ? (
          <>
            <circle cx="101" cy="78" r="6" fill="#7DD3FC" />
            <circle cx="139" cy="78" r="6" fill="#7DD3FC" />
          </>
        ) : (
          <>
            <path d="M93 80C96 73 105 73 108 80" stroke="#93C5FD" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M132 80C135 73 144 73 147 80" stroke="#93C5FD" strokeWidth="4.5" strokeLinecap="round" />
          </>
        )}

        {/* Cheeks */}
        <circle cx="88" cy="89" r="4.5" fill="#F472B6" fillOpacity="0.45" />
        <circle cx="152" cy="89" r="4.5" fill="#F472B6" fillOpacity="0.45" />

        {/* Smile */}
        <path
          d={mood === 'alert' ? 'M109 95C114 91 126 91 131 95' : 'M108 91C114 98 126 98 132 91'}
          stroke="#FFFFFF"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>
    </motion.div>
  );
}
