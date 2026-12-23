// A film-space keycap chip: real keycap proportions that can travel to the control a key causes.
// Size is in frame px (not app logical px), so the keyboard and compose acts can reuse it at any scale.
//
// Usage: <Keycap label="e" size={64} /> or <Keycap label="⌘↵" size={56} pressed={0.6} />
// `pressed` (0..1) dips the cap and flattens its shadow as the key lands.
import React from 'react';
import { fonts, softShadow } from '../../../kit';
import { WORLD } from '../world';

export const Keycap: React.FC<{
  label: React.ReactNode;
  size?: number;
  pressed?: number;
  tone?: 'light' | 'dark';
  style?: React.CSSProperties;
}> = ({ label, size = 64, pressed = 0, tone = 'light', style }) => {
  const dark = tone === 'dark';
  const p = Math.max(0, Math.min(1, pressed));
  const h = size;
  const w = Math.max(size, size * (String(label).length > 1 ? 1.55 : 1));
  return (
    <div
      style={{
        height: h,
        minWidth: w,
        padding: `0 ${size * 0.26}px`,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxSizing: 'border-box',
        borderRadius: size * 0.2,
        background: dark ? WORLD.side.surface : '#ffffff',
        border: `1px solid ${dark ? WORLD.side.lineStrong : '#d8dad3'}`,
        boxShadow: dark
          ? `inset 0 1px 0 rgba(255,255,255,0.08), 0 ${size * 0.06 * (1 - p) + 1}px 0 ${WORLD.side.bg}, 0 ${size * 0.16 * (1 - p) + 4}px ${size * 0.34}px rgba(0,0,0,0.18)`
          : `inset 0 1px 0 #ffffff, 0 ${size * 0.055 * (1 - p) + 1}px 0 #d4d6cf, 0 ${size * 0.14 * (1 - p) + 3}px ${size * 0.3}px rgba(37,44,28,${0.14 - 0.07 * p}), ${softShadow(2, WORLD.ground)}`,
        color: dark ? WORLD.side.ink : WORLD.ink,
        fontFamily: fonts.inter,
        fontSize: size * 0.46,
        fontWeight: 600,
        lineHeight: 1,
        letterSpacing: '-0.01em',
        whiteSpace: 'nowrap',
        transform: `translateY(${size * 0.05 * p}px) scale(${1 - 0.06 * p})`,
        transformOrigin: '50% 60%',
        ...style,
      }}
    >
      {label}
    </div>
  );
};
