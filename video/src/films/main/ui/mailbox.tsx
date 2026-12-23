// The film's demo mailbox: five cast members only (Ada Lovelace, Alan Turing, Grace Hopper,
// Morgan Vale, Ivy Everett — @example.com), the "Deploy window" thread, and the triage sections
// whose counts match the poster frame (Open 12 / Waiting 3 / Snoozed 2 / Settled 8).
import React from 'react';
import { WORLD } from '../world';
import type { ListRowData } from './ListRow';
import type { ReaderMessage } from './ReaderThreadCard';
import type { SidebarSection } from './Sidebar';

const Link: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span style={{ color: WORLD.accent, textDecoration: 'underline', textDecorationColor: WORLD.accent, textUnderlineOffset: 3 }}>
    {children}
  </span>
);

export const DEPLOY_THREAD: { title: string; messages: ReaderMessage[] } = {
  title: 'Deploy window',
  messages: [
    {
      id: 'deploy-1',
      who: 'Alan Turing',
      email: 'alan@example.com',
      initials: 'AT',
      time: '2 months ago',
      recipients: 'To: me@example.com',
      expanded: true,
      body: (
        <>
          Can we move the deploy window to Thursday? The <Link>release checklist</Link> is signed off and the rollback plan is in place.
        </>
      ),
    },
    {
      id: 'deploy-2',
      who: 'You',
      email: 'me@example.com',
      initials: 'ME',
      time: '2 months ago',
      recipients: 'To: alan@example.com',
      expanded: true,
      body: 'Thursday works. Locking it in.',
    },
  ],
};

export const deployRow = (overrides: Partial<ListRowData> = {}): ListRowData => ({
  id: 'deploy',
  subject: 'Deploy window',
  from: 'Alan Turing',
  date: '9:00 AM',
  unread: true,
  selected: true,
  ...overrides,
});

export const launchRow = (overrides: Partial<ListRowData> = {}): ListRowData => ({
  id: 'launch',
  subject: 'Launch checklist',
  from: 'Ada Lovelace',
  date: 'Mon',
  unread: true,
  ...overrides,
});

export const budgetRow = (overrides: Partial<ListRowData> = {}): ListRowData => ({
  id: 'budget',
  subject: 'Q3 budget draft',
  from: 'Grace Hopper',
  date: 'Mon',
  ...overrides,
});

export const approvalRow = (overrides: Partial<ListRowData> = {}): ListRowData => ({
  id: 'approval',
  subject: 'Budget approval needed by Friday',
  from: 'Morgan Vale',
  date: 'Fri',
  ...overrides,
});

export const meetupRow = (overrides: Partial<ListRowData> = {}): ListRowData => ({
  id: 'meetup',
  subject: 'Weekend meetup photos',
  from: 'Ivy Everett',
  date: 'Tue 9:00 AM',
  ...overrides,
});

export const standupRow = (overrides: Partial<ListRowData> = {}): ListRowData => ({
  id: 'standup',
  subject: 'Standup notes',
  from: 'Ada Lovelace',
  date: 'Sun',
  ...overrides,
});

/** Triage sections before any action in States: Open 12 / Waiting 3 / Snoozed 2 / Settled 8. */
export const initialSections = (): SidebarSection[] => [
  { id: 'open', name: 'Open', count: 12, icon: 'circle', rows: [deployRow(), launchRow(), budgetRow()] },
  { id: 'waiting', name: 'Waiting', count: 3, icon: 'send', rows: [approvalRow()] },
  { id: 'snoozed', name: 'Snoozed', count: 2, icon: 'alarmClock', rows: [meetupRow()] },
  { id: 'settled', name: 'Settled', count: 8, icon: 'check', rows: [standupRow()] },
];

/** Loose rows of the unsorted pre-Mailsy browser inbox (full cast, no labels or sections yet). */
export const LOOSE_INBOX: ListRowData[] = [
  { id: 'loose-1', subject: 'Launch checklist', from: 'Ada Lovelace', date: '9:02 AM', unread: true },
  { id: 'loose-2', subject: 'Deploy window', from: 'Alan Turing', date: '9:00 AM', unread: true },
  { id: 'loose-3', subject: 'Q3 budget draft', from: 'Grace Hopper', date: '8:41 AM', unread: true },
  { id: 'loose-4', subject: 'Re: Partnership agreement', from: 'Morgan Vale', date: '8:12 AM' },
  { id: 'loose-5', subject: 'Standup notes', from: 'Ada Lovelace', date: '7:55 AM' },
  { id: 'loose-6', subject: 'Vendor pricing follow-up', from: 'Ivy Everett', date: '7:30 AM' },
  { id: 'loose-7', subject: 'Weekend meetup photos', from: 'Ivy Everett', date: '7:05 AM' },
  { id: 'loose-8', subject: 'Budget approval needed by Friday', from: 'Morgan Vale', date: '6:48 AM', unread: true },
  { id: 'loose-9', subject: 'Offsite venue options', from: 'Grace Hopper', date: '6:20 AM' },
  { id: 'loose-10', subject: 'Newsletter backlog cleanup', from: 'Ivy Everett', date: '5:58 AM' },
  { id: 'loose-11', subject: 'Receipts for March travel', from: 'Alan Turing', date: '5:40 AM' },
];
