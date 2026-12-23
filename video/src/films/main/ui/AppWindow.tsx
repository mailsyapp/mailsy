// The Mailsy app window frame at its real 900×670 logical size: dark 275 px sidebar slot, 625 px
// content slot on the ground, rounded outer frame with the film's soft top-lit shadow. `scale`
// renders the whole window as one plane at film size; acts position/animate the outer box.
//
// Usage:
//   <AppWindow scale={1.26} style={{ position: 'absolute', left: 393, top: 178 }}
//              sidebar={<Sidebar sections={sections} />}
//              overlay={modalBackdropAndPicker} overlayZ={4}>
//     <ReaderStage><ReaderThreadCard … /></ReaderStage>
//   </AppWindow>
// `overlay` is absolute over the whole logical window (z default 4, above the sidebar);
// pass overlayZ={2} when the overlay must sit under the sidebar plane (cold-open browser layer).
// `contentBackground` defaults to WORLD.ground; `radius` is in film px.
import React from 'react';
import { fonts, softShadow } from '../../../kit';
import { WORLD } from '../world';
import { APP } from './tokens';

export const AppWindow: React.FC<{
  sidebar: React.ReactNode;
  children: React.ReactNode;
  overlay?: React.ReactNode;
  overlayZ?: number;
  width?: number;
  height?: number;
  sidebarWidth?: number;
  scale?: number;
  radius?: number;
  contentBackground?: string;
  style?: React.CSSProperties;
  innerStyle?: React.CSSProperties;
}> = ({
  sidebar,
  children,
  overlay,
  overlayZ = 4,
  width = APP.w,
  height = APP.h,
  sidebarWidth = APP.sidebarW,
  scale = 1,
  radius = 22,
  contentBackground = WORLD.ground,
  style,
  innerStyle,
}) => (
  <div
    style={{
      position: 'relative',
      width: width * scale,
      height: height * scale,
      borderRadius: radius,
      overflow: 'hidden',
      border: `1px solid ${WORLD.line}`,
      background: WORLD.paper,
      boxShadow: `0 0 0 1px rgba(255,255,255,0.65) inset, ${softShadow(4, WORLD.ground)}`,
      boxSizing: 'border-box',
      flex: 'none',
      ...style,
    }}
  >
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width,
        height,
        transform: `scale(${scale})`,
        transformOrigin: '0 0',
        display: 'flex',
        background: WORLD.paper,
        fontFamily: fonts.inter,
        color: WORLD.ink,
        ...innerStyle,
      }}
    >
      <div style={{ position: 'relative', width: sidebarWidth, height, flex: 'none', zIndex: 3 }}>{sidebar}</div>
      <div style={{ position: 'relative', flex: 1, minWidth: 0, height, background: contentBackground, zIndex: 1, overflow: 'hidden' }}>
        {children}
      </div>
      {overlay && (
        <div style={{ position: 'absolute', inset: 0, zIndex: overlayZ, pointerEvents: 'none' }}>{overlay}</div>
      )}
    </div>
  </div>
);
