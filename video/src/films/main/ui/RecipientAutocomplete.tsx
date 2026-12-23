// Recipient autocomplete (`.recipientAutocomplete` + `.recipientSuggestions`): the composer's
// To field with the suggestion listbox anchored 2 px under the input, matching the real Mailsy
// renderer (src/renderer/src/components/RecipientAutocompleteInput.tsx + main.css):
//   input   2 px inset rgb(118,118,118) border, 8 px padding, 16 px Inter, 39 px tall, #fff on
//           #000 text; focused shows the UA 1 px dark outline; caret drawn as a 1 px bar.
//   list    1 px #dadce0 border, radius 8, padding 4, shadow 0 4px 12px rgb(60 64 67 / 18%),
//           max-height 240, z-index 20, 2 px below the input, same width as the input column.
//   row     grid, gap 1, padding 7px 8px, radius 4; name 13 px / 500 ink, email 12 px / 400
//           #5f6368; active row #e8f0fe (44 px tall, two options → 98 px list).
//
// Usage:
//   <RecipientAutocomplete value="ada" suggestions={SUGGESTIONS} openP={0.8} active={0}
//     activeP={0.9} focused caretP={0.7} />
// Props:
//   value        input text (shown with white-space: pre; a trailing comma-space stays visible)
//   suggestions  rows to show: { name, email } (Ada Lovelace / ada@example.com, …)
//   openP        0..1 list unfold progress (clip from the top edge + small rise; 0 hides it)
//   active       highlighted row index (-1 for none)
//   activeP      0..1 arrival of the #e8f0fe highlight on the active row
//   focused      draw the UA dark focus outline on the input
//   caretP       0..1 caret visibility (blink); the caret sits after the text
//   style        wrapper style (width comes from the composer row's 1fr column)
import React from 'react';
import { clamp, fonts, mix } from '../../../kit';
import { WORLD } from '../world';

export type RecipientSuggestion = { name: string; email: string };

const LIST_H = 98; // 4 + 43.75 + 43.75 + 4 + 2 px border (measured 2 options → 98 px)

export const RecipientAutocomplete: React.FC<{
  value: string;
  suggestions: RecipientSuggestion[];
  openP?: number;
  active?: number;
  activeP?: number;
  focused?: boolean;
  caretP?: number;
  style?: React.CSSProperties;
}> = ({ value, suggestions, openP = 0, active = -1, activeP = 1, focused = false, caretP = 1, style }) => {
  const open = openP > 0.001 && suggestions.length > 0;
  return (
    <div style={{ position: 'relative', minWidth: 0, ...style }}>
      <div
        style={{
          position: 'relative',
          height: 39,
          boxSizing: 'border-box',
          padding: '0 8px',
          display: 'flex',
          alignItems: 'center',
          border: '2px inset rgb(118, 118, 118)',
          borderRadius: 0,
          background: '#ffffff',
          color: '#000000',
          fontFamily: fonts.inter,
          fontSize: 16,
          fontWeight: 400,
          lineHeight: 1.2,
          whiteSpace: 'pre',
          overflow: 'hidden',
          boxShadow: focused ? '0 0 0 1px rgb(16, 16, 16)' : undefined,
        }}
      >
        <span style={{ whiteSpace: 'pre' }}>{value}</span>
        <span
          style={{
            display: 'inline-block',
            width: 1,
            height: 18,
            marginLeft: 1,
            background: '#000000',
            opacity: focused ? clamp(caretP) : 0,
            flex: 'none',
          }}
        />
      </div>

      {open && (
        <ul
          style={{
            position: 'absolute',
            top: 'calc(100% + 2px)',
            left: 0,
            right: 0,
            zIndex: 20,
            height: LIST_H,
            margin: 0,
            padding: 4,
            boxSizing: 'border-box',
            listStyle: 'none',
            border: '1px solid #dadce0',
            borderRadius: 8,
            background: '#ffffff',
            boxShadow: '0 4px 12px rgb(60 64 67 / 18%)',
            opacity: clamp(openP * 2.4),
            clipPath: `inset(0 0 ${(1 - clamp(openP)) * 100}% 0 round 8px)`,
            transform: `translateY(${mix(clamp(openP), -5, 0)}px)`,
            overflow: 'hidden',
          }}
        >
          {suggestions.map((s, i) => (
            <li
              key={s.email}
              style={{
                position: 'relative',
                display: 'grid',
                gap: 1,
                padding: '7px 8px',
                borderRadius: 4,
                boxSizing: 'border-box',
              }}
            >
              {i === active && (
                <span
                  style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: 4,
                    background: WORLD.accentSoft,
                    opacity: clamp(activeP),
                  }}
                />
              )}
              <span
                style={{
                  position: 'relative',
                  overflow: 'hidden',
                  fontSize: 13,
                  fontWeight: 500,
                  lineHeight: 1.15,
                  color: WORLD.ink,
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {s.name || s.email}
              </span>
              {s.name && (
                <span
                  style={{
                    position: 'relative',
                    overflow: 'hidden',
                    fontSize: 12,
                    fontWeight: 400,
                    lineHeight: 1.15,
                    color: WORLD.muted,
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {s.email}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
