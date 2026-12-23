// The two-line Mailsy list row (triage sidebar and folder lists): subject + sender on the left,
// date on the right, unread dot at the left edge, 43.4 px pitch (38 px min-height + padding + 2 px
// margins). Snippet is intentionally not shown, matching the real triage row.
//
// Usage:
//   <ListRow row={{ id, subject, from, date, unread, selected }} />
//   <ListRow row={row} tone="light" />                    // light folder/browser list
//   <ListRow row={row} focused focusOpacity={ringOpacity} /> // keyboard focus ring (accent)
// `style` animates the row slot (transform/opacity) without touching its internal layout; `hidden` omits it.
import React from 'react';
import { fonts } from '../../../kit';
import { WORLD } from '../world';
import { FocusRing } from './FocusRing';
import { SIDE } from './tokens';

export type ListRowData = {
  id: string;
  subject: string;
  from: string;
  date?: React.ReactNode;
  unread?: boolean;
  selected?: boolean;
  hovered?: boolean;
  focused?: boolean;
  focusOpacity?: number;
  hidden?: boolean;
  style?: React.CSSProperties;
};

export const ListRow: React.FC<{
  row: ListRowData;
  tone?: 'dark' | 'light';
  focused?: boolean;
  focusOpacity?: number;
  focusRingColor?: string;
  style?: React.CSSProperties;
  surfaceStyle?: React.CSSProperties;
}> = ({ row, tone = 'dark', focused, focusOpacity = 1, focusRingColor = WORLD.accent, style, surfaceStyle }) => {
  if (row.hidden) return null;
  const dark = tone === 'dark';
  const c = dark
    ? { ink: SIDE.ink, inkSoft: SIDE.inkSoft, muted: SIDE.muted, selected: SIDE.active, hovered: SIDE.hover, base: SIDE.bg }
    : { ink: WORLD.ink, inkSoft: WORLD.inkSoft, muted: WORLD.muted, selected: '#e6e8e2', hovered: '#eeefeb', base: 'transparent' };
  const unread = !!row.unread;
  const selected = !!row.selected;
  const hovered = !!row.hovered;
  const ring = focused ?? row.focused ?? false;
  return (
    <div
      style={{
        position: 'relative',
        height: 43.4,
        padding: '1px 0',
        boxSizing: 'border-box',
        width: '100%',
        fontFamily: fonts.inter,
        ...style,
      }}
    >
      <div
        style={{
          position: 'relative',
          height: 41.4,
          boxSizing: 'border-box',
          borderRadius: 6,
          background: selected ? c.selected : hovered ? c.hovered : c.base,
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) auto',
          alignItems: 'center',
          gap: 7,
          padding: '4px 9px 4px 13px',
          overflow: 'hidden',
          ...surfaceStyle,
        }}
      >
        {unread && (
          <span
            style={{
              position: 'absolute',
              left: 5,
              top: 11,
              width: 4,
              height: 4,
              borderRadius: '50%',
              background: c.inkSoft,
            }}
          />
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
          <span
            style={{
              fontSize: 13,
              lineHeight: 1.35,
              fontWeight: unread ? 600 : 450,
              color: unread ? c.ink : c.inkSoft,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {row.subject}
          </span>
          <span
            style={{
              fontSize: 11,
              lineHeight: 1.35,
              fontWeight: unread ? 600 : 450,
              color: unread ? c.inkSoft : c.muted,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {row.from}
          </span>
        </div>
        {row.date !== undefined && (
          <span
            style={{
              fontSize: 11,
              lineHeight: 1,
              paddingTop: 1,
              color: c.muted,
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
              flex: 'none',
            }}
          >
            {row.date}
          </span>
        )}
        {ring && <FocusRing radius={6} inset={0} color={focusRingColor} glow={WORLD.accentSoft} opacity={focusOpacity} />}
      </div>
    </div>
  );
};
