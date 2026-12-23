// Keyboard focus ring for any control or row: an inset outline with a soft accent halo.
//
// Usage: put it inside a `position: relative` parent (or pass `absolute={false}` and wrap the child):
//   <div style={{ position: 'relative' }}><button … /><FocusRing radius={8} inset={-3} /></div>
// Props: radius (px), inset (px, negative grows outward), color (ring), glow (outer halo colour),
// width (ring thickness), opacity (0..1 for breathing focus), absolute (default true).
import React from 'react';
import { WORLD } from '../world';

export const FocusRing: React.FC<{
  radius?: number;
  inset?: number;
  color?: string;
  glow?: string;
  width?: number;
  opacity?: number;
  absolute?: boolean;
  style?: React.CSSProperties;
}> = ({ radius = 8, inset = 0, color = WORLD.accent, glow = WORLD.accentSoft, width = 2, opacity = 1, absolute = true, style }) => (
  <div
    style={{
      ...(absolute ? { position: 'absolute' } : { position: 'relative' }),
      inset: absolute ? inset : undefined,
      borderRadius: radius,
      border: `${width}px solid ${color}`,
      boxShadow: glow ? `0 0 0 3px ${glow}` : undefined,
      opacity,
      pointerEvents: 'none',
      boxSizing: 'border-box',
      ...style,
    }}
  />
);
