// The white reader thread card (577 px wide at the 900×670 window, padding 27, radius 22):
// subject title, Snooze pill + three reader tool groups (Reply/Reply all/Forward, Read/Star/
// Settle, Labels/More), and the thread messages with avatar, sender, time, recipients and body.
//
// Usage:
//   <ReaderStage><ReaderThreadCard title="Deploy window" messages={messages} toolFocus="reply" /></ReaderStage>
//   <ReaderThreadCard title=… messages=… footer={<ReplyComposer />} /> // keyboard/compose acts can
//   append their composer below the thread; `messages[i].expanded` controls which bodies show
//   (default: only the latest message is expanded, like the real reader).
// Props: width/minHeight (logical px), toolFocus, starred, footer, style.
import React from 'react';
import { fonts } from '../../../kit';
import { WORLD } from '../world';
import { AppIcon, type AppIconName } from './icons';
import { APP } from './tokens';

export type ReaderMessage = {
  id: string;
  who: string;
  email?: string;
  initials?: string;
  time?: string;
  summary?: string;
  recipients?: string;
  body?: React.ReactNode;
  expanded?: boolean;
  avatarBg?: string;
  avatarInk?: string;
};

export type ReaderToolFocus =
  | 'snooze'
  | 'reply'
  | 'replyAll'
  | 'forward'
  | 'mailOpen'
  | 'star'
  | 'settle'
  | 'tag'
  | 'more'
  | null;

/** Centred 577 px reader stage with the real 24 px pane padding and 22.9 px top offset at 900×670. */
export const ReaderStage: React.FC<{
  children: React.ReactNode;
  width?: number;
  top?: number;
  style?: React.CSSProperties;
}> = ({ children, width = APP.readerStageW, top = APP.readerTop, style }) => (
  <div
    style={{
      width: '100%',
      boxSizing: 'border-box',
      padding: `${top}px ${APP.readerPad}px ${APP.readerPad}px`,
      display: 'flex',
      justifyContent: 'center',
      ...style,
    }}
  >
    <div style={{ width, maxWidth: '100%' }}>{children}</div>
  </div>
);

const Tool: React.FC<{ icon: AppIconName; focused?: boolean; color?: string }> = ({
  icon,
  focused,
  color = WORLD.inkSoft,
}) => (
  <span
    style={{
      position: 'relative',
      width: 30,
      height: 30,
      display: 'grid',
      placeItems: 'center',
      borderRadius: 7,
      background: focused ? WORLD.active : 'transparent',
      color: focused ? WORLD.ink : color,
      flex: 'none',
    }}
  >
    <AppIcon name={icon} size={17} stroke={1.75} color={focused ? WORLD.ink : color} />
  </span>
);

const ToolGroup: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div
    style={{
      display: 'flex',
      gap: 2,
      padding: 2,
      border: `1px solid ${WORLD.line}`,
      borderRadius: 10,
      background: '#f7f7f5',
      boxSizing: 'border-box',
    }}
  >
    {children}
  </div>
);

export const ReaderThreadCard: React.FC<{
  title: string;
  messages: ReaderMessage[];
  toolFocus?: ReaderToolFocus;
  starred?: boolean;
  width?: number;
  minHeight?: number;
  footer?: React.ReactNode;
  style?: React.CSSProperties;
}> = ({
  title,
  messages,
  toolFocus = null,
  starred = false,
  width = APP.readerStageW,
  minHeight = APP.readerMinH,
  footer,
  style,
}) => (
  <div
    style={{
      width,
      maxWidth: '100%',
      minHeight,
      padding: APP.readerPadX,
      boxSizing: 'border-box',
      border: `1px solid ${WORLD.line}`,
      borderRadius: APP.readerRadius,
      background: WORLD.paper,
      color: WORLD.ink,
      boxShadow: '0 2px 4px #252c1c08, 0 16px 44px #252c1c0c',
      fontFamily: fonts.inter,
      display: 'flex',
      flexDirection: 'column',
      ...style,
    }}
  >
    {/* header: title + snooze pill + tool groups (wraps under the title at 577 px) */}
    <div
      style={{
        position: 'relative',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px 18px',
        paddingBottom: 21,
        borderBottom: `1px solid ${WORLD.line}`,
      }}
    >
      <h2
        style={{
          flex: '1 1 208px',
          margin: 0,
          fontSize: 23,
          fontWeight: 700,
          lineHeight: 1.13,
          letterSpacing: '-0.035em',
          color: WORLD.ink,
          overflowWrap: 'anywhere',
        }}
      >
        {title}
      </h2>
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, maxWidth: '100%' }}>
        <span style={{ position: 'relative', display: 'inline-flex', flex: 'none' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              minHeight: 34,
              padding: '0 12px',
              boxSizing: 'border-box',
              border: '1px solid #e7d3bb',
              borderRadius: 999,
              background: '#fbf3e8',
              color: '#955a19',
              fontSize: 12,
              fontWeight: 500,
              whiteSpace: 'nowrap',
            }}
          >
            <AppIcon name="alarmClock" size={15} stroke={1.8} color="#955a19" />
            Snooze
          </span>
        </span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          <ToolGroup>
            <Tool icon="reply" focused={toolFocus === 'reply'} />
            <Tool icon="replyAll" focused={toolFocus === 'replyAll'} />
            <Tool icon="forward" focused={toolFocus === 'forward'} />
          </ToolGroup>
          <ToolGroup>
            <Tool icon="mailOpen" focused={toolFocus === 'mailOpen'} />
            <Tool
              icon="star"
              focused={toolFocus === 'star'}
              color={starred ? WORLD.warnInk : WORLD.inkSoft}
            />
            <Tool
              icon="check"
              focused={toolFocus === 'settle'}
              color={WORLD.send}
            />
          </ToolGroup>
          <ToolGroup>
            <Tool icon="tag" focused={toolFocus === 'tag'} />
            <Tool icon="ellipsis" focused={toolFocus === 'more'} />
          </ToolGroup>
        </div>
      </div>
    </div>

    {/* messages */}
    <div style={{ display: 'flex', flexDirection: 'column', marginTop: 10 }}>
      {messages.map((m, i) => {
        const latest = i === messages.length - 1;
        const expanded = m.expanded ?? latest;
        const initials = m.initials ?? m.who.split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
        return (
          <div
            key={m.id}
            style={{
              borderTop: i > 0 ? `1px solid ${WORLD.line}` : undefined,
              marginTop: latest ? 8 : 0,
            }}
          >
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'auto auto minmax(0, 1fr) auto auto',
                alignItems: 'center',
                gap: 8,
                width: '100%',
                padding: '8px 4px',
                boxSizing: 'border-box',
                borderRadius: 7,
                fontSize: 13,
                color: WORLD.ink,
              }}
            >
              <span
                style={{
                  width: 29,
                  height: 29,
                  borderRadius: '50%',
                  background: m.avatarBg ?? '#e5ede1',
                  color: m.avatarInk ?? '#355943',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: '0.02em',
                  flex: 'none',
                }}
              >
                {initials}
              </span>
              <span style={{ fontSize: 13, fontWeight: 600, color: WORLD.ink, whiteSpace: 'nowrap' }}>{m.who}</span>
              <span
                style={{
                  fontSize: 13,
                  color: WORLD.muted,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  minWidth: 0,
                }}
              >
                {m.summary ?? m.email}
              </span>
              <span style={{ fontSize: 12, color: WORLD.muted, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{m.time}</span>
              <AppIcon
                name="chevronDown"
                size={14}
                color={WORLD.muted}
                style={{ transform: `rotate(${expanded ? 180 : 0}deg)` }}
              />
            </div>
            {expanded && (
              <div style={{ padding: '2px 4px 16px' }}>
                {m.recipients && <div style={{ fontSize: 12, color: WORLD.muted, marginBottom: 18 }}>{m.recipients}</div>}
                <div style={{ fontSize: 14, lineHeight: 1.6, color: '#242722' }}>{m.body}</div>
              </div>
            )}
          </div>
        );
      })}
    </div>

    {footer}
  </div>
);
