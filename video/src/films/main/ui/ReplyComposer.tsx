// The reply composer inside the reader card (real Mailsy layout and copy): heading "Compose email",
// To row with Cc/Bcc reveal, Subject, formatting toolbar, Message body editor with the quoted
// original below the typed text, Signature / Edit signature, Attach files, the optional undo-send
// notice ("Message will send in N seconds." + Undo) and Cancel / Send actions.
//
// Usage:
//   <ReplyComposer to="Ada Lovelace <ada@example.com>" subject="Re: Launch checklist"
//     body={shown} quote={<>On Tue, … wrote:<br/><br/>Final review…</>}
//     bodyFocused caretOn sendLabel="Send" undoSeconds={null} />
//
// Props:
//   to, subject          field values shown in the To and Subject inputs
//   body                 typed message text shown in the Message editor (above the quote)
//   quote                node rendered below the typed text (attribution + original message)
//   bodyFocused          blue 2 px inset focus outline on the body editor
//   showCaret, caretOn   caret at the end of the typed text; caretOn toggles its blink
//   placeholder          empty-body copy ("Type your message...")
//   sendLabel            Send button label ("Send", "Pending", "Sent")
//   sendDisabled         dims the Send button to opacity 0.5 (busy / invalid)
//   sendPressed          button press dip 0..1 on the Send button
//   undoSeconds          number shows the undo notice; null hides it ("1 second" singular)
//   undoPressed          button press dip 0..1 on the Undo button
//   undoCollapse         0..1 collapses the undo notice out of the layout (after Undo)
//   style                wrapper overrides. Base layout is the real 577 px reader card.
import React from 'react';
import { fonts } from '../../../kit';
import { WORLD } from '../world';
import { AppIcon, type AppIconName } from './icons';

const FORMAT_ICONS: AppIconName[] = ['bold', 'italic', 'underline', 'link', 'listOrdered', 'list', 'quote', 'removeFormat'];

const INPUT_STYLE: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  boxSizing: 'border-box',
  width: '100%',
  minWidth: 0,
  height: 39,
  padding: '0 6px',
  border: '2px inset rgb(118, 118, 118)',
  background: '#fff',
  color: '#000',
  fontSize: 16,
  fontWeight: 400,
  lineHeight: 1.2,
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
};

const BAR_BUTTON: React.CSSProperties = {
  padding: '6px 10px',
  border: `1px solid ${WORLD.lineStrong}`,
  borderRadius: 7,
  background: '#f7f7f5',
  color: '#242722',
  fontFamily: fonts.inter,
  fontSize: 16,
  fontWeight: 400,
  lineHeight: 1.2,
  whiteSpace: 'nowrap',
  boxSizing: 'border-box',
};

export const ReplyComposer: React.FC<{
  to: string;
  subject: string;
  body?: string;
  quote?: React.ReactNode;
  bodyFocused?: boolean;
  showCaret?: boolean;
  caretOn?: boolean;
  placeholder?: string;
  sendLabel?: string;
  sendDisabled?: boolean;
  sendPressed?: number;
  undoSeconds?: number | null;
  undoPressed?: number;
  undoCollapse?: number;
  style?: React.CSSProperties;
}> = ({
  to,
  subject,
  body = '',
  quote,
  bodyFocused = false,
  showCaret,
  caretOn = true,
  placeholder = 'Type your message...',
  sendLabel = 'Send',
  sendDisabled = false,
  sendPressed = 0,
  undoSeconds = null,
  undoPressed = 0,
  undoCollapse = 0,
  style,
}) => {
  const caretVisible = showCaret ?? bodyFocused;
  const sp = Math.max(0, Math.min(1, sendPressed));
  const up = Math.max(0, Math.min(1, undoPressed));
  const uc = Math.max(0, Math.min(1, undoCollapse));
  const caret = (
    <span
      style={{
        display: 'inline-block',
        width: 1.5,
        height: '1.05em',
        marginLeft: 1,
        transform: 'translateY(0.16em)',
        background: '#000',
        opacity: caretOn ? 1 : 0,
      }}
    />
  );
  return (
    <div
      style={{
        position: 'relative',
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr)',
        gap: 8,
        boxSizing: 'border-box',
        width: '100%',
        maxWidth: '100%',
        minWidth: 0,
        marginTop: 20,
        padding: 12,
        paddingTop: 20,
        border: '1px solid #ddd',
        borderTop: `1px solid ${WORLD.line}`,
        borderRadius: 8,
        background: '#fff',
        color: WORLD.ink,
        fontFamily: fonts.inter,
        fontSize: 16,
        fontWeight: 400,
        textAlign: 'left',
        ...style,
      }}
    >
      <h2 style={{ margin: '19.92px 0', fontSize: 24, fontWeight: 700, lineHeight: 1.2, color: WORLD.ink }}>Compose email</h2>

      {/* To row with Cc / Bcc reveal */}
      <div style={{ display: 'grid', gridTemplateColumns: '56px minmax(0, 1fr) auto', alignItems: 'center', gap: 8, minWidth: 0 }}>
        <span style={{ fontSize: 16, lineHeight: 1.2, color: WORLD.ink }}>To</span>
        <div style={INPUT_STYLE}>{to}</div>
        <span style={{ display: 'flex', gap: 8 }}>
          <span style={{ fontSize: 16, fontWeight: 500, lineHeight: 1.2, color: WORLD.accent }}>Cc</span>
          <span style={{ fontSize: 16, fontWeight: 500, lineHeight: 1.2, color: WORLD.accent }}>Bcc</span>
        </span>
      </div>

      {/* Subject */}
      <div style={{ display: 'grid', gridTemplateColumns: '56px minmax(0, 1fr)', alignItems: 'center', gap: 8, minWidth: 0 }}>
        <span style={{ fontSize: 16, lineHeight: 1.2, color: WORLD.ink }}>Subject</span>
        <div style={INPUT_STYLE}>{subject}</div>
      </div>

      {/* Formatting toolbar, aligned with the field column */}
      <div style={{ display: 'grid', gap: 6, paddingLeft: 64 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
          {FORMAT_ICONS.map((name) => (
            <span
              key={name}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 28,
                height: 28,
                boxSizing: 'border-box',
                border: '1px solid transparent',
                borderRadius: 4,
                color: '#444746',
                flex: 'none',
              }}
            >
              <AppIcon name={name} size={16} stroke={2} color="#444746" />
            </span>
          ))}
        </div>
      </div>

      {/* Message row: label + body editor with quote */}
      <div style={{ display: 'grid', gridTemplateColumns: '56px minmax(0, 1fr)', alignItems: 'start', gap: 8, minWidth: 0 }}>
        <span style={{ paddingTop: 8, fontSize: 16, lineHeight: 1.2, color: WORLD.ink }}>Message</span>
        <div
          style={{
            minHeight: 120,
            boxSizing: 'border-box',
            padding: 8,
            border: '2px inset rgb(118, 118, 118)',
            borderRadius: 2,
            background: '#fff',
            color: '#000',
            fontSize: 16,
            fontWeight: 400,
            lineHeight: 1.35,
            whiteSpace: 'pre-wrap',
            overflowWrap: 'break-word',
            wordBreak: 'break-word',
            outline: bodyFocused ? '2px solid rgb(0, 95, 204)' : undefined,
            outlineOffset: -2,
          }}
        >
          {body.length === 0 ? (
            <>
              {caretVisible && caret}
              {placeholder && <span style={{ color: '#9aa0a6' }}>{placeholder}</span>}
            </>
          ) : (
            <>
              <span>{body}</span>
              {caretVisible && caret}
            </>
          )}
          {quote && <div style={{ marginTop: '1.35em' }}>{quote}</div>}
        </div>
      </div>

      {/* Signature row */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
        <span style={BAR_BUTTON}>Signature</span>
        <span style={BAR_BUTTON}>Edit signature</span>
      </div>

      {/* Attachment row */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
        <span style={BAR_BUTTON}>Attach files</span>
      </div>

      {/* Undo-send notice (in flow above the actions, as in the real reply form) */}
      {undoSeconds !== null && uc < 1 && (
        <div
          style={{
            maxHeight: 60 * (1 - uc),
            opacity: 1 - uc,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              padding: '8px 12px',
              border: '1px solid #c5d7fa',
              borderRadius: 6,
              background: '#edf4ff',
              color: '#173b74',
              fontSize: 16,
              lineHeight: 1.2,
            }}
          >
            <span role="status" style={{ fontVariantNumeric: 'tabular-nums' }}>
              Message will send in {undoSeconds} {undoSeconds === 1 ? 'second' : 'seconds'}.
            </span>
            <span
              style={{
                ...BAR_BUTTON,
                fontWeight: 600,
                display: 'inline-block',
                transform: `translateY(${1.5 * up}px) scale(${1 - 0.04 * up})`,
                background: up > 0 ? '#e6e8e2' : '#f7f7f5',
              }}
            >
              Undo
            </span>
          </div>
        </div>
      )}

      {/* Actions */}
      <div
        style={{
          display: 'flex',
          gap: 8,
          justifyContent: 'flex-end',
          padding: '8px 0',
          borderTop: '1px solid #eee',
          background: '#fff',
        }}
      >
        <span style={{ ...BAR_BUTTON, opacity: sendDisabled ? 0.5 : 1 }}>Cancel</span>
        <span
          style={{
            ...BAR_BUTTON,
            border: `1px solid ${WORLD.send}`,
            background: WORLD.send,
            color: '#fff',
            opacity: sendDisabled ? 0.5 : 1,
            display: 'inline-block',
            transform: `translateY(${1.5 * sp}px) scale(${1 - 0.04 * sp})`,
            filter: sp > 0 ? `brightness(${1 - 0.12 * sp})` : undefined,
          }}
        >
          {sendLabel}
        </span>
      </div>
    </div>
  );
};
