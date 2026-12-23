// Attachment chip (`.attachmentChip`): filename, size and the × remove control in one 24 px
// row, matching the real composer (src/renderer/src/components/AttachmentChips.tsx + main.css):
//   inline-flex, gap 6, padding 4px 8px, 1 px #ddd border, radius 6, background #f8f9fa,
//   font 12 px / 400 ink (#1a1a1a); size and × in #5f6368; × is a borderless 12 px button.
//
// Usage:
//   <AttachmentChip filename="rollback-plan.pdf" size="1.2 MB" appear={0.8} />
// Props:
//   filename  file name shown first (ink)
//   size      formatted size label (e.g. "1.2 MB", like the app's sizeLabel)
//   appear    0..1 pop-in progress (scale 0.8 -> 1, slight rise); values above 1 overshoot
//   style     chip style (e.g. opacity for the landing)
import React from 'react';
import { fonts, mix } from '../../../kit';
import { WORLD } from '../world';

export const AttachmentChip: React.FC<{
  filename: string;
  size: string;
  appear?: number;
  style?: React.CSSProperties;
}> = ({ filename, size, appear = 1, style }) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      padding: '4px 8px',
      boxSizing: 'border-box',
      border: '1px solid #dddddd',
      borderRadius: 6,
      background: WORLD.fill,
      color: WORLD.ink,
      fontFamily: fonts.inter,
      fontSize: 12,
      fontWeight: 400,
      lineHeight: 1.2,
      whiteSpace: 'nowrap',
      transformOrigin: '0 50%',
      transform: `translateY(${mix(appear, 7, 0)}px) scale(${mix(appear, 0.72, 1)})`,
      ...style,
    }}
  >
    {filename}
    <span style={{ color: WORLD.muted, whiteSpace: 'nowrap' }}>{size}</span>
    <span
      style={{
        display: 'inline-block',
        padding: '0 2px',
        color: WORLD.muted,
        lineHeight: 1,
        fontSize: 12,
      }}
    >
      ×
    </span>
  </span>
);
