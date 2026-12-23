// The Folders drawer that opens above the sidebar footer (230×420 logical px, radius 9, surface
// panel): folders Inbox…All Mail, a Labels section, and a sticky Triage section with counts.
// It sits at bottom 55 px from the sidebar bottom; the folder list clips/scrolls under the sticky
// Triage group exactly like the real 900×670 drawer.
//
// Usage (inside a position: relative sidebar):
//   <FolderDrawer active="inbox" counts={{ waiting: 3, snoozed: 2, settled: 8 }} />
//   <FolderDrawer style={{ transform: 'translateY(8px)', opacity: 0.9 }} />  // optional unfold
// `labels` defaults to Receipts (#7627bb, count 1); pass [] to hide user labels.
import React from 'react';
import { fonts } from '../../../kit';
import { AppIcon, type AppIconName } from './icons';
import { SIDE } from './tokens';

export type FolderCounts = Partial<
  Record<'inbox' | 'starred' | 'snoozed' | 'important' | 'social' | 'promotions' | 'updates' | 'forums' | 'drafts' | 'sent' | 'spam' | 'trash' | 'all' | 'waiting' | 'settled' | 'receipts', number>
>;

type FolderItem = { key: string; label: string; icon: AppIconName };

const FOLDERS: FolderItem[] = [
  { key: 'inbox', label: 'Inbox', icon: 'inbox' },
  { key: 'starred', label: 'Starred', icon: 'star' },
  { key: 'snoozed', label: 'Snoozed', icon: 'alarmClock' },
  { key: 'important', label: 'Important', icon: 'flag' },
  { key: 'social', label: 'Social', icon: 'users' },
  { key: 'promotions', label: 'Promotions', icon: 'megaphone' },
  { key: 'updates', label: 'Updates', icon: 'info' },
  { key: 'forums', label: 'Forums', icon: 'messagesSquare' },
  { key: 'drafts', label: 'Drafts', icon: 'compose' },
  { key: 'sent', label: 'Sent', icon: 'send' },
  { key: 'spam', label: 'Spam', icon: 'spam' },
  { key: 'trash', label: 'Trash', icon: 'trash' },
  { key: 'all', label: 'All Mail', icon: 'mail' },
];

const TRIAGE: FolderItem[] = [
  { key: 'waiting', label: 'Waiting', icon: 'send' },
  { key: 'snoozed', label: 'Snoozed', icon: 'alarmClock' },
  { key: 'settled', label: 'Settled', icon: 'check' },
];

const Item: React.FC<{ item: FolderItem; active?: boolean; count?: number }> = ({ item, active, count }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 7,
      minHeight: 30,
      padding: '0 7px',
      borderRadius: 6,
      background: active ? SIDE.active : 'transparent',
      color: active ? SIDE.ink : SIDE.inkSoft,
      fontSize: 12,
      boxSizing: 'border-box',
    }}
  >
    <AppIcon name={item.icon} size={15} color={active ? SIDE.ink : SIDE.muted} />
    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.label}</span>
    {count !== undefined && (
      <small style={{ marginLeft: 'auto', fontSize: 10, fontWeight: 450, color: SIDE.inkSoft, fontVariantNumeric: 'tabular-nums' }}>{count}</small>
    )}
  </div>
);

export const FolderDrawer: React.FC<{
  active?: string;
  counts?: FolderCounts;
  labels?: { name: string; color?: string; count?: number }[];
  width?: number;
  height?: number;
  style?: React.CSSProperties;
}> = ({ active = 'inbox', counts = { waiting: 3, snoozed: 2, settled: 8 }, labels = [{ name: 'Receipts', color: '#7627bb', count: 1 }], width = 230, height = 420, style }) => (
  <div
    style={{
      position: 'absolute',
      left: 0,
      bottom: 55,
      width,
      height,
      padding: 5,
      boxSizing: 'border-box',
      border: `1px solid ${SIDE.line}`,
      borderRadius: 9,
      background: SIDE.surface,
      boxShadow: '0 8px 30px rgba(0,0,0,0.45)',
      color: SIDE.inkSoft,
      fontFamily: fonts.inter,
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
      ...style,
    }}
  >
    {/* scrolling folder list (clips below the fold under the sticky Triage group) */}
    <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      {FOLDERS.map((f) => (
        <Item key={f.key} item={f} active={active === f.key} />
      ))}
      <div style={{ marginTop: 5, paddingTop: 5, borderTop: `1px solid ${SIDE.line}` }}>
        <p style={{ margin: '2px 7px 3px', fontSize: 11, color: SIDE.muted }}>Labels</p>
        {labels.map((label) => (
          <div key={label.name} style={{ display: 'flex', alignItems: 'center', gap: 7, minHeight: 30, padding: '0 7px', fontSize: 12 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', margin: '0 3px', background: label.color ?? SIDE.lineStrong, flex: 'none' }} />
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label.name}</span>
            {label.count !== undefined && <small style={{ marginLeft: 'auto', fontSize: 10, color: SIDE.inkSoft }}>{label.count}</small>}
            <span style={{ width: 30, height: 30, display: 'grid', placeItems: 'center', color: SIDE.muted, flex: 'none' }}>
              <AppIcon name="x" size={13} color={SIDE.muted} />
            </span>
          </div>
        ))}
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, minHeight: 30, padding: '0 7px', fontSize: 12 }}>
          <AppIcon name="plus" size={15} color={SIDE.muted} />
          <span>New label</span>
        </div>
      </div>
    </div>
    {/* sticky Triage group */}
    <div style={{ flex: 'none', marginTop: 5, paddingTop: 0, paddingBottom: 3, borderTop: `1px solid ${SIDE.line}`, background: SIDE.surface }}>
      <p style={{ margin: '7px 7px 3px', fontSize: 11, color: SIDE.muted }}>Triage</p>
      {TRIAGE.map((t) => (
        <Item key={t.key} item={t} active={active === t.key} count={counts[t.key as keyof FolderCounts] ?? 0} />
      ))}
    </div>
  </div>
);
