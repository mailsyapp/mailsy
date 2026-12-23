// The Mailsy sidebar (275 logical px wide at the 900×670 app window): search header with Refresh
// and Compose, triage sections with counts and two-line rows (Open at top, Waiting / Snoozed /
// Settled pinned above the footer), and the Folders / Sign out footer.
//
// Usage:
//   const sections = [{ id:'open', name:'Open', count:12, icon:'circle', rows:[...] }, …];
//   <Sidebar sections={sections} />
//   <Sidebar sections={sections} scrollY={120} folderDrawer={<FolderDrawer />} />
//   <Sidebar sections={sections} scrollOverlay={<FlyingRow … />} /> // scrolled coordinate overlay
// General props: width/height (logical px), sections (rows are ListRowData; `y`, `countRoll`,
// `rowStyle`, `hideHeader`, `hideRows` choreograph transitions), scrollY, foldersOpen, folderDrawer,
// query, searchFocused, scrollOverlay, children (unscrolled overlay), style.
// `sidebarLayout(sections, height, width)` returns each section's y and each row's box so an act can
// fly a row from one slot to another without guessing layout.
import React from 'react';
import { fonts } from '../../../kit';
import { AppIcon, type AppIconName } from './icons';
import { ListRow, type ListRowData } from './ListRow';
import { APP, SIDE } from './tokens';

export type SidebarSection = {
  id: string;
  name: string;
  count: number;
  icon: AppIconName;
  rows: ListRowData[];
  collapsed?: boolean;
  /** Explicit section y in sidebar logical px (overrides the auto layout). */
  y?: number;
  /** Whole-digit count roll: shows `from` -> `count` as `p` goes 0..1. */
  countRoll?: { from: number; p: number };
  headerStyle?: React.CSSProperties;
  headerOpacity?: number;
  style?: React.CSSProperties;
  rowStyle?: (row: ListRowData, index: number) => React.CSSProperties;
  rowFocused?: boolean;
  hideHeader?: boolean;
  hideRows?: boolean;
};

export type SidebarLayout = {
  sectionY: Record<string, number>;
  rows: Record<string, { x: number; y: number; w: number; h: number }>;
  contentTop: number;
  contentBottom: number;
};

export const sidebarLayout = (
  sections: Pick<SidebarSection, 'id' | 'rows' | 'collapsed' | 'y'>[],
  height: number = APP.h,
  width: number = APP.sidebarW,
): SidebarLayout => {
  const contentTop = APP.headerH + APP.scrollPadTop;
  const contentBottom = height - APP.footerH - APP.scrollPadBottom;
  const hOf = (s: Pick<SidebarSection, 'collapsed' | 'rows'>) =>
    s.collapsed ? APP.sectionHeaderH : APP.sectionHeaderH + s.rows.length * APP.rowPitch;
  const sectionY: Record<string, number> = {};
  if (sections.length) {
    sectionY[sections[0].id] = sections[0].y ?? contentTop;
    const bottom = sections.slice(1);
    if (bottom.length) {
      const total = bottom.reduce((a, s) => a + hOf(s), 0) + APP.sectionGap * (bottom.length - 1);
      let y = contentBottom - total;
      for (const s of bottom) {
        sectionY[s.id] = s.y ?? y;
        y += hOf(s) + APP.sectionGap;
      }
    }
  }
  const rows: SidebarLayout['rows'] = {};
  const rowX = APP.sectionPadX + APP.rowMarginLeft;
  const rowW = width - APP.sectionPadX * 2 - APP.rowMarginLeft;
  for (const s of sections) {
    if (s.collapsed) continue;
    const sy = sectionY[s.id];
    s.rows.forEach((r, i) => {
      rows[r.id] = { x: rowX, y: sy + APP.sectionHeaderH + i * APP.rowPitch, w: rowW, h: APP.rowPitch };
    });
  }
  return { sectionY, rows, contentTop, contentBottom };
};

const RollingCount: React.FC<{ from: number; to: number; p: number }> = ({ from, to, p }) => {
  const q = Math.max(0, Math.min(1, p));
  const digits = Math.max(String(from).length, String(to).length);
  return (
    <span
      style={{
        display: 'inline-block',
        position: 'relative',
        height: '1em',
        lineHeight: 1,
        overflow: 'hidden',
        verticalAlign: 'baseline',
        minWidth: `${digits}ch`,
        textAlign: 'right',
      }}
    >
      <span style={{ display: 'block', transform: `translateY(${-q * 100}%)` }}>{from}</span>
      <span style={{ position: 'absolute', left: 0, right: 0, top: 0, display: 'block', transform: `translateY(${(1 - q) * 100}%)` }}>
        {to}
      </span>
    </span>
  );
};

const SectionCount: React.FC<{ count: number; roll?: { from: number; p: number } }> = ({ count, roll }) => (
  <small
    style={{
      marginLeft: 'auto',
      fontSize: 11,
      fontWeight: 450,
      color: SIDE.muted,
      fontVariantNumeric: 'tabular-nums',
      lineHeight: 1,
      flex: 'none',
    }}
  >
    {roll ? <RollingCount from={roll.from} to={count} p={roll.p} /> : count}
  </small>
);

export const Sidebar: React.FC<{
  sections: SidebarSection[];
  width?: number;
  height?: number;
  scrollY?: number;
  query?: string;
  searchFocused?: boolean;
  foldersOpen?: boolean;
  folderDrawer?: React.ReactNode;
  scrollOverlay?: React.ReactNode;
  children?: React.ReactNode;
  style?: React.CSSProperties;
  footerStyle?: React.CSSProperties;
}> = ({
  sections,
  width = APP.sidebarW,
  height = APP.h,
  scrollY = 0,
  query,
  searchFocused = false,
  foldersOpen = false,
  folderDrawer,
  scrollOverlay,
  children,
  style,
  footerStyle,
}) => {
  const layout = sidebarLayout(sections, height, width);
  return (
  <div
    style={{
      position: 'relative',
      width,
      height,
      flex: 'none',
      background: SIDE.bg,
      color: SIDE.ink,
      borderRight: `1px solid ${SIDE.line}`,
      fontFamily: fonts.inter,
      overflow: 'hidden',
      boxSizing: 'border-box',
      ...style,
    }}
  >
    {/* header: search, refresh, compose */}
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: 0,
        height: APP.headerH,
        padding: '14px 10px 10px 14px',
        display: 'flex',
        alignItems: 'center',
        gap: 2,
        boxSizing: 'border-box',
        background: SIDE.bg,
        zIndex: 6,
      }}
    >
      <div
        style={{
          flex: 1,
          minWidth: 0,
          height: 34,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '0 6px',
          marginLeft: -6,
          borderRadius: 8,
          background: searchFocused ? SIDE.hover : SIDE.searchBg,
          boxShadow: searchFocused ? `inset 0 0 0 1px ${SIDE.lineStrong}` : `inset 0 0 0 1px ${SIDE.line}`,
          boxSizing: 'border-box',
        }}
      >
        <AppIcon name="search" size={15} stroke={1.8} color={SIDE.muted} />
        <span
          style={{
            flex: 1,
            minWidth: 0,
            fontSize: 14,
            color: query ? SIDE.ink : SIDE.muted,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {query || 'Search emails…'}
        </span>
        {query && <AppIcon name="x" size={14} color={SIDE.muted} />}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 2, flex: 'none' }}>
        <div style={{ width: 30, height: 30, display: 'grid', placeItems: 'center', borderRadius: 8, color: SIDE.muted }}>
          <AppIcon name="refresh" size={16} stroke={1.8} color={SIDE.muted} />
        </div>
        <div style={{ width: 30, height: 30, display: 'grid', placeItems: 'center', borderRadius: 8, color: SIDE.inkSoft }}>
          <AppIcon name="compose" size={16} stroke={1.8} color={SIDE.inkSoft} />
        </div>
      </div>
    </div>

    {/* scrolling triage sections */}
    <div style={{ position: 'absolute', left: 0, right: 0, top: APP.headerH, bottom: APP.footerH, overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 0,
          height,
          transform: `translateY(${-APP.headerH - scrollY}px)`,
        }}
      >
        {sections.map((s) => {
          const sy = s.y ?? layout.sectionY[s.id] ?? 0;
          return (
            <div
              key={s.id}
              style={{
                position: 'absolute',
                left: APP.sectionPadX,
                right: APP.sectionPadX,
                top: 0,
                transform: `translateY(${sy}px)`,
              }}
            >
              <div style={s.style}>
                {!s.hideHeader && (
                  <div
                    style={{
                      height: APP.sectionHeaderH,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '0 9px 0 6px',
                      boxSizing: 'border-box',
                      color: SIDE.inkSoft,
                      opacity: s.headerOpacity ?? 1,
                      ...s.headerStyle,
                    }}
                  >
                    <AppIcon
                      name="chevronDown"
                      size={12}
                      stroke={2}
                      color={SIDE.muted}
                      style={{ transform: `rotate(${s.collapsed ? -90 : 0}deg)`, flex: 'none' }}
                    />
                    <AppIcon name={s.icon} size={15} stroke={2} color={SIDE.muted} style={{ flex: 'none' }} />
                    <span style={{ fontSize: 12, fontWeight: 600, lineHeight: 1, whiteSpace: 'nowrap' }}>{s.name}</span>
                    <SectionCount count={s.count} roll={s.countRoll} />
                  </div>
                )}
                {!s.collapsed && !s.hideRows && (
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    {s.rows.map((row, i) => {
                      const rs = s.rowStyle ? s.rowStyle(row, i) : undefined;
                      if (row.hidden) {
                        // keep the slot so sibling rows do not jump while a flying row is in the air
                        return <div key={row.id} style={{ marginLeft: APP.rowMarginLeft, height: APP.rowPitch }} />;
                      }
                      return (
                        <div key={row.id} style={{ marginLeft: APP.rowMarginLeft }}>
                          <ListRow
                            row={row}
                            focused={s.rowFocused}
                            focusOpacity={row.focusOpacity}
                            style={{ ...row.style, ...rs }}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {scrollOverlay && <div style={{ position: 'absolute', left: 0, top: 0, width, height, zIndex: 5, pointerEvents: 'none' }}>{scrollOverlay}</div>}
      </div>
    </div>

    {/* footer: Folders, Sign out */}
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: APP.footerH,
        padding: '7px 12px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderTop: `1px solid ${SIDE.line}`,
        background: SIDE.bg,
        color: SIDE.muted,
        fontSize: 12,
        boxSizing: 'border-box',
        zIndex: 6,
        ...footerStyle,
      }}
    >
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, height: 30, padding: '0 7px', borderRadius: 6, color: foldersOpen ? SIDE.ink : SIDE.muted }}>
        <AppIcon name="folderOpen" size={15} color={foldersOpen ? SIDE.ink : SIDE.muted} />
        Folders
        <AppIcon name="chevronDown" size={13} color={SIDE.muted} style={{ transform: `rotate(${foldersOpen ? 180 : 0}deg)` }} />
      </span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, height: 30, padding: '0 7px', borderRadius: 6, color: SIDE.muted }}>
        <AppIcon name="logOut" size={15} color={SIDE.muted} />
        Sign out
      </span>
    </div>

    {children && <div style={{ position: 'absolute', inset: 0, zIndex: 8, pointerEvents: 'none' }}>{children}</div>}
    {folderDrawer}
  </div>
  );
};
