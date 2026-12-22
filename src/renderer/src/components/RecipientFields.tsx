import { useId, useState } from 'react'
import type { RecipientLines } from '../../../shared/types'
import { RecipientAutocompleteInput } from './RecipientAutocompleteInput'

type RecipientFieldsProps = {
  to: string
  cc: string
  bcc: string
  onChange: (patch: RecipientLines) => void
  autoFocus?: boolean
}

export function RecipientFields({
  to,
  cc,
  bcc,
  onChange,
  autoFocus
}: RecipientFieldsProps): React.JSX.Element {
  const [ccOpen, setCcOpen] = useState(Boolean(cc))
  const [bccOpen, setBccOpen] = useState(Boolean(bcc))
  const showCc = ccOpen || cc.trim() !== ''
  const showBcc = bccOpen || bcc.trim() !== ''
  const toId = useId()
  const ccId = useId()
  const bccId = useId()

  return (
    <>
      <div className="composerField composerField-reveal">
        <label htmlFor={toId}>To</label>
        <RecipientAutocompleteInput
          id={toId}
          label="To"
          value={to}
          onChange={(value) => onChange({ to: value })}
          autoFocus={autoFocus}
        />
        {(!showCc || !showBcc) && (
          <span className="composerReveal">
            {!showCc && (
              <button type="button" onClick={() => setCcOpen(true)}>
                Cc
              </button>
            )}
            {!showBcc && (
              <button type="button" onClick={() => setBccOpen(true)}>
                Bcc
              </button>
            )}
          </span>
        )}
      </div>
      {showCc && (
        <div className="composerField">
          <label htmlFor={ccId}>Cc</label>
          <RecipientAutocompleteInput
            id={ccId}
            label="Cc"
            value={cc}
            onChange={(value) => onChange({ cc: value })}
          />
        </div>
      )}
      {showBcc && (
        <div className="composerField">
          <label htmlFor={bccId}>Bcc</label>
          <RecipientAutocompleteInput
            id={bccId}
            label="Bcc"
            value={bcc}
            onChange={(value) => onChange({ bcc: value })}
          />
        </div>
      )}
    </>
  )
}
