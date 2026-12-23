// The Mailsy compose editor in its fill layout ("New email"), matching the real renderer
// (src/renderer/src/components/ComposeEditor.tsx, RecipientFields.tsx, ComposerBody.tsx,
// AttachmentChips.tsx, UndoSendNotice.tsx and src/renderer/src/assets/main.css; measured from
// the 900×670 reference shots). Logical size 577 × 622, placed at (24, 24) in the 625 × 670
// content pane of the 900 × 670 app window:
//   heading 24 px / 700 "New email" (UA h2 margins 19.92 px)
//   To row 56 px label + autocomplete input (2 px inset #767676, 8 px padding, 16 px, 39 px)
//   + blue Cc / Bcc reveal links; Subject row the same input; formatting toolbar 8 icons
//   (28 × 28, #444746) padded 64 px; Message row with body editor (min-height 128 px, UA
//   focus outline rgb(0, 95, 204) inset 2 px, placeholder "Type your message..."); Signature /
//   Edit signature buttons (16 px UA fill buttons, 39 px); attachment bar (chip + Attach files);
//   plain 16 px status paragraph ("Draft saved.", with its period — never a badge); inline
//   undo-send notice ("Message will send in N seconds." + Undo); Cancel / Send UA action
//   buttons (13.333 px UA font, 35 px tall, right aligned).
//
// Usage:
//   <ComposeEditor to="Ada Lovelace <ada@example.com>, " subject="Launch checklist"
//     focus="subject" caretP={0.8} suggestions={SUGGESTIONS} suggestOpenP={0}
//     attachment={{ filename: 'rollback-plan.pdf', size: '1.2 MB' }} attachmentAppear={1}
//     attachReflow={1} status="saved" statusSpace={1} statusTextOpacity={1}
//     sendLabel="Send" undo={{ seconds: 5 }} undoSpace={0} />
// Props:
//   to, subject, body          field values (empty body shows the placeholder)
//   focus                      'to' | 'subject' | 'body' | null — UA focus ring + caret there
//   caretP                     0..1 caret blink visibility for the focused text field
//   suggestions                recipient autocomplete rows { name, email }
//   suggestOpenP               list unfold 0..1 (0 hidden)
//   suggestActive, suggestActiveP  highlighted row index and its 0..1 highlight arrival
//   attachment                 { filename, size } | null (chip in the attachment bar)
//   attachmentAppear           0..1 chip pop-in (above 1 overshoots; cut on at the attach cue)
//   attachReflow               0..1 space made for the chip (slides Attach files right)
//   attachPress                0..1 press dip on the Attach files button
//   status                     'saved' | null (plain paragraph copy)
//   statusSpace                0..1 reflow space for the status paragraph
//   statusTextOpacity          0..1 visibility of the plain paragraph (big output covers it)
//   placeholderOpacity         body placeholder opacity (fade under the big "Draft saved.")
//   sendLabel                  'Send' | 'Pending' | 'Sent'; sendDisabled dims/disables it
//   sendPress                  0..1 press dip on the Send button
//   undo                       null | { seconds: number } — inline UndoSendNotice
//   undoSpace, undoOpacity     0..1 reflow space and fade for the inline notice
//   overlay                    optional node in composer coordinates, above the form
//   style                      outer card transform (open / detach choreography)
import React from 'react';
import { clamp, fonts, useTextWidth } from '../../../kit';
import { WORLD } from '../world';
import { AttachmentChip } from './AttachmentChip';
import { RecipientAutocomplete, type RecipientSuggestion } from './RecipientAutocomplete';
import { AppIcon, type AppIconName } from './icons';

const CARD_W = 577;
const CARD_H = 622;
const BORDER = 1;
const PAD = 12;
const CONTENT_X = BORDER + PAD; // 13
const CONTENT_TOP = BORDER + PAD; // 13
const CONTENT_W = CARD_W - 2 * (BORDER + PAD); // 551
const CONTENT_BOTTOM = CARD_H - BORDER - PAD; // 609
const LABEL_W = 56;
const COL_GAP = 8;
const FIELD_X = CONTENT_X + LABEL_W + COL_GAP; // 77
const FIELD_W = CONTENT_W - LABEL_W - COL_GAP; // 487
const INPUT_H = 39;
const GAP = 8;
const H2_MT = 19.92;
const H2_H = 24 * 1.15; // 27.6
const H2_BLOCK = H2_H + 2 * H2_MT; // 67.44
const TO_Y = CONTENT_TOP + H2_BLOCK + GAP; // 88.44
const SUBJECT_Y = TO_Y + INPUT_H + GAP; // 135.44
const TOOLBAR_Y = SUBJECT_Y + INPUT_H + GAP; // 182.44
const TOOLBAR_H = 28;
const MESSAGE_Y = TOOLBAR_Y + TOOLBAR_H + GAP; // 218.44
const UA_BTN_H = 39.2;
const STATUS_LINE = 19.2;
const STATUS_MARGIN = 16;
const STATUS_H = STATUS_MARGIN * 2 + STATUS_LINE; // 51.2
const UNDO_H = 57.2;
const ACTION_BTN_H = 35.3;
const ACTIONS_H = 1 + 8 + 8 + ACTION_BTN_H; // 52.3
const ACTIONS_Y = CONTENT_BOTTOM - ACTIONS_H; // 556.7
// Message body height with the status paragraph present (undo absent): 176.66 px
const BODY_H = ACTIONS_Y - GAP - STATUS_H - GAP - UA_BTN_H - GAP - UA_BTN_H - GAP - MESSAGE_Y;

/** Logical layout in composer-card coordinates (origin = card top-left), for keycap targets. */
export const COMPOSE_LAYOUT = {
  w: CARD_W,
  h: CARD_H,
  toInput: { x: FIELD_X, y: TO_Y, h: INPUT_H },
  subject: { x: FIELD_X, y: SUBJECT_Y, h: INPUT_H },
  body: { x: FIELD_X, y: MESSAGE_Y, w: FIELD_W, h: BODY_H },
  /** Centre of the clean message box where the big "Draft saved." holds. */
  outputCenter: { x: FIELD_X + FIELD_W / 2, y: MESSAGE_Y + BODY_H / 2 },
  /** Top-left of the plain status paragraph text line (font 16 px, line-height 1.2). */
  statusText: { x: CONTENT_X, y: ACTIONS_Y - GAP - STATUS_H + STATUS_MARGIN },
  /** Centre of the Send action button. */
  sendButton: { x: CARD_W - BORDER - PAD - 32, y: ACTIONS_Y + 1 + 8 + ACTION_BTN_H / 2 },
} as const;

const UA_FILL_BUTTON: React.CSSProperties = {
  fontFamily: fonts.inter,
  fontSize: 16,
  fontWeight: 400,
  lineHeight: 1.2,
  padding: '8px 14px',
  height: UA_BTN_H,
  boxSizing: 'border-box',
  cursor: 'pointer',
  flex: 'none',
};

const UA_ACTION_BUTTON: React.CSSProperties = {
  fontSize: 13.333,
  lineHeight: '15.3px',
  padding: '8px 14px',
  height: ACTION_BTN_H,
  boxSizing: 'border-box',
  cursor: 'pointer',
};

const FORMAT_BUTTONS: { icon: AppIconName; label: string }[] = [
  { icon: 'bold', label: 'Bold' },
  { icon: 'italic', label: 'Italic' },
  { icon: 'underline', label: 'Underline' },
  { icon: 'link', label: 'Link' },
  { icon: 'listOrdered', label: 'Numbered list' },
  { icon: 'list', label: 'Bulleted list' },
  { icon: 'quote', label: 'Quote' },
  { icon: 'removeFormat', label: 'Remove formatting' },
];

const inputBoxStyle = (focused: boolean): React.CSSProperties => ({
  position: 'relative',
  height: INPUT_H,
  boxSizing: 'border-box',
  padding: '0 8px',
  display: 'flex',
  alignItems: 'center',
  border: '2px inset rgb(118, 118, 118)',
  borderRadius: 0,
  background: '#ffffff',
  color: '#000000',
  fontFamily: fonts.inter,
  fontSize: 16,
  fontWeight: 400,
  lineHeight: 1.2,
  whiteSpace: 'pre',
  overflow: 'hidden',
  boxShadow: focused ? '0 0 0 1px rgb(16, 16, 16)' : undefined,
});

const Caret: React.FC<{ visible: number }> = ({ visible }) => (
  <span
    style={{
      display: 'inline-block',
      width: 1,
      height: 18,
      marginLeft: 1,
      background: '#000000',
      opacity: clamp(visible),
      flex: 'none',
    }}
  />
);

/** The inline undo-send notice (`.undoSendNotice`) reused by the composer and the window strip. */
export const UndoSendNotice: React.FC<{ seconds: number; style?: React.CSSProperties }> = ({ seconds, style }) => (
  <div
    style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 8,
      height: UNDO_H,
      boxSizing: 'border-box',
      padding: '8px 12px',
      border: '1px solid #c5d7fa',
      borderRadius: 6,
      background: '#edf4ff',
      color: '#173b74',
      fontFamily: fonts.inter,
      fontSize: 16,
      fontWeight: 400,
      lineHeight: 1.2,
      ...style,
    }}
  >
    <span style={{ whiteSpace: 'nowrap' }}>
      Message will send in {seconds} {seconds === 1 ? 'second' : 'seconds'}.
    </span>
    <button
      type="button"
      style={{
        fontFamily: fonts.inter,
        fontSize: 16,
        fontWeight: 600,
        lineHeight: 1.2,
        padding: '8px 14px',
        height: 39.2,
        boxSizing: 'border-box',
        cursor: 'pointer',
        flex: 'none',
      }}
    >
      Undo
    </button>
  </div>
);

export const ComposeEditor: React.FC<{
  to: string;
  subject: string;
  body?: string;
  focus?: 'to' | 'subject' | 'body' | null;
  caretP?: number;
  suggestions?: RecipientSuggestion[];
  suggestOpenP?: number;
  suggestActive?: number;
  suggestActiveP?: number;
  attachment?: { filename: string; size: string } | null;
  attachmentAppear?: number;
  attachReflow?: number;
  attachPress?: number;
  status?: 'saved' | null;
  statusSpace?: number;
  statusTextOpacity?: number;
  placeholderOpacity?: number;
  sendLabel?: string;
  sendDisabled?: boolean;
  sendPress?: number;
  undo?: { seconds: number } | null;
  undoSpace?: number;
  undoOpacity?: number;
  overlay?: React.ReactNode;
  style?: React.CSSProperties;
}> = ({
  to,
  subject,
  body = '',
  focus = null,
  caretP = 1,
  suggestions = [],
  suggestOpenP = 0,
  suggestActive = -1,
  suggestActiveP = 1,
  attachment = null,
  attachmentAppear = 1,
  attachReflow = 0,
  attachPress = 0,
  status = null,
  statusSpace = 0,
  statusTextOpacity = 1,
  placeholderOpacity = 1,
  sendLabel = 'Send',
  sendDisabled = false,
  sendPress = 0,
  undo = null,
  undoSpace = 0,
  undoOpacity = 1,
  overlay,
  style,
}) => {
  const chipTextStyle: React.CSSProperties = { fontFamily: fonts.inter, fontSize: 12, fontWeight: 400, lineHeight: 1.2 };
  const nameW = useTextWidth(attachment?.filename ?? '', chipTextStyle);
  const sizeW = useTextWidth(attachment?.size ?? '', chipTextStyle);
  const xW = useTextWidth('×', chipTextStyle);
  // filename + gap 6 + size + gap 6 + × (+ 2 px button padding each side) + padding 16 + border 2
  const chipW = nameW + sizeW + xW + 6 + 6 + 4 + 16 + 2;
  const chipShown = !!attachment && attachmentAppear > 0.001;
  const statusP = clamp(statusSpace);
  const undoP = clamp(undoSpace);

  return (
    <div
      style={{
        position: 'relative',
        width: CARD_W,
        height: CARD_H,
        boxSizing: 'border-box',
        padding: PAD,
        border: `1px solid #dddddd`,
        borderRadius: 8,
        background: '#ffffff',
        color: WORLD.ink,
        fontFamily: fonts.inter,
        fontSize: 16,
        fontWeight: 400,
        lineHeight: 1.2,
        display: 'flex',
        flexDirection: 'column',
        gap: GAP,
        overflow: 'hidden',
        ...style,
      }}
    >
      <h2
        style={{
          margin: `${H2_MT}px 0`,
          fontSize: 24,
          fontWeight: 700,
          lineHeight: 1.15,
          letterSpacing: 0,
          color: WORLD.ink,
        }}
      >
        New email
      </h2>

      {/* To row */}
      <div style={{ display: 'grid', gridTemplateColumns: `${LABEL_W}px minmax(0, 1fr) auto`, alignItems: 'center', gap: COL_GAP, minWidth: 0, flex: 'none' }}>
        <span style={{ fontSize: 16, lineHeight: 1.2, color: WORLD.ink }}>To</span>
        <RecipientAutocomplete
          value={to}
          suggestions={suggestions}
          openP={suggestOpenP}
          active={suggestActive}
          activeP={suggestActiveP}
          focused={focus === 'to'}
          caretP={caretP}
        />
        <span style={{ display: 'flex', gap: 8, flex: 'none' }}>
          <span style={{ fontSize: 16, fontWeight: 500, lineHeight: 1.2, color: WORLD.accent }}>Cc</span>
          <span style={{ fontSize: 16, fontWeight: 500, lineHeight: 1.2, color: WORLD.accent }}>Bcc</span>
        </span>
      </div>

      {/* Subject row */}
      <div style={{ display: 'grid', gridTemplateColumns: `${LABEL_W}px minmax(0, 1fr)`, alignItems: 'center', gap: COL_GAP, minWidth: 0, flex: 'none' }}>
        <span style={{ fontSize: 16, lineHeight: 1.2, color: WORLD.ink }}>Subject</span>
        <div style={inputBoxStyle(focus === 'subject')}>
          <span style={{ whiteSpace: 'pre' }}>{subject}</span>
          <Caret visible={focus === 'subject' ? caretP : 0} />
        </div>
      </div>

      {/* Formatting toolbar */}
      <div style={{ display: 'grid', gap: 6, paddingLeft: LABEL_W + COL_GAP, flex: 'none', height: TOOLBAR_H }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
          {FORMAT_BUTTONS.map((b) => (
            <span
              key={b.icon}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 28,
                height: 28,
                padding: 0,
                border: '1px solid transparent',
                borderRadius: 4,
                background: 'none',
                color: WORLD.inkSoft,
                boxSizing: 'border-box',
              }}
            >
              <AppIcon name={b.icon} size={16} stroke={2} color={WORLD.inkSoft} />
            </span>
          ))}
        </div>
      </div>

      {/* Message row (flexes to fill the card; shrinks smoothly when status / undo enter) */}
      <div style={{ display: 'flex', alignItems: 'stretch', gap: COL_GAP, flex: 1, minHeight: 0, minWidth: 0 }}>
        <span style={{ flex: `0 0 ${LABEL_W}px`, paddingTop: 8, fontSize: 16, lineHeight: 1.2, color: WORLD.ink, boxSizing: 'border-box' }}>
          Message
        </span>
        <div
          style={{
            flex: 1,
            minWidth: 0,
            position: 'relative',
            boxSizing: 'border-box',
            padding: 8,
            border: '2px inset rgb(118, 118, 118)',
            borderRadius: 2,
            background: '#ffffff',
            color: '#000000',
            fontFamily: fonts.inter,
            fontSize: 16,
            fontWeight: 400,
            lineHeight: 1.2,
            whiteSpace: 'pre-wrap',
            overflowWrap: 'break-word',
            wordBreak: 'break-word',
            overflow: 'hidden',
            outline: focus === 'body' ? '2px solid rgb(0, 95, 204)' : undefined,
            outlineOffset: focus === 'body' ? -2 : undefined,
          }}
        >
          {body ? (
            body
          ) : (
            <span style={{ position: 'absolute', left: 8, top: 8, color: WORLD.faint, opacity: clamp(placeholderOpacity) }}>
              Type your message...
            </span>
          )}
        </div>
      </div>

      {/* Signature bar */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, flex: 'none' }}>
        <button type="button" style={UA_FILL_BUTTON}>
          Signature
        </button>
        <button type="button" style={UA_FILL_BUTTON}>
          Edit signature
        </button>
      </div>

      {/* Attachment bar: chip slot (width reflows) + Attach files */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', flex: 'none', height: UA_BTN_H, minWidth: 0 }}>
        <div
          style={{
            position: 'relative',
            width: chipW * clamp(attachReflow),
            height: 24,
            marginRight: 6 * clamp(attachReflow),
            flex: 'none',
          }}
        >
          {chipShown && attachment && (
            <div style={{ position: 'absolute', left: 0, top: '50%', transform: 'translateY(-50%)' }}>
              <AttachmentChip filename={attachment.filename} size={attachment.size} appear={attachmentAppear} />
            </div>
          )}
        </div>
        <button
          type="button"
          style={{
            ...UA_FILL_BUTTON,
            transform: `scale(${1 - 0.045 * attachPress}) translateY(${1.5 * attachPress}px)`,
            filter: attachPress > 0.02 ? `brightness(${1 - 0.04 * attachPress})` : undefined,
          }}
        >
          Attach files
        </button>
      </div>

      {/* Plain status paragraph ("Draft saved.") with animated space (negative margins cancel flex gaps at 0) */}
      <div
        style={{
          height: STATUS_H * statusP,
          marginTop: -GAP * (1 - statusP),
          marginBottom: -GAP * (1 - statusP),
          overflow: 'hidden',
          flex: 'none',
        }}
      >
        {status === 'saved' && (
          <p
            style={{
              margin: `${STATUS_MARGIN}px 0`,
              fontSize: 16,
              fontWeight: 400,
              lineHeight: 1.2,
              color: WORLD.ink,
              opacity: clamp(statusTextOpacity),
            }}
          >
            Draft saved.
          </p>
        )}
      </div>

      {/* Inline undo-send notice */}
      <div
        style={{
          height: UNDO_H * undoP,
          marginTop: -GAP * (1 - undoP),
          marginBottom: -GAP * (1 - undoP),
          overflow: 'hidden',
          flex: 'none',
          opacity: clamp(undoOpacity),
        }}
      >
        {undo && <UndoSendNotice seconds={undo.seconds} />}
      </div>

      {/* Actions */}
      <div
        style={{
          display: 'flex',
          gap: 8,
          justifyContent: 'flex-end',
          alignItems: 'center',
          padding: '8px 0',
          borderTop: `1px solid ${WORLD.lineSoft}`,
          background: '#ffffff',
          height: ACTIONS_H,
          boxSizing: 'border-box',
          flex: 'none',
        }}
      >
        <button type="button" style={UA_ACTION_BUTTON}>
          Cancel
        </button>
        <button
          type="button"
          disabled={sendDisabled}
          style={{
            ...UA_ACTION_BUTTON,
            transform: `scale(${1 - 0.055 * sendPress}) translateY(${1.6 * sendPress}px)`,
          }}
        >
          {sendLabel}
        </button>
      </div>

      {overlay && <div style={{ position: 'absolute', inset: 0, zIndex: 30, pointerEvents: 'none' }}>{overlay}</div>}
    </div>
  );
};
