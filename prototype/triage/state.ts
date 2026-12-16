export type ThreadState = 'active' | 'waiting' | 'snoozed' | 'settled'
export type Section = ThreadState | 'search'
export type MessageFrom = 'them' | 'me'
export type MessageSource = 'gmail' | 'prototype' | 'other-device'

export interface Message {
  id: string
  from: MessageFrom
  source: MessageSource
  at: number
  body: string
}

export interface Thread {
  id: string
  subject: string
  contactName: string
  contactEmail: string
  color: string
  important: boolean
  category: 'important' | 'normal' | 'low'
  replyBody: string
  messages: Message[]
  readThroughAt: number
  settledAt: number | null
  snoozedUntil: number | null
}

export interface Demo {
  now: number
  threads: Thread[]
}

export interface DerivedThread {
  state: ThreadState
  naturalState: 'active' | 'waiting'
  unreadCount: number
  lastMessage: Message | null
  lastIncoming: Message | null
  lastOutgoing: Message | null
  lastActivityAt: number
  lastIncomingAt: number | null
  lastOutgoingAt: number | null
}

export interface SnoozeOption {
  id: string
  label: string
  at: number
}

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE

export const DEMO_START = new Date(2026, 11, 11, 9, 41, 0, 0).getTime()

export function demoStart(): number {
  return DEMO_START
}

export function derive(thread: Thread, now: number): DerivedThread {
  let lastIncoming: Message | null = null
  let lastOutgoing: Message | null = null
  let unreadCount = 0

  for (const message of thread.messages) {
    if (message.from === 'them') {
      lastIncoming = message
      if (message.at > thread.readThroughAt) unreadCount += 1
    } else {
      lastOutgoing = message
    }
  }

  const lastMessage = thread.messages.length ? thread.messages[thread.messages.length - 1] : null
  const lastIncomingAt = lastIncoming ? lastIncoming.at : null
  const lastOutgoingAt = lastOutgoing ? lastOutgoing.at : null
  const settled =
    thread.settledAt !== null && (lastIncomingAt === null || thread.settledAt >= lastIncomingAt)
  const snoozed = thread.snoozedUntil !== null && thread.snoozedUntil > now
  const naturalState: 'active' | 'waiting' =
    lastMessage && lastMessage.from === 'me' ? 'waiting' : 'active'
  const state: ThreadState = snoozed ? 'snoozed' : settled ? 'settled' : naturalState

  return {
    state,
    naturalState,
    unreadCount,
    lastMessage,
    lastIncoming,
    lastOutgoing,
    lastActivityAt: lastMessage ? lastMessage.at : thread.readThroughAt,
    lastIncomingAt,
    lastOutgoingAt
  }
}

export function countThreads(threads: Thread[], now: number): Record<ThreadState, number> {
  const counts: Record<ThreadState, number> = {
    active: 0,
    waiting: 0,
    snoozed: 0,
    settled: 0
  }
  for (const thread of threads) counts[derive(thread, now).state] += 1
  return counts
}

function matches(thread: Thread, needle: string): boolean {
  if (thread.subject.toLowerCase().includes(needle)) return true
  if (thread.contactName.toLowerCase().includes(needle)) return true
  if (thread.contactEmail.toLowerCase().includes(needle)) return true
  return thread.messages.some((message) => message.body.toLowerCase().includes(needle))
}

function activeRank(thread: Thread): number {
  if (thread.important) return 0
  if (thread.category === 'low') return 2
  return 1
}

export function threadsFor(
  threads: Thread[],
  section: Section,
  now: number,
  query: string
): Thread[] {
  const needle = query.trim().toLowerCase()
  const filtered = threads.filter((thread) => {
    if (needle && !matches(thread, needle)) return false
    if (section === 'search') return true
    return derive(thread, now).state === section
  })

  return filtered.sort((a, b) => {
    const da = derive(a, now)
    const db = derive(b, now)
    if (section === 'active') {
      const rank = activeRank(a) - activeRank(b)
      if (rank !== 0) return rank
      return (db.lastIncomingAt ?? 0) - (da.lastIncomingAt ?? 0)
    }
    if (section === 'waiting') {
      return (da.lastOutgoingAt ?? 0) - (db.lastOutgoingAt ?? 0)
    }
    if (section === 'snoozed') {
      return (a.snoozedUntil ?? 0) - (b.snoozedUntil ?? 0)
    }
    if (section === 'settled') {
      return (b.settledAt ?? 0) - (a.settledAt ?? 0)
    }
    const order: Record<ThreadState, number> = { active: 0, waiting: 1, snoozed: 2, settled: 3 }
    const byState = order[da.state] - order[db.state]
    if (byState !== 0) return byState
    return db.lastActivityAt - da.lastActivityAt
  })
}

export function nextDayAt(now: number, hour: number): number {
  const date = new Date(now)
  date.setDate(date.getDate() + 1)
  date.setHours(hour, 0, 0, 0)
  return date.getTime()
}

export function nextMondayAt(now: number, hour: number): number {
  const date = new Date(now)
  date.setHours(hour, 0, 0, 0)
  let delta = (1 - date.getDay() + 7) % 7
  if (delta === 0 && date.getTime() <= now) delta = 7
  date.setDate(date.getDate() + delta)
  return date.getTime()
}

export function snoozeOptions(now: number): SnoozeOption[] {
  return [
    { id: 'three-hours', label: 'In 3 hours', at: now + 3 * HOUR },
    { id: 'tomorrow', label: 'Tomorrow', at: nextDayAt(now, 8) },
    { id: 'monday', label: 'Monday', at: nextMondayAt(now, 8) }
  ]
}

export function settleThread(thread: Thread, now: number): Thread {
  return { ...thread, settledAt: now, snoozedUntil: null }
}

export function snoozeThread(thread: Thread, until: number): Thread {
  return { ...thread, snoozedUntil: until, settledAt: null }
}

export function wakeThread(thread: Thread): Thread {
  return { ...thread, snoozedUntil: null }
}

export function reopenThread(thread: Thread): Thread {
  return { ...thread, settledAt: null }
}

export function markRead(thread: Thread, now: number): Thread {
  return { ...thread, readThroughAt: Math.max(thread.readThroughAt, now) }
}

export function appendOutgoing(
  thread: Thread,
  body: string,
  now: number,
  source: MessageSource = 'prototype'
): Thread {
  const message: Message = {
    id: `${thread.id}-out-${now}-${thread.messages.length}`,
    from: 'me',
    source,
    at: now,
    body
  }
  return {
    ...thread,
    messages: [...thread.messages, message],
    readThroughAt:
      source === 'prototype' ? Math.max(thread.readThroughAt, now) : thread.readThroughAt
  }
}

export function appendIncoming(thread: Thread, body: string, now: number): Thread {
  const message: Message = {
    id: `${thread.id}-in-${now}-${thread.messages.length}`,
    from: 'them',
    source: 'gmail',
    at: now,
    body
  }
  return {
    ...thread,
    messages: [...thread.messages, message],
    snoozedUntil: null,
    settledAt: null
  }
}

export function advance(demo: Demo, ms: number): { demo: Demo; woke: Thread[] } {
  const now = demo.now + ms
  const woke: Thread[] = []
  const threads = demo.threads.map((thread) => {
    if (thread.snoozedUntil !== null && thread.snoozedUntil <= now) {
      woke.push(thread)
      return { ...thread, snoozedUntil: null }
    }
    return thread
  })
  return { demo: { now, threads }, woke }
}

interface SeedMessage {
  id: string
  from: MessageFrom
  minutesAgo: number
  body: string
}

function seedMessage(now: number, message: SeedMessage): Message {
  return {
    id: message.id,
    from: message.from,
    source: 'gmail',
    at: now - message.minutesAgo * MINUTE,
    body: message.body
  }
}

function seedThread(
  now: number,
  thread: Omit<Thread, 'messages' | 'readThroughAt' | 'settledAt' | 'snoozedUntil'> & {
    messages: SeedMessage[]
    readMinutesAgo: number
    settledMinutesAgo?: number
    snoozedUntil?: number
  }
): Thread {
  return {
    id: thread.id,
    subject: thread.subject,
    contactName: thread.contactName,
    contactEmail: thread.contactEmail,
    color: thread.color,
    important: thread.important,
    category: thread.category,
    replyBody: thread.replyBody,
    messages: thread.messages.map((message) => seedMessage(now, message)),
    readThroughAt: now - thread.readMinutesAgo * MINUTE,
    settledAt:
      thread.settledMinutesAgo !== undefined ? now - thread.settledMinutesAgo * MINUTE : null,
    snoozedUntil: thread.snoozedUntil ?? null
  }
}

export function seedDemo(): Demo {
  const now = demoStart()

  const threads: Thread[] = [
    seedThread(now, {
      id: 'dana-finch',
      subject: 'Finch Team IRL in Austin',
      contactName: 'Dana Chen',
      contactEmail: 'dana@finch.co',
      color: '#C96A4B',
      important: true,
      category: 'important',
      replyBody: '8:00 works. Maya is in — I will add her to the invite.',
      readMinutesAgo: 1435,
      messages: [
        {
          id: 'dana-1',
          from: 'them',
          minutesAgo: 4440,
          body: "Austin folks — I'm going to be in town next Thursday. Anyone free for dinner?"
        },
        {
          id: 'dana-2',
          from: 'me',
          minutesAgo: 4380,
          body: "I'm in. La Condesa at 7:30?"
        },
        {
          id: 'dana-3',
          from: 'them',
          minutesAgo: 1440,
          body: "Works for me. I'll send the invite."
        },
        {
          id: 'dana-4',
          from: 'them',
          minutesAgo: 12,
          body: "Small change — can we do 8:00 instead? Also, is Maya joining? I'm trying to get the headcount right before I book.\n\nNo rush, but I'd love to lock it in before end of day."
        }
      ]
    }),
    seedThread(now, {
      id: 'priya-contract',
      subject: 'Contract redlines — one open question',
      contactName: 'Priya Raman',
      contactEmail: 'priya@northstar.legal',
      color: '#7A6BB5',
      important: true,
      category: 'important',
      replyBody: '30 days works. I will send the clean version tomorrow.',
      readMinutesAgo: 1500,
      messages: [
        {
          id: 'priya-1',
          from: 'them',
          minutesAgo: 4560,
          body: 'Attaching the redlines from legal. Most of it is mechanical — defined terms, notice periods, the usual.\n\nOne clause is a real negotiation.'
        },
        {
          id: 'priya-2',
          from: 'me',
          minutesAgo: 4500,
          body: "Got them. I'll review tonight. Is clause 7 the one you flagged?"
        },
        {
          id: 'priya-3',
          from: 'them',
          minutesAgo: 1560,
          body: "Clause 7 is the one. Our side wants a 30-day cure period; yours says 15. Can you live with 30?\n\nEverything else is agreed. If yes, I'll send the clean version tomorrow."
        }
      ]
    }),
    seedThread(now, {
      id: 'marcus-practice',
      subject: 'Thursday practice moved',
      contactName: 'Marcus Webb',
      contactEmail: 'marcus@eastfield.club',
      color: '#4E7C8A',
      important: false,
      category: 'normal',
      replyBody: 'Got it — I will bring the extra cones.',
      readMinutesAgo: 4320,
      messages: [
        {
          id: 'marcus-1',
          from: 'them',
          minutesAgo: 5760,
          body: 'Practice plan for the week is in the doc. Same as last time.'
        },
        {
          id: 'marcus-2',
          from: 'me',
          minutesAgo: 5700,
          body: "Looks good. I'll bring the cones."
        },
        {
          id: 'marcus-3',
          from: 'them',
          minutesAgo: 120,
          body: 'Heads up — practice is moving to 6:30 at the east field. The gym has the floors being redone.\n\nCan you bring the extra cones?'
        }
      ]
    }),
    seedThread(now, {
      id: 'nina-gift',
      subject: "Sarah's 40th group gift",
      contactName: 'Nina Park',
      contactEmail: 'nina.park@gmail.com',
      color: '#C08A2E',
      important: false,
      category: 'normal',
      replyBody: 'I am in for $40. Venmoing you now.',
      readMinutesAgo: 4260,
      messages: [
        {
          id: 'nina-1',
          from: 'them',
          minutesAgo: 7200,
          body: "I'm organizing a group gift for Sarah's 40th. Thinking a spa day or a nice dinner. Thoughts?"
        },
        {
          id: 'nina-2',
          from: 'me',
          minutesAgo: 7140,
          body: 'Spa day gets my vote.'
        },
        {
          id: 'nina-3',
          from: 'them',
          minutesAgo: 4320,
          body: "We're at $40 each if everyone's in. Can you Venmo me by Friday? Also need a headcount for the dinner after.\n\nNo pressure if you're out — just let me know so I can plan."
        }
      ]
    }),
    seedThread(now, {
      id: 'tomas-debrief',
      subject: 'Interview debrief: Janelle M.',
      contactName: 'Tomás Reyes',
      contactEmail: 'tomas@finch.co',
      color: '#3F6B52',
      important: true,
      category: 'important',
      replyBody: 'Notes are in the doc. I will send the packet at 10.',
      readMinutesAgo: 240,
      messages: [
        {
          id: 'tomas-1',
          from: 'them',
          minutesAgo: 1560,
          body: "Janelle's debrief is in the doc. Strong on systems, lighter on product sense. I think she's worth a second conversation."
        },
        {
          id: 'tomas-2',
          from: 'me',
          minutesAgo: 1500,
          body: "Agree. I'd like one more conversation before we decide — maybe the payments scenario?"
        },
        {
          id: 'tomas-3',
          from: 'them',
          minutesAgo: 300,
          body: 'Makes sense. Can you add your notes by tomorrow morning? I want to send the packet to the panel at 10.'
        }
      ]
    }),
    seedThread(now, {
      id: 'dropbox-storage',
      subject: 'Storage almost full',
      contactName: 'Dropbox',
      contactEmail: 'no-reply@dropbox.com',
      color: '#3D6FD1',
      important: false,
      category: 'low',
      replyBody: 'Your storage is still at 92%. Free up space or upgrade to keep files syncing.',
      readMinutesAgo: 300,
      messages: [
        {
          id: 'dropbox-1',
          from: 'them',
          minutesAgo: 240,
          body: "Your Dropbox is 90% full.\n\nFiles won't sync if you run out of space. Review your storage or upgrade your plan."
        }
      ]
    }),
    seedThread(now, {
      id: 'sam-roadmap',
      subject: 'Re: Q2 roadmap draft',
      contactName: 'Sam Okafor',
      contactEmail: 'sam@finch.co',
      color: '#5B6FA8',
      important: false,
      category: 'normal',
      replyBody: 'One more thought on billing: can the pricing page ship after the migration?',
      readMinutesAgo: 2875,
      messages: [
        {
          id: 'sam-1',
          from: 'them',
          minutesAgo: 5760,
          body: "Draft is attached. The sequencing section is the part I'm least sure about — I moved billing after onboarding, but I can see the argument for the other order."
        },
        {
          id: 'sam-2',
          from: 'me',
          minutesAgo: 4320,
          body: "Read it. Sequencing is right, but I'd pull the billing work forward one sprint. It unblocks the invoice migration."
        },
        {
          id: 'sam-3',
          from: 'them',
          minutesAgo: 3360,
          body: 'Updated with your notes. One question on billing: do we need the new pricing page before the migration, or can they ship separately?'
        },
        {
          id: 'sam-4',
          from: 'me',
          minutesAgo: 2880,
          body: "They can ship separately. Keep the current order and let's revisit after the offsite."
        }
      ]
    }),
    seedThread(now, {
      id: 'jordan-invoice',
      subject: 'Re: invoice #2481',
      contactName: 'Jordan Lee',
      contactEmail: 'jordan@fieldwork.studio',
      color: '#A45F4E',
      important: false,
      category: 'normal',
      replyBody: 'Finance says payment went out this morning.',
      readMinutesAgo: 1435,
      messages: [
        {
          id: 'jordan-1',
          from: 'them',
          minutesAgo: 4320,
          body: 'Invoice attached. Payment terms are net 30, same as last quarter.'
        },
        {
          id: 'jordan-2',
          from: 'me',
          minutesAgo: 4260,
          body: 'Looks right. Sending it to finance.'
        },
        {
          id: 'jordan-3',
          from: 'them',
          minutesAgo: 1620,
          body: 'Any update? Finance usually turns these around in a day.'
        },
        {
          id: 'jordan-4',
          from: 'me',
          minutesAgo: 1440,
          body: "Still in their queue — I'll ping them this afternoon and confirm."
        }
      ]
    }),
    seedThread(now, {
      id: 'pacific-flight',
      subject: 'Your flight on Saturday',
      contactName: 'Pacific Airlines',
      contactEmail: 'updates@pacificair.example',
      color: '#2E7D7A',
      important: false,
      category: 'normal',
      replyBody: 'Your flight is tomorrow at 4:15 PM. Check-in is open until 3:15 PM.',
      readMinutesAgo: 420,
      snoozedUntil: nextDayAt(now, 8),
      messages: [
        {
          id: 'pacific-1',
          from: 'them',
          minutesAgo: 7200,
          body: 'Booking confirmed — Pacific Airlines 1182, Saturday 4:15 PM to Austin.'
        },
        {
          id: 'pacific-2',
          from: 'them',
          minutesAgo: 360,
          body: 'Check-in is open for your flight tomorrow. Your fare includes one carry-on and one personal item.\n\nWe recommend arriving 90 minutes before departure.'
        }
      ]
    }),
    seedThread(now, {
      id: 'lena-coffee',
      subject: 'Coffee next week?',
      contactName: 'Lena Ortiz',
      contactEmail: 'lena@ortiz.design',
      color: '#8A6B3F',
      important: false,
      category: 'normal',
      replyBody: 'Invite received — see you Monday at 10.',
      readMinutesAgo: 235,
      snoozedUntil: nextMondayAt(now, 8),
      messages: [
        {
          id: 'lena-1',
          from: 'them',
          minutesAgo: 3060,
          body: "I'm in town next week — free for coffee Monday or Tuesday?"
        },
        {
          id: 'lena-2',
          from: 'me',
          minutesAgo: 3000,
          body: 'Monday works. 10am at the place on 4th?'
        },
        {
          id: 'lena-3',
          from: 'them',
          minutesAgo: 1680,
          body: 'Monday is good for me. That place works.'
        },
        {
          id: 'lena-4',
          from: 'me',
          minutesAgo: 240,
          body: "Great — I'll book it and send an invite."
        }
      ]
    }),
    seedThread(now, {
      id: 'dev-keys',
      subject: 'Re: apartment keys',
      contactName: 'Dev Patel',
      contactEmail: 'dev.patel@gmail.com',
      color: '#5C7A4A',
      important: false,
      category: 'normal',
      replyBody: 'The AC is working again. Thanks for checking.',
      readMinutesAgo: 1500,
      settledMinutesAgo: 1440,
      messages: [
        {
          id: 'dev-1',
          from: 'them',
          minutesAgo: 4320,
          body: "I left the spare keys with the super. He's there until 6 today."
        },
        {
          id: 'dev-2',
          from: 'me',
          minutesAgo: 4260,
          body: 'Got them. Thanks!'
        },
        {
          id: 'dev-3',
          from: 'them',
          minutesAgo: 1560,
          body: "No problem. Let me know if the AC acts up again — it's a finicky unit."
        }
      ]
    }),
    seedThread(now, {
      id: 'spotify-wrapped',
      subject: 'Your 2026 Wrapped is ready',
      contactName: 'Spotify',
      contactEmail: 'no-reply@spotify.com',
      color: '#1E8A4C',
      important: false,
      category: 'low',
      replyBody: 'Your 2026 Wrapped is ready. Open the app to see your top artists.',
      readMinutesAgo: 4500,
      settledMinutesAgo: 4320,
      messages: [
        {
          id: 'spotify-1',
          from: 'them',
          minutesAgo: 4560,
          body: "Your year in music is here.\n\nYou listened to 41,203 minutes in 2026. Your top artist was Wet Leg, and your most-played song was 'Angelica'."
        }
      ]
    })
  ]

  return { now, threads }
}

export interface IncomingSeed {
  subject: string
  contactName: string
  contactEmail: string
  color: string
  important: boolean
  category: 'important' | 'normal' | 'low'
  body: string
  replyBody: string
}

export const INCOMING_POOL: IncomingSeed[] = [
  {
    subject: 'Dinner photos + one ask',
    contactName: 'Maya Chen',
    contactEmail: 'maya.chen@gmail.com',
    color: '#B05A7A',
    important: false,
    category: 'normal',
    body: 'These came out so good. Sending the whole set later tonight.\n\nAlso — are you free to help me move on Sunday? I promise pizza and full control of the playlist.',
    replyBody: 'These came out so good. Let me know about Sunday.'
  },
  {
    subject: 'Package ready at the front desk',
    contactName: 'Building management',
    contactEmail: 'frontdesk@fulton.example',
    color: '#6B7365',
    important: false,
    category: 'low',
    body: 'A package for apartment 4B is waiting at the front desk. We are here until 7 PM today.',
    replyBody: 'Reminder: the package for 4B is still at the front desk. We close at 7 PM.'
  },
  {
    subject: 'Appointment confirmation',
    contactName: 'Dr. Alvarez',
    contactEmail: 'scheduling@alvarez.health',
    color: '#4D7C8A',
    important: false,
    category: 'normal',
    body: 'This is a confirmation for your check-up on Tuesday at 2:30 PM. Reply here if you need to move it.',
    replyBody: 'This is a reminder about your check-up on Tuesday at 2:30 PM.'
  }
]

export function createIncomingThread(now: number, index: number): Thread {
  const seed = INCOMING_POOL[index % INCOMING_POOL.length]
  return {
    id: `incoming-${now}-${index}`,
    subject: seed.subject,
    contactName: seed.contactName,
    contactEmail: seed.contactEmail,
    color: seed.color,
    important: seed.important,
    category: seed.category,
    replyBody: seed.replyBody,
    messages: [
      {
        id: `incoming-${now}-${index}-1`,
        from: 'them',
        source: 'gmail',
        at: now,
        body: seed.body
      }
    ],
    readThroughAt: now - 1,
    settledAt: null,
    snoozedUntil: null
  }
}
