import type { DerivedThread, Section, Thread, ThreadState } from './state'
import { ago, firstName, plural, until, waitingFor } from './format'

export function stateLabel(state: ThreadState): string {
  if (state === 'active') return 'Active'
  if (state === 'waiting') return 'Waiting for response'
  if (state === 'snoozed') return 'Snoozed'
  return 'Settled'
}

export function shortStateLabel(state: ThreadState): string {
  if (state === 'waiting') return 'Waiting'
  return stateLabel(state)
}

export function returnLabel(state: 'active' | 'waiting'): string {
  return state === 'waiting' ? 'Waiting' : 'Active'
}

export function rowReason(thread: Thread, derived: DerivedThread, now: number): string {
  const first = firstName(thread.contactName)
  if (derived.state === 'active') {
    if (derived.unreadCount > 0 && derived.lastIncomingAt !== null) {
      return `${derived.unreadCount} unread · new ${ago(derived.lastIncomingAt, now)}`
    }
    return `read ${ago(thread.readThroughAt, now)} · no reply`
  }
  if (derived.state === 'waiting' && derived.lastOutgoingAt !== null) {
    return `waiting ${waitingFor(derived.lastOutgoingAt, now)} on ${first}`
  }
  if (derived.state === 'snoozed' && thread.snoozedUntil !== null) {
    return `→ ${returnLabel(derived.naturalState)} · ${until(thread.snoozedUntil, now)}`
  }
  if (derived.state === 'settled' && thread.settledAt !== null) {
    return `settled ${ago(thread.settledAt, now)} · wakes on mail`
  }
  return ''
}

export function cardReason(thread: Thread, derived: DerivedThread, now: number): string {
  const first = firstName(thread.contactName)
  if (derived.state === 'active') {
    if (derived.unreadCount > 0 && derived.lastIncomingAt !== null) {
      const kind = derived.lastOutgoingAt !== null ? 'reply' : 'message'
      return `New ${kind} · ${ago(derived.lastIncomingAt, now)}`
    }
    return `Read ${ago(thread.readThroughAt, now)} · no reply yet`
  }
  if (derived.state === 'waiting' && derived.lastOutgoingAt !== null) {
    return `You replied ${ago(derived.lastOutgoingAt, now)} · waiting on ${first}`
  }
  if (derived.state === 'snoozed' && thread.snoozedUntil !== null) {
    return `Snoozed until ${until(thread.snoozedUntil, now)}`
  }
  if (derived.state === 'settled' && thread.settledAt !== null) {
    return `Settled ${ago(thread.settledAt, now)} · wakes on new mail`
  }
  return ''
}

export function whyText(thread: Thread, derived: DerivedThread, now: number): string {
  const first = firstName(thread.contactName)
  if (derived.state === 'active') {
    if (derived.unreadCount > 0) {
      return `Why here: ${first}'s message is newer than anything you've sent. Replying moves it to Waiting.`
    }
    return `Why here: you've read it, but the last message is still from ${first}. Replying moves it to Waiting.`
  }
  if (derived.state === 'waiting') {
    return `Nothing auto-settles. This stays in Waiting until ${first} replies or you settle it. Oldest first.`
  }
  if (derived.state === 'snoozed' && thread.snoozedUntil !== null) {
    return `Hidden until ${until(thread.snoozedUntil, now)}. Returns to ${returnLabel(derived.naturalState)} if no one replies. New mail wakes it early.`
  }
  if (derived.state === 'settled' && thread.settledAt !== null) {
    return `Settled ${ago(thread.settledAt, now)}. A new reply moves it back to Active. Mail you send from another device won't.`
  }
  return ''
}

export function settleNote(thread: Thread, derived: DerivedThread): string {
  const messages = `all ${thread.messages.length} ${plural(thread.messages.length, 'message')}`
  if (derived.unreadCount > 0) {
    return `Done settles ${messages} · ${derived.unreadCount} unread`
  }
  return `Done settles ${messages} in this thread`
}

export function policyFor(section: Section): string {
  if (section === 'active') return 'New + read-but-unhandled'
  if (section === 'waiting') return 'Oldest first · no auto-settle'
  if (section === 'snoozed') return 'Hidden until wake · new mail wakes early'
  if (section === 'settled') return 'Searchable · new mail reactivates'
  return 'Across Active, Waiting, Snoozed and Settled'
}

export function headerPolicy(section: Section): string {
  if (section === 'active') return 'Important first · low-priority tail'
  return policyFor(section)
}

export function emptyTitle(section: Section): string {
  if (section === 'active') return 'Queue clear'
  if (section === 'waiting') return 'Nobody is keeping you waiting'
  if (section === 'snoozed') return 'Nothing snoozed'
  if (section === 'settled') return 'Nothing settled'
  return 'No matching mail'
}

export function emptyBody(section: Section): string {
  if (section === 'active')
    return 'New mail from someone else lands here. Nothing is filed by hand.'
  if (section === 'waiting')
    return 'Replies you send land here until the other person writes back or you settle.'
  if (section === 'snoozed')
    return 'Snooze hides a thread until a chosen time, then returns it to Active or Waiting.'
  if (section === 'settled')
    return 'Done settles a whole thread. A new reply brings it back to Active.'
  return 'Try a sender, subject, or a phrase from a message.'
}
