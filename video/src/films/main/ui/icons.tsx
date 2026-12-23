// The app's icon set: Lucide glyphs mapped to Mailsy's semantic names, sizes and stroke weights
// from the reference spec (15 px / 2 default; 1.8 / 1.75 for the lighter controls).
//
// Usage: <AppIcon name="alarmClock" size={17} color={WORLD.muted} stroke={1.8} />
// `name` is one of the keys in APP_ICON_SPEC; size/color/stroke override the spec defaults.
import React from 'react';
import { Icon } from '../../../kit';

export const APP_ICON_SPEC = {
  search: { lucide: 'Search', size: 15, stroke: 1.8 },
  refresh: { lucide: 'RefreshCw', size: 16, stroke: 1.8 },
  compose: { lucide: 'SquarePen', size: 16, stroke: 1.8 },
  x: { lucide: 'X', size: 16, stroke: 2 },
  logOut: { lucide: 'LogOut', size: 15, stroke: 2 },
  inbox: { lucide: 'Inbox', size: 15, stroke: 2 },
  folderOpen: { lucide: 'FolderOpen', size: 15, stroke: 2 },
  chevronDown: { lucide: 'ChevronDown', size: 13, stroke: 2 },
  circle: { lucide: 'Circle', size: 15, stroke: 2 },
  send: { lucide: 'Send', size: 15, stroke: 2 },
  alarmClock: { lucide: 'AlarmClock', size: 15, stroke: 2 },
  check: { lucide: 'Check', size: 15, stroke: 2 },
  star: { lucide: 'Star', size: 15, stroke: 2 },
  flag: { lucide: 'Flag', size: 15, stroke: 2 },
  users: { lucide: 'Users', size: 15, stroke: 2 },
  megaphone: { lucide: 'Megaphone', size: 15, stroke: 2 },
  info: { lucide: 'Info', size: 15, stroke: 2 },
  messagesSquare: { lucide: 'MessagesSquare', size: 15, stroke: 2 },
  trash: { lucide: 'Trash2', size: 15, stroke: 2 },
  mail: { lucide: 'Mail', size: 15, stroke: 2 },
  mailOpen: { lucide: 'MailOpen', size: 15, stroke: 1.8 },
  reply: { lucide: 'Reply', size: 17, stroke: 1.75 },
  replyAll: { lucide: 'ReplyAll', size: 17, stroke: 1.75 },
  forward: { lucide: 'Forward', size: 17, stroke: 1.75 },
  rotateCcw: { lucide: 'RotateCcw', size: 17, stroke: 1.75 },
  undo: { lucide: 'Undo2', size: 15, stroke: 1.8 },
  tag: { lucide: 'Tag', size: 17, stroke: 1.75 },
  ellipsis: { lucide: 'Ellipsis', size: 17, stroke: 1.75 },
  spam: { lucide: 'OctagonAlert', size: 15, stroke: 2 },
  plus: { lucide: 'Plus', size: 15, stroke: 2 },
  lock: { lucide: 'Lock', size: 12, stroke: 2 },
  arrowLeft: { lucide: 'ArrowLeft', size: 14, stroke: 2 },
  arrowRight: { lucide: 'ArrowRight', size: 14, stroke: 2 },
  shieldCheck: { lucide: 'ShieldCheck', size: 15, stroke: 2 },
  paperclip: { lucide: 'Paperclip', size: 16, stroke: 2 },
  bold: { lucide: 'Bold', size: 16, stroke: 2 },
  italic: { lucide: 'Italic', size: 16, stroke: 2 },
  underline: { lucide: 'Underline', size: 16, stroke: 2 },
  link: { lucide: 'Link', size: 16, stroke: 2 },
  listOrdered: { lucide: 'ListOrdered', size: 16, stroke: 2 },
  list: { lucide: 'List', size: 16, stroke: 2 },
  quote: { lucide: 'TextQuote', size: 16, stroke: 2 },
  removeFormat: { lucide: 'RemoveFormatting', size: 16, stroke: 2 },
} as const;

export type AppIconName = keyof typeof APP_ICON_SPEC;

export const AppIcon: React.FC<{
  name: AppIconName;
  size?: number;
  color?: string;
  stroke?: number;
  style?: React.CSSProperties;
}> = ({ name, size, color = 'currentColor', stroke, style }) => {
  const spec = APP_ICON_SPEC[name];
  return <Icon name={spec.lucide} size={size ?? spec.size} color={color} stroke={stroke ?? spec.stroke} style={style} />;
};
