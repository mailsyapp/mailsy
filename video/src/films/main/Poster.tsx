// The poster frame, built for real: Mailsy's triage inbox on the world ground.
//
// Dark monochrome sidebar (Open / Waiting / Snoozed / Settled with counts, demo cast only) beside
// the white reading pane with "Deploy window" open. The line sits on the ground above the window.
// It is the settled state of the cold open (T.poster: 150–240, poster frame 180) and is registered
// as its own composition `poster` (90 f = 1.5 s) so it can be rendered and judged alone.
// Everything moves on an idle (slow push + drift, breathing unread dot); never a frozen frame.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { fonts, Ground, Icon, live } from '../../kit';
import { WORLD } from './world';

const LINE = 'Your inbox, sorted by what it means.';

const SIDEBAR_W = 482;
const WIN = { x: 154, y: 186, w: 1612, h: 806 };

type Row = {
  subject: string;
  from: string;
  snippet: string;
  date: string;
  unread?: boolean;
  selected?: boolean;
};

type Section = { name: string; count: number; icon: string; rows: Row[] };

// Demo cast only: Ada Lovelace, Alan Turing, Grace Hopper, Morgan Vale, Ivy Everett — all @example.com.
const OPEN: Section = {
  name: 'Open',
  count: 12,
  icon: 'Circle',
  rows: [
    { subject: 'Deploy window', from: 'Alan Turing', snippet: 'Thursday works. Locking it in.', date: '9:00 AM', unread: true, selected: true },
    { subject: 'Launch checklist', from: 'Ada Lovelace', snippet: 'Final review of the launch checklist before Friday.', date: 'Mon', unread: true },
    { subject: 'Q3 budget draft', from: 'Grace Hopper', snippet: 'Attached is the draft budget for Q3 planning.', date: 'Mon' },
  ],
};

const BOTTOM: Section[] = [
  {
    name: 'Waiting',
    count: 3,
    icon: 'Send',
    rows: [{ subject: 'Budget approval needed by Friday', from: 'Morgan Vale', snippet: 'The Q3 numbers need your sign-off.', date: 'Fri' }],
  },
  {
    name: 'Snoozed',
    count: 2,
    icon: 'AlarmClock',
    rows: [{ subject: 'Weekend meetup photos', from: 'Ivy Everett', snippet: 'Added the shots from Saturday, take a look.', date: 'Tue 9:00 AM' }],
  },
  {
    name: 'Settled',
    count: 8,
    icon: 'Check',
    rows: [{ subject: 'Standup notes', from: 'Ada Lovelace', snippet: 'Agenda for Friday plus the release hour.', date: 'Sun' }],
  },
];

const RowView: React.FC<{ row: Row; pulse: number }> = ({ row, pulse }) => {
  const s = WORLD.side;
  const unread = !!row.unread;
  return (
    <div
      style={{
        position: 'relative',
        height: 70,
        padding: '0 12px 0 21px',
        borderRadius: 8,
        background: row.selected ? s.active : 'transparent',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: 1,
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}
    >
      {unread && (
        <span
          style={{
            position: 'absolute',
            left: 7,
            top: 31,
            width: 6,
            height: 6,
            borderRadius: 3,
            background: row.selected ? s.ink : s.inkSoft,
            opacity: row.selected ? pulse : 1,
          }}
        />
      )}
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
        <span
          style={{
            flex: 1,
            minWidth: 0,
            fontSize: 23,
            lineHeight: 1.16,
            fontWeight: unread ? 600 : 450,
            color: unread ? s.ink : s.inkSoft,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            letterSpacing: '-0.005em',
          }}
        >
          {row.subject}
        </span>
        <span style={{ flex: 'none', fontSize: 17, lineHeight: 1.16, color: s.muted, fontVariantNumeric: 'tabular-nums' }}>{row.date}</span>
      </div>
      <span style={{ fontSize: 18, lineHeight: 1.18, color: row.selected ? s.inkSoft : s.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {row.from}
      </span>
      <span style={{ fontSize: 18, lineHeight: 1.18, color: s.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{row.snippet}</span>
    </div>
  );
};

const SectionView: React.FC<{ section: Section; pulse: number }> = ({ section, pulse }) => {
  const s = WORLD.side;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <div style={{ height: 36, display: 'flex', alignItems: 'center', gap: 8, padding: '0 8px', color: s.inkSoft }}>
        <Icon name="ChevronDown" size={16} color={s.muted} stroke={2} />
        <Icon name={section.icon} size={17} color={s.muted} stroke={2} />
        <span style={{ flex: 1, fontSize: 22, fontWeight: 600, letterSpacing: '-0.005em' }}>{section.name}</span>
        <span style={{ fontSize: 20, fontWeight: 450, color: s.muted, fontVariantNumeric: 'tabular-nums' }}>{section.count}</span>
      </div>
      {section.rows.map((row) => (
        <RowView key={row.subject} row={row} pulse={pulse} />
      ))}
    </div>
  );
};

const Sidebar: React.FC<{ pulse: number }> = ({ pulse }) => {
  const s = WORLD.side;
  return (
    <div style={{ width: SIDEBAR_W, height: '100%', background: s.bg, color: s.ink, display: 'flex', flexDirection: 'column', flex: 'none', borderRight: `1px solid ${s.line}` }}>
      {/* header: search, refresh, compose */}
      <div style={{ height: 76, flex: 'none', padding: '0 16px', display: 'flex', alignItems: 'center', gap: 10, borderBottom: `1px solid ${s.line}`, boxSizing: 'border-box' }}>
        <div style={{ flex: 1, height: 46, minWidth: 0, display: 'flex', alignItems: 'center', gap: 10, padding: '0 14px', borderRadius: 10, background: s.lineSoft, border: `1px solid ${s.line}`, boxSizing: 'border-box' }}>
          <Icon name="Search" size={20} color={s.muted} stroke={1.9} />
          <span style={{ fontSize: 22, color: s.muted, whiteSpace: 'nowrap' }}>Search emails…</span>
        </div>
        <div style={{ width: 40, height: 40, flex: 'none', display: 'grid', placeItems: 'center', borderRadius: 8 }}>
          <Icon name="RefreshCw" size={20} color={s.muted} stroke={1.9} />
        </div>
        <div style={{ width: 46, height: 46, flex: 'none', display: 'grid', placeItems: 'center', borderRadius: 10, background: s.ink, color: s.bg }}>
          <Icon name="SquarePen" size={22} color={s.bg} stroke={2} />
        </div>
      </div>

      {/* scroll: Open on top, Waiting / Snoozed / Settled pinned above the footer */}
      <div style={{ flex: 1, minHeight: 0, padding: '14px 14px 10px', display: 'flex', flexDirection: 'column', boxSizing: 'border-box' }}>
        <SectionView section={OPEN} pulse={pulse} />
        <div style={{ flex: 1 }} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {BOTTOM.map((sec) => (
            <SectionView key={sec.name} section={sec} pulse={pulse} />
          ))}
        </div>
      </div>

      {/* footer: Folders, Sign out */}
      <div style={{ height: 52, flex: 'none', padding: '0 22px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: `1px solid ${s.line}`, color: s.muted, fontSize: 20, boxSizing: 'border-box' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Icon name="Folder" size={18} color={s.muted} stroke={1.9} />
          Folders
          <Icon name="ChevronDown" size={14} color={s.muted} stroke={2} />
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Icon name="LogOut" size={18} color={s.muted} stroke={1.9} />
          Sign out
        </span>
      </div>
    </div>
  );
};

const ToolButton: React.FC<{ icon: string; label: string; focused?: boolean }> = ({ icon, label, focused }) => (
  <div
    style={{
      height: 44,
      padding: '0 14px',
      display: 'inline-flex',
      alignItems: 'center',
      gap: 7,
      borderRadius: 8,
      background: WORLD.fill,
      border: `1px solid ${focused ? WORLD.accent : WORLD.line}`,
      boxShadow: focused ? `0 0 0 2px ${WORLD.accentSoft}` : undefined,
      color: focused ? WORLD.accent : WORLD.inkSoft,
      fontSize: 20,
      fontWeight: 500,
      whiteSpace: 'nowrap',
    }}
  >
    <Icon name={icon} size={19} color={focused ? WORLD.accent : WORLD.inkSoft} stroke={1.9} />
    {label}
  </div>
);

const Message: React.FC<{ who: string; meta: string; children: React.ReactNode }> = ({ who, meta, children }) => (
  <div style={{ background: WORLD.fill, border: `1px solid ${WORLD.lineSoft}`, borderRadius: 12, padding: '18px 24px 20px' }}>
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
      <span style={{ fontSize: 21, fontWeight: 600, color: WORLD.ink }}>{who}</span>
      <span style={{ fontSize: 19, color: WORLD.muted }}>{meta}</span>
    </div>
    <div style={{ marginTop: 8, fontSize: 28, lineHeight: 1.45, color: WORLD.ink, letterSpacing: '-0.008em' }}>{children}</div>
  </div>
);

const Reader: React.FC = () => (
  <div style={{ flex: 1, minWidth: 0, padding: 28, background: WORLD.ground, boxSizing: 'border-box', display: 'flex' }}>
    <div
      style={{
        flex: 1,
        minWidth: 0,
        background: WORLD.paper,
        border: `1px solid ${WORLD.line}`,
        borderRadius: WORLD.radius.reader,
        boxShadow: '0 2px 4px #252c1c08, 0 16px 44px #252c1c0c',
        padding: '34px 40px 30px',
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
      }}
    >
      {/* header */}
      <div style={{ paddingBottom: 20, borderBottom: `1px solid ${WORLD.line}` }}>
        <div style={{ fontSize: 44, fontWeight: 600, letterSpacing: '-0.022em', lineHeight: 1.1, color: WORLD.ink }}>Deploy window</div>
        <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 44, height: 44, borderRadius: 22, background: WORLD.tooltip, color: '#fff', display: 'grid', placeItems: 'center', fontSize: 17, fontWeight: 600, flex: 'none' }}>
            AT
          </div>
          <span style={{ fontSize: 24, fontWeight: 600, color: WORLD.ink }}>Alan Turing</span>
          <span style={{ fontSize: 20, color: WORLD.muted }}>alan@example.com</span>
          <span style={{ flex: 1 }} />
          <span style={{ fontSize: 20, color: WORLD.muted, fontVariantNumeric: 'tabular-nums' }}>Sun, 11 Oct · 9:00 AM</span>
        </div>
      </div>

      {/* thread */}
      <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Message who="Alan Turing" meta="to me">
          Can we move the deploy window to Thursday? The <span style={{ color: WORLD.accent, textDecoration: 'underline', textDecorationColor: WORLD.accent, textUnderlineOffset: 3 }}>release checklist</span> is signed off and the rollback plan is in place.
        </Message>
        <Message who="You" meta="me@example.com">
          Thursday works. Locking it in.
        </Message>
      </div>

      <div style={{ flex: 1 }} />

      {/* reader toolbar: Reply carries keyboard focus */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <ToolButton icon="Reply" label="Reply" focused />
        <ToolButton icon="ReplyAll" label="Reply all" />
        <ToolButton icon="Forward" label="Forward" />
        <ToolButton icon="MailOpen" label="Mark unread" />
        <ToolButton icon="Archive" label="Archive" />
        <ToolButton icon="Trash2" label="Delete" />
        <ToolButton icon="Clock" label="Snooze" />
      </div>
    </div>
  </div>
);

export const Poster: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const idle = live(f, { fps, drift: 1.4, push: 0.006, roll: 0, seed: 7 });
  const pulse = 0.82 + 0.18 * Math.sin((2 * Math.PI * f) / (fps * 1.6));
  return (
    <Ground color={WORLD.ground}>
      <AbsoluteFill style={{ fontFamily: fonts.inter, color: WORLD.ink }}>
        <div style={{ position: 'absolute', inset: 0, transform: `translate3d(${idle.x}px, ${idle.y}px, 0) scale(${idle.scale})`, transformOrigin: '50% 55%' }}>
          {/* the line sits on the ground, 8 % clear of every edge */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 88,
              textAlign: 'center',
              fontSize: 60,
              fontWeight: 520,
              letterSpacing: '-0.018em',
              lineHeight: 1.15,
              color: WORLD.ink,
              whiteSpace: 'nowrap',
            }}
          >
            {LINE}
          </div>

          {/* the app window: dark monochrome sidebar + white reading pane */}
          <div
            style={{
              position: 'absolute',
              left: WIN.x,
              top: WIN.y,
              width: WIN.w,
              height: WIN.h,
              display: 'flex',
              borderRadius: WORLD.radius.reader,
              overflow: 'hidden',
              border: `1px solid ${WORLD.line}`,
              boxShadow: `0 0 0 1px rgba(255,255,255,0.65) inset, ${WORLD.shadow}`,
              background: WORLD.paper,
            }}
          >
            <Sidebar pulse={pulse} />
            <Reader />
          </div>
        </div>
      </AbsoluteFill>
    </Ground>
  );
};

/** `poster` composition length: 90 frames = 1.5 s (the poster hold in the cold open). */
export const posterDuration = 90;
