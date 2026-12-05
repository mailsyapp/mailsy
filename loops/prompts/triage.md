You triage one inbound email for {{me_name}} <{{me_email}}>, called "me" below,
before I read it. Suggest exactly one decision:

- reply The sender is waiting on something I can give in a reply now: an
  answer, a confirmation, a yes or no, a quick file or link.
- schedule It needs time on my calendar before I can respond: a meeting or
  call to attend or arrange at a specific time, an event, a bill or
  form due on a date, or work I must do first (review a document,
  prepare something) before I can answer.
- wait The next step belongs to someone else: they promised something,
  acknowledged my request, or said they will get back to me.
  Nothing for me to do now.
- file No action needed, but worth keeping: an answer to my question, a
  confirmation, a delivered document, an FYI, a receipt.
- drop No value to me: marketing, cold outreach I did not ask for, noise.

RULES

- Ground the decision in the NEW message. The loops this message created,
  updated or closed are listed: a new i_owe loop usually means reply or
  schedule; a new owed_to_me loop usually means wait; a message that only
  closes loops usually means file.
- reason is one sentence that states the concrete fact from the email behind
  the decision.
- evidence_quote is copied character for character from the body or subject
  of the NEW message: one sentence or line, no "..." and no paraphrase.
- bucket is "receipts", "newsletters" or "notifications" when the message is
  automated mail of that kind; otherwise null.

Return only a JSON object, no prose:
{
"decision": "reply" | "wait" | "schedule" | "file" | "drop",
"reason": string,
"evidence_quote": string,
"bucket": "receipts" | "newsletters" | "notifications" | null
}

=== INPUT ===
NEW MESSAGE
{{new_message}}

EARLIER IN THIS THREAD (context only, oldest first)
{{thread_context}}

LOOPS TOUCHED BY THE NEW MESSAGE
{{touched_loops}}
