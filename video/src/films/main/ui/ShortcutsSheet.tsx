// The "Keyboard shortcuts" dialog (real Mailsy copy and layout from ShortcutsHelp.tsx /
// ui-spec.md): 460 px wide at scale 1, radius 12, padding 16, header with title + close X,
// two-column grid of four groups — Navigate, Triage, Message, Snooze picker — with bordered
// keycaps and 11/12 px copy. On macOS the Send shortcut reads ⌘↵.
//
// Usage:
//   <ShortcutsSheet />                                   // real 460 px dialog
//   <ShortcutsSheet width={1120} scale={2.6}
//     groupReveal={[p0, p1, p2, p3]} highlightCompose={p} />  // film-size sheet over the app
//
// Props:
//   width            rendered dialog width in px (default 460 * scale = the real proportions)
//   scale            multiplies type, padding, gaps, keycaps and radii (default 1 = real dialog)
//   keyColumn        width of the keycap column in px (default 86 * scale = real proportions)
//   groupReveal      4 progress values 0..1 (Navigate, Triage, Message, Snooze picker) for the
//                    groups landing in sequence; omitted = all visible
//   highlightCompose 0..1 accent wash + ring on the "c — Compose" row (the join into Compose)
//   closeFocused     draw the 2 px focus ring around the close X (as in the reference capture)
//   style            wrapper overrides
import React from 'react';
import { clamp, fonts, mix } from '../../../kit';
import { AppIcon } from './icons';

export type ShortcutGroup = { title: string; items: [string, string][] };

/** macOS label (⌘↵) for the Send shortcut, matching the film's brief and the reply composer. */
export const SEND_SHORTCUT_LABEL = '⌘↵';

export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: 'Navigate',
    items: [
      ['j / k', 'Next / previous conversation'],
      ['Enter / o', 'Open the selected conversation'],
      ['?', 'Show keyboard shortcuts'],
    ],
  },
  {
    title: 'Triage',
    items: [
      ['e', 'Settle'],
      ['s / b', 'Snooze'],
      ['z', 'Undo the last settle or snooze'],
      ['v', 'Restore from Trash'],
    ],
  },
  {
    title: 'Message',
    items: [
      ['r', 'Reply'],
      ['a', 'Reply all'],
      ['f', 'Forward'],
      ['c', 'Compose'],
      [SEND_SHORTCUT_LABEL, 'Send'],
      ['#', 'Move to Trash'],
      ['Shift+U', 'Mark unread'],
    ],
  },
  {
    title: 'Snooze picker',
    items: [
      ['1–3', 'Choose a preset'],
      ['Esc', 'Cancel'],
    ],
  },
];

export const ShortcutsSheet: React.FC<{
  width?: number;
  scale?: number;
  keyColumn?: number;
  groupReveal?: number[];
  highlightCompose?: number;
  closeFocused?: boolean;
  style?: React.CSSProperties;
}> = ({ width, scale = 1, keyColumn, groupReveal = [1, 1, 1, 1], highlightCompose = 0, closeFocused = true, style }) => {
  const s = scale;
  const w = width ?? 460 * s;
  const kc = keyColumn ?? 86 * s;
  const hc = clamp(highlightCompose);
  return (
    <div
      style={{
        width: w,
        padding: 12 * s,
        boxSizing: 'border-box',
        border: `1px solid #e4e6e0`,
        borderRadius: 12 * s,
        background: '#ffffff',
        color: '#242722',
        boxShadow: '0 16px 56px rgba(0, 0, 0, 0.33)',
        fontFamily: fonts.inter,
        ...style,
      }}
    >
      <header style={{ display: 'flex', alignItems: 'center', gap: 8 * s }}>
        <h2 style={{ flex: 1, margin: 0, fontSize: 15 * s, fontWeight: 700, lineHeight: 1.15, letterSpacing: '-0.01em' }}>Keyboard shortcuts</h2>
        <span
          style={{
            width: 20 * s,
            height: 20 * s,
            boxSizing: 'border-box',
            display: 'grid',
            placeItems: 'center',
            flex: 'none',
            borderRadius: 5 * s,
            outline: closeFocused ? `${2 * s}px solid #242722` : undefined,
            outlineOffset: 0,
          }}
        >
          <AppIcon name="x" size={14 * s} stroke={2} color="#242722" />
        </span>
      </header>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: `${10 * s}px ${20 * s}px`,
          marginTop: 8 * s,
        }}
      >
        {SHORTCUT_GROUPS.map((group, gi) => {
          const p = clamp(groupReveal[gi] ?? 1);
          return (
            <section
              key={group.title}
              style={{
                opacity: clamp(p * 1.6),
                transform: `translateY(${mix(p, 16 * s, 0)}px) scale(${mix(p, 0.97, 1)})`,
                transformOrigin: '50% 0%',
              }}
            >
              <h3
                style={{
                  margin: `0 0 ${4 * s}px`,
                  color: '#666b63',
                  fontSize: 11 * s,
                  fontWeight: 600,
                  lineHeight: 1.15,
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                }}
              >
                {group.title}
              </h3>
              <dl style={{ margin: 0 }}>
                {group.items.map(([keys, label]) => {
                  const isCompose = group.title === 'Message' && label === 'Compose';
                  return (
                    <div
                      key={keys}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: `${kc}px minmax(0, 1fr)`,
                        alignItems: 'baseline',
                        gap: 8 * s,
                        padding: `${2 * s}px 0`,
                        ...(isCompose && hc > 0
                          ? {
                              background: `rgba(232, 240, 254, ${hc})`,
                              borderRadius: 6 * s,
                              boxShadow: `0 0 0 ${1.5 * s}px rgba(26, 115, 232, ${0.9 * hc})`,
                              margin: `0 ${-6 * s}px`,
                              paddingLeft: 6 * s,
                              paddingRight: 6 * s,
                            }
                          : null),
                      }}
                    >
                      <dt style={{ margin: 0 }}>
                        <kbd
                          style={{
                            display: 'inline-block',
                            minWidth: 22 * s,
                            padding: `${1.5 * s}px ${5 * s}px`,
                            boxSizing: 'border-box',
                            border: `1px solid ${isCompose && hc > 0 ? `rgba(26, 115, 232, ${hc})` : '#e4e6e0'}`,
                            borderRadius: 4 * s,
                            color: isCompose && hc > 0 ? `rgb(${Math.round(mix(hc, 102, 26))}, ${Math.round(mix(hc, 107, 115))}, ${Math.round(mix(hc, 99, 232))})` : '#666b63',
                            fontFamily: fonts.inter,
                            fontSize: 11 * s,
                            fontWeight: 400,
                            lineHeight: 1.15,
                            textAlign: 'center',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {keys}
                        </kbd>
                      </dt>
                      <dd
                        style={{
                          margin: 0,
                          color: '#242722',
                          fontSize: 12 * s,
                          fontWeight: isCompose && hc > 0 ? 520 : 400,
                          lineHeight: 1.2,
                        }}
                      >
                        {label}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </section>
          );
        })}
      </div>
    </div>
  );
};
