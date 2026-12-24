// The empty reader state (real Mailsy copy and icon): shown when no conversation is selected.
// Shared by States' handoff into Keyboard and Keyboard's opening / trash state so the boundary
// at frame 600 renders identical markup.
import React from 'react';
import { fonts } from '../../../kit';
import { WORLD } from '../world';
import { AppIcon } from './icons';

export const EmptyReader: React.FC = () => (
  <div
    style={{
      position: 'absolute',
      inset: 0,
      display: 'grid',
      justifyItems: 'center',
      alignContent: 'center',
      color: WORLD.muted,
      textAlign: 'center',
      fontFamily: fonts.inter,
    }}
  >
    <div
      style={{
        padding: 12,
        border: `1px solid ${WORLD.line}`,
        borderRadius: 12,
        background: '#f7f7f5',
        display: 'grid',
        placeItems: 'center',
      }}
    >
      <AppIcon name="inbox" size={22} stroke={1.5} color={WORLD.muted} />
    </div>
    <h2 style={{ margin: '13px 0 4px', fontSize: 14, fontWeight: 600, lineHeight: 1.2, color: WORLD.ink }}>No conversation selected</h2>
    <p style={{ margin: 0, fontSize: 13, color: WORLD.muted }}>Choose a conversation to read it here.</p>
  </div>
);
