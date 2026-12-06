import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import type {
  LoopCorrection,
  LoopDecision,
  LoopItem,
  LoopPerson,
  LoopsReport as Report,
  LoopsStatus,
  LoopsSyncResult,
  LoopSuggestion,
  NewLoopRequest
} from '../../../../shared/loops'
import { useOnMount } from '../../hooks/useOnMount'
import { errorMessage } from '../../lib/format'
import { momentLabel } from '../../lib/loopsFormat'
import { LoopsDecide } from './LoopsDecide'
import { LoopsList } from './LoopsList'
import { LoopsPeople } from './LoopsPeople'
import { LoopsReport } from './LoopsReport'

type Tab = 'loops' | 'decide' | 'people' | 'report'

const TABS: { id: Tab; label: string }[] = [
  { id: 'loops', label: 'Loops' },
  { id: 'decide', label: 'Decide' },
  { id: 'people', label: 'People' },
  { id: 'report', label: 'Report' }
]

function syncSummary(result: LoopsSyncResult): string {
  const mail = `${result.newMessages} new ${result.newMessages === 1 ? 'message' : 'messages'}`
  if (result.modelError) return `${mail} fetched. Loops were not updated: ${result.modelError}`
  return `${mail}, ${result.loopsCreated} loops created, ${result.loopsClosed} closed, ${result.suggestions} suggestions.`
}

export function LoopsView(): React.JSX.Element {
  const [status, setStatus] = useState<LoopsStatus | null>(null)
  const [tab, setTab] = useState<Tab>('loops')
  const [now, setNow] = useState(0)
  const [loops, setLoops] = useState<LoopItem[]>([])
  const [showResolved, setShowResolved] = useState(false)
  const [suggestions, setSuggestions] = useState<LoopSuggestion[]>([])
  const [showFiled, setShowFiled] = useState(false)
  const [people, setPeople] = useState<LoopPerson[]>([])
  const [personId, setPersonId] = useState<number | null>(null)
  const [personLoops, setPersonLoops] = useState<LoopItem[]>([])
  const [report, setReport] = useState<Report | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [modelOpen, setModelOpen] = useState(false)
  const [apiKey, setApiKey] = useState('')
  const [baseUrl, setBaseUrl] = useState('')
  const [model, setModel] = useState('')

  interface View {
    tab: Tab
    showResolved: boolean
    showFiled: boolean
    personId: number | null
    days: number
  }
  const view: View = { tab, showResolved, showFiled, personId, days: report?.days ?? 7 }

  async function load(next: Partial<View> = {}): Promise<void> {
    const target = { ...view, ...next }
    const api = window.api.loops
    try {
      const fresh = await api.status()
      setStatus(fresh)
      setSyncing(fresh.syncing)
      setBaseUrl(fresh.modelBaseUrl)
      setModel(fresh.model)
      if (target.tab === 'loops') setLoops(await api.list(target.showResolved))
      if (target.tab === 'decide') setSuggestions(await api.suggestions(target.showFiled))
      if (target.tab === 'people') {
        setPeople(await api.people())
        setPersonLoops(target.personId === null ? [] : await api.personLoops(target.personId))
      }
      if (target.tab === 'report') setReport(await api.report(target.days))
      setNow(Date.now())
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  useOnMount(() => {
    void load()
  })

  function openTab(next: Tab): void {
    setTab(next)
    void load({ tab: next })
  }

  async function run(work: () => Promise<void>): Promise<void> {
    setError(null)
    try {
      await work()
    } catch (e) {
      setError(errorMessage(e))
    }
    await load()
  }

  async function connect(): Promise<void> {
    setConnecting(true)
    await run(() => window.api.loops.signIn())
    setConnecting(false)
  }

  async function sync(): Promise<void> {
    setSyncing(true)
    setNotice(null)
    await run(async () => setNotice(syncSummary(await window.api.loops.sync())))
    setSyncing(false)
  }

  async function saveModel(event: React.FormEvent): Promise<void> {
    event.preventDefault()
    await run(async () => {
      await window.api.loops.saveModel({ newApiKey: apiKey, baseUrl, model })
      setApiKey('')
      setModelOpen(false)
      setNotice('Model settings saved.')
    })
  }

  async function correct(loop: LoopItem, kind: LoopCorrection): Promise<void> {
    setNotice(await window.api.loops.correct(loop.id, kind))
    await load()
  }

  async function add(input: NewLoopRequest): Promise<void> {
    const id = await window.api.loops.add(input)
    setNotice(`Added L${id}. It counts as a missed loop in the report.`)
    await load()
  }

  function decide(suggestion: LoopSuggestion, choice: LoopDecision): void {
    void run(() => window.api.loops.decide(suggestion.id, choice))
  }

  if (!status) {
    return (
      <section className="loops-view" aria-label="Open loops">
        {error ? <p className="error">{error}</p> : <p role="status">Loading…</p>}
      </section>
    )
  }

  const counts: Partial<Record<Tab, number>> = {
    loops: status.openIOwe + status.openOwedToMe,
    decide: status.toDecide
  }
  const showModelForm = modelOpen || !status.modelConfigured

  return (
    <section className="loops-view" aria-label="Open loops">
      <header className="loops-header">
        <div>
          <h2>Open loops</h2>
          <p className="loops-header-meta">
            {status.signedIn
              ? `${status.accountEmail ?? 'Gmail connected'} · read-only · ${
                  status.lastSyncAt === null
                    ? 'never synced'
                    : `synced ${momentLabel(status.lastSyncAt)}`
                }`
              : 'Gmail is not connected for open loops.'}
          </p>
        </div>
        <div className="loops-header-actions">
          {status.signedIn && (
            <button
              type="button"
              className={syncing ? 'refresh-button syncing' : 'refresh-button'}
              aria-busy={syncing}
              disabled={syncing}
              onClick={sync}
            >
              <RefreshCw size={14} strokeWidth={2} aria-hidden="true" />
              Sync loops
            </button>
          )}
          <button
            type="button"
            aria-expanded={showModelForm}
            onClick={() => setModelOpen(!modelOpen)}
          >
            Model settings
          </button>
          {status.signedIn && (
            <button type="button" onClick={() => run(() => window.api.loops.signOut())}>
              Disconnect
            </button>
          )}
        </div>
      </header>

      {error && <p className="error">{error}</p>}
      {notice && (
        <p className="loops-notice" role="status">
          {notice}
        </p>
      )}

      {!status.signedIn && (
        <div className="loops-setup" role="group" aria-label="Connect Gmail for open loops">
          <h3>Connect Gmail, read-only</h3>
          <p>
            Open loops uses its own Google permission that can only read mail. It never sends,
            labels, archives or deletes anything, and it is separate from the inbox sign-in.
          </p>
          {status.googleClientConfigured ? (
            <button type="button" disabled={connecting} onClick={connect}>
              {connecting ? 'Waiting for Google…' : 'Connect Gmail (read-only)'}
            </button>
          ) : (
            <p className="error">
              No Google client is set up yet. Use “Sign in with Google” above first, then come back.
            </p>
          )}
        </div>
      )}

      {showModelForm && (
        <form className="loops-setup" aria-label="Model settings" onSubmit={saveModel}>
          <h3>Model</h3>
          <p>
            {status.modelConfigured
              ? 'The text of each message is sent to this model to find loops.'
              : 'Add an API key so messages can be read for loops. The text of each message is sent to this model.'}
          </p>
          <label>
            API key
            <input
              type="password"
              value={apiKey}
              autoComplete="off"
              required={!status.modelConfigured}
              placeholder={status.modelConfigured ? 'Leave blank to keep the saved key' : ''}
              onChange={(e) => setApiKey(e.target.value)}
            />
          </label>
          <label>
            Base URL
            <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} />
          </label>
          <label>
            Model name
            <input value={model} onChange={(e) => setModel(e.target.value)} />
          </label>
          <button type="submit">Save model settings</button>
        </form>
      )}

      <div className="loops-tabs" role="tablist" aria-label="Open loops sections">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={tab === item.id ? 'active' : undefined}
            onClick={() => openTab(item.id)}
          >
            {item.label}
            {counts[item.id] !== undefined && (
              <span className="loops-count">{counts[item.id]}</span>
            )}
          </button>
        ))}
      </div>

      <div
        className="loops-panel"
        role="tabpanel"
        aria-label={TABS.find((t) => t.id === tab)?.label}
      >
        {tab === 'loops' && (
          <LoopsList
            loops={loops}
            now={now}
            showResolved={showResolved}
            onShowResolved={(show) => {
              setShowResolved(show)
              void load({ showResolved: show })
            }}
            onCorrect={correct}
            onAdd={add}
          />
        )}
        {tab === 'decide' && (
          <LoopsDecide
            suggestions={suggestions}
            showFiled={showFiled}
            onShowFiled={(show) => {
              setShowFiled(show)
              void load({ showFiled: show })
            }}
            onDecide={decide}
          />
        )}
        {tab === 'people' && (
          <LoopsPeople
            people={people}
            selectedId={personId}
            selectedLoops={personLoops}
            now={now}
            onSelect={(person) => {
              const next = person.id === personId ? null : person.id
              setPersonId(next)
              void load({ personId: next })
            }}
            onCorrect={correct}
          />
        )}
        {tab === 'report' && report && (
          <LoopsReport report={report} onDays={(days) => void load({ days })} />
        )}
      </div>
    </section>
  )
}
