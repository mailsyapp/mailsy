// Minimal act placeholder: the act's line on the world ground, with a slow idle push.
// Replace in the act's own file; keep the component signature (optional `from`, default act.from)
// and the exported duration so the act stays renderable alone and inside Film.tsx.
import React from 'react';
import { creep, fonts, Ground } from '../../../kit';
import { WORLD } from '../world';

export const Placeholder: React.FC<{ f: number; start: number; end: number; act: string; time: string; line: string }> = ({ f, start, end, act, time, line }) => {
  const push = 1 + 0.008 * creep(f, start, end - start);
  return (
    <Ground color={WORLD.ground}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          padding: '0 10%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 20,
          textAlign: 'center',
          transform: `scale(${push})`,
          fontFamily: fonts.inter,
        }}
      >
        <div style={{ fontSize: 26, fontWeight: 500, color: WORLD.muted, letterSpacing: '0.01em' }}>
          {act} · {time} · placeholder
        </div>
        <div style={{ fontSize: 56, fontWeight: 500, color: WORLD.ink, letterSpacing: '-0.018em', lineHeight: 1.16, whiteSpace: 'pre-line' }}>{line}</div>
      </div>
    </Ground>
  );
};
