import React from 'react';

/**
 * ═══════════════════════════════════════════════════════════════════
 * TERMINAL NEON ARCADE — Core Vector Artwork & Sticker Primitives
 * Hand-crafted scalable SVGs: Cyber Astronaut, Stickers, Graffiti, Doodles
 * ═══════════════════════════════════════════════════════════════════
 */

export interface ArtworkProps {
  className?: string;
  size?: number | string;
  glow?: boolean;
}

/**
 * Playful Cyber Astronaut Mascot
 * Features an arcade-reflective visor with neon code glow,
 * telemetry jetpack, and retro patch details.
 */
export const AstronautIllustration: React.FC<ArtworkProps & { pose?: 'floating' | 'salute' | 'laptop' }> = ({
  className = '',
  size = 140,
  glow = true,
  pose = 'floating',
}) => {
  return (
    <div
      className={`inline-block select-none ${glow ? 'drop-shadow-[0_0_16px_rgba(0,255,204,0.3)]' : ''} ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 160 160"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        <defs>
          {/* Visor Gradient: Cyan to Hot Pink to Deep Void */}
          <linearGradient id="astroVisorGrad" x1="20" y1="35" x2="100" y2="75" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#00ffcc" />
            <stop offset="45%" stopColor="#38bdf8" />
            <stop offset="85%" stopColor="#ff007f" />
            <stop offset="100%" stopColor="#1a0033" />
          </linearGradient>

          {/* Jetpack Plume */}
          <linearGradient id="jetPlumeGrad" x1="80" y1="120" x2="80" y2="155" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#00ffcc" stopOpacity="0.9" />
            <stop offset="50%" stopColor="#ff007f" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#00ffcc" stopOpacity="0" />
          </linearGradient>

          {/* Suit Shadow */}
          <linearGradient id="suitGrad" x1="40" y1="30" x2="120" y2="130" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#f0f6fc" />
            <stop offset="70%" stopColor="#c9d1d9" />
            <stop offset="100%" stopColor="#8b949e" />
          </linearGradient>
        </defs>

        {/* Jetpack Thruster Plumes */}
        <path
          d="M 52 115 Q 50 145 42 152 Q 54 140 56 115 Z"
          fill="url(#jetPlumeGrad)"
          className="arcade-twinkle"
        />
        <path
          d="M 108 115 Q 110 145 118 152 Q 106 140 104 115 Z"
          fill="url(#jetPlumeGrad)"
          className="arcade-twinkle"
        />

        {/* Jetpack Tanks */}
        <rect x="44" y="65" width="16" height="52" rx="6" fill="#161b22" stroke="#00ffcc" strokeWidth="2" />
        <rect x="100" y="65" width="16" height="52" rx="6" fill="#161b22" stroke="#00ffcc" strokeWidth="2" />
        <circle cx="52" cy="74" r="3" fill="#ff007f" />
        <circle cx="108" cy="74" r="3" fill="#00ffcc" />

        {/* Suit Torso */}
        <path
          d="M 54 75 Q 80 72 106 75 L 112 120 Q 80 126 48 120 Z"
          fill="url(#suitGrad)"
          stroke="#0a0c10"
          strokeWidth="3"
        />

        {/* Tech Chest Console */}
        <rect x="66" y="82" width="28" height="22" rx="3" fill="#0d1117" stroke="#30363d" strokeWidth="2" />
        <rect x="70" y="86" width="10" height="4" rx="1" fill="#00ffcc" />
        <circle cx="72" cy="97" r="2" fill="#3fb950" className="animate-pulse" />
        <circle cx="79" cy="97" r="2" fill="#fcee0a" />
        <circle cx="86" cy="97" r="2" fill="#ff007f" />

        {/* Space Arms */}
        {pose === 'floating' && (
          <>
            <path
              d="M 54 78 Q 30 85 24 102 Q 32 106 42 98 Z"
              fill="url(#suitGrad)"
              stroke="#0a0c10"
              strokeWidth="3"
            />
            <path
              d="M 106 78 Q 130 85 136 102 Q 128 106 118 98 Z"
              fill="url(#suitGrad)"
              stroke="#0a0c10"
              strokeWidth="3"
            />
            {/* Gloves */}
            <circle cx="24" cy="104" r="6" fill="#ff007f" stroke="#0a0c10" strokeWidth="2" />
            <circle cx="136" cy="104" r="6" fill="#00ffcc" stroke="#0a0c10" strokeWidth="2" />
          </>
        )}

        {/* Helmet Outer */}
        <ellipse cx="80" cy="50" rx="36" ry="32" fill="url(#suitGrad)" stroke="#0a0c10" strokeWidth="3" />

        {/* Helmet Antennas */}
        <line x1="80" y1="18" x2="80" y2="9" stroke="#00ffcc" strokeWidth="3" strokeLinecap="round" />
        <circle cx="80" cy="8" r="4" fill="#ff007f" className="animate-pulse" />

        {/* Curved Visor Screen */}
        <ellipse cx="80" cy="52" rx="27" ry="21" fill="url(#astroVisorGrad)" stroke="#00ffcc" strokeWidth="2.5" />

        {/* Visor Glare / Specular Highlight */}
        <ellipse cx="73" cy="44" rx="14" ry="7" fill="white" fillOpacity="0.45" transform="rotate(-15 73 44)" />

        {/* Visor Retro Code Line Reflections */}
        <path d="M 68 53 L 74 53 M 76 53 L 88 53" stroke="#050608" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M 65 58 L 78 58 M 82 58 L 92 58" stroke="#050608" strokeWidth="1.8" strokeLinecap="round" />

        {/* Cute Helmet Cheek Stickers */}
        <circle cx="48" cy="58" r="2.5" fill="#fcee0a" />
        <circle cx="112" cy="58" r="2.5" fill="#00ffcc" />
      </svg>
    </div>
  );
};

/**
 * Hand-drawn Graffiti Crown Sticker
 * Symbol of "ROOT" / Operator authority
 */
export const StickerCrown: React.FC<ArtworkProps> = ({ className = '', size = 32 }) => (
  <div className={`inline-block select-none drop-shadow-[2px_2px_0px_#000] ${className}`} style={{ width: size, height: size }}>
    <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
      <path
        d="M 6 36 L 42 36 L 39 16 L 29 26 L 24 10 L 19 26 L 9 16 Z"
        fill="#fcee0a"
        stroke="#050608"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <circle cx="9" cy="14" r="3" fill="#ff007f" stroke="#050608" strokeWidth="2" />
      <circle cx="24" cy="8" r="3" fill="#00ffcc" stroke="#050608" strokeWidth="2" />
      <circle cx="39" cy="14" r="3" fill="#ff007f" stroke="#050608" strokeWidth="2" />
      <rect x="12" y="30" width="24" height="4" rx="2" fill="#ff007f" />
    </svg>
  </div>
);

/**
 * Retro Pixel Game Cartridge Sticker
 */
export const StickerCartridge: React.FC<ArtworkProps> = ({ className = '', size = 36 }) => (
  <div className={`inline-block select-none drop-shadow-[2px_2px_0px_#000] ${className}`} style={{ width: size, height: size }}>
    <svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
      {/* Cartridge Body */}
      <rect x="6" y="6" width="32" height="34" rx="4" fill="#161c24" stroke="#00ffcc" strokeWidth="2" />
      {/* Label Area */}
      <rect x="10" y="10" width="24" height="18" fill="#ff007f" stroke="#000" strokeWidth="1.5" />
      <text x="13" y="21" fill="#fff" fontSize="6" fontFamily="monospace" fontWeight="900" letterSpacing="0.5">ARCADE</text>
      <text x="13" y="26" fill="#fcee0a" fontSize="4.5" fontFamily="monospace" fontWeight="bold">ROOT-01</text>
      {/* Grip Notches */}
      <line x1="12" y1="33" x2="32" y2="33" stroke="#2d3848" strokeWidth="2" strokeLinecap="round" />
      <line x1="12" y1="37" x2="32" y2="37" stroke="#2d3848" strokeWidth="2" strokeLinecap="round" />
    </svg>
  </div>
);

/**
 * Graffiti Spray Tag Badge
 */
export const StickerSprayTag: React.FC<{ text?: string; color?: string; className?: string }> = ({
  text = 'ADMIN // ROOT',
  color = '#00ffcc',
  className = '',
}) => (
  <div
    className={`inline-flex items-center gap-1.5 px-2 py-0.5 font-black text-[9px] uppercase tracking-widest border-2 border-black shadow-[2px_2px_0px_#000] rotate-[-2deg] select-none ${className}`}
    style={{ backgroundColor: color, color: '#050608' }}
  >
    <span className="text-[10px]">⚡</span>
    <span>{text}</span>
  </div>
);

/**
 * Hand-drawn Doodle Star Sparkle
 */
export const DoodleSparkle: React.FC<{ color?: string; size?: number; className?: string }> = ({
  color = '#00ffcc',
  size = 20,
  className = '',
}) => (
  <div className={`inline-block select-none arcade-twinkle ${className}`} style={{ width: size, height: size }}>
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
      <path
        d="M 12 2 Q 12 12 22 12 Q 12 12 12 22 Q 12 12 2 12 Q 12 12 12 2 Z"
        fill={color}
        stroke="#050608"
        strokeWidth="1.5"
      />
    </svg>
  </div>
);

/**
 * Graffiti Neon Arrow Doodle
 */
export const DoodleArrow: React.FC<{ direction?: 'down' | 'right' | 'corner'; color?: string; size?: number; className?: string }> = ({
  direction = 'down',
  color = '#ff007f',
  size = 28,
  className = '',
}) => {
  const rotation = direction === 'right' ? '-rotate-90' : direction === 'corner' ? 'rotate-45' : '';
  return (
    <div className={`inline-block select-none ${rotation} ${className}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
        <path
          d="M 16 4 Q 18 16 16 26 M 16 26 L 10 20 M 16 26 L 22 20"
          stroke={color}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};

/**
 * Retro Arcade Hazard Tape Strip
 */
export const HazardTapeStrip: React.FC<{ label?: string; className?: string }> = ({
  label = 'SYSTEM ROOT // RESTRICTED ACCESS // AUTHORIZED ONLY',
  className = '',
}) => (
  <div
    className={`w-full py-0.5 px-3 bg-[#fcee0a] text-black font-mono font-black text-[9px] tracking-[0.25em] flex items-center justify-between border-y-2 border-black overflow-hidden select-none shadow-[0_2px_0px_#000] ${className}`}
    style={{
      backgroundImage: 'repeating-linear-gradient(45deg, #fcee0a, #fcee0a 12px, #000 12px, #000 24px)',
      color: '#fcee0a',
    }}
  >
    <div className="bg-black px-2 py-0.5 mx-auto uppercase font-black tracking-widest text-[#fcee0a] border border-[#fcee0a]">
      ⚠ {label} ⚠
    </div>
  </div>
);

