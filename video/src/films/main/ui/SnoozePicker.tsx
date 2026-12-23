// The numbered "Snooze until" picker: 320 px dialog, radius 12, padding 16, header with AlarmClock,
// title, close X; subject line; numbered presets with kbd, label and tabular time. The real labels
// are date-dependent — the film uses the Wednesday capture set (Tomorrow / Later this week /
// Next week at 8:00 AM local, shown as Thu / Fri / Mon 8:00 AM).
//
// Usage:
//   <SnoozePicker subject="Deploy window" presets={SNOOZE_PRESETS_WEDNESDAY}
//                 highlight={1} highlightP={0.8} press={0} />
// `highlight` is the 0-based option index (or null); `highlightP` fades its hover fill;
// `press` (0..1) dips the highlighted option. Position it yourself over the dimmed window.
import React from 'react';
import { fonts } from '../../../kit';
import { AppIcon } from './icons';

export type SnoozePreset = { key: string; label: string; time: string; shortcut?: string };

/** Captured Wednesday 23 Dec 2026: 1 Tomorrow Thu 8:00 AM · 2 Later this week Fri 8:00 AM · 3 Next week Mon 8:00 AM. */
export const SNOOZE_PRESETS_WEDNESDAY: SnoozePreset[] = [
  { key: 'tomorrow', label: 'Tomorrow', time: 'Thu 8:00 AM', shortcut: '1' },
  { key: 'later', label: 'Later this week', time: 'Fri 8:00 AM', shortcut: '2' },
  { key: 'next-week', label: 'Next week', time: 'Mon 8:00 AM', shortcut: '3' },
];

export const SnoozePicker: React.FC<{
  subject: string;
  presets?: SnoozePreset[];
  highlight?: number | null;
  highlightP?: number;
  press?: number;
  width?: number;
  style?: React.CSSProperties;
}> = ({ subject, presets = SNOOZE_PRESETS_WEDNESDAY, highlight = null, highlightP = 0, press = 0, width = 320, style }) => (
  <div
    style={{
      width,
      padding: 16,
      boxSizing: 'border-box',
      border: '1px solid #e4e6e0',
      borderRadius: 12,
      background: '#ffffff',
      color: '#242722',
      boxShadow: '0 16px 56px rgba(0,0,0,0.33)',
      fontFamily: fonts.inter,
      ...style,
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <AppIcon name="alarmClock" size={17} stroke={2} color="#242722" />
      <h2 style={{ flex: 1, margin: 0, fontSize: 15, fontWeight: 700, lineHeight: 1.2 }}>Snooze until</h2>
      <span style={{ width: 24, height: 24, display: 'grid', placeItems: 'center', flex: 'none' }}>
        <AppIcon name="x" size={16} stroke={2} color="#242722" />
      </span>
    </div>
    <p
      style={{
        margin: '5px 0 13px',
        color: '#666b63',
        fontSize: 12,
        lineHeight: 1.3,
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      }}
    >
      {subject}
    </p>
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {presets.map((preset, i) => {
        const active = highlight === i;
        const hp = active ? Math.max(0, Math.min(1, highlightP)) : 0;
        const pr = active ? Math.max(0, Math.min(1, press)) : 0;
        const bg = pr > 0 ? `rgba(${Math.round(238 - 16 * pr)},${Math.round(239 - 15 * pr)},${Math.round(235 - 17 * pr)},${hp})` : `rgba(238,239,235,${hp})`;
        return (
          <div
            key={preset.key}
            style={{
              display: 'grid',
              gridTemplateColumns: '20px minmax(0, 1fr) auto',
              alignItems: 'center',
              gap: 8,
              width: '100%',
              padding: 8,
              boxSizing: 'border-box',
              fontSize: 13,
              lineHeight: 1.2,
              textAlign: 'left',
              borderRadius: 6,
              background: bg,
              transform: `scale(${1 - 0.012 * pr})`,
              transformOrigin: '50% 50%',
            }}
          >
            <kbd
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 20,
                height: 15,
                boxSizing: 'border-box',
                border: '1px solid #e4e6e0',
                borderRadius: 4,
                color: '#666b63',
                fontSize: 11,
                lineHeight: 1,
                fontFamily: fonts.inter,
              }}
            >
              {preset.shortcut ?? String(i + 1)}
            </kbd>
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{preset.label}</span>
            <time style={{ color: '#666b63', fontSize: 12, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', textAlign: 'right' }}>
              {preset.time}
            </time>
          </div>
        );
      })}
    </div>
  </div>
);
