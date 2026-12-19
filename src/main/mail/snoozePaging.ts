type Cursor = string | null | undefined
type Page = { threads?: { id?: string | null }[]; nextPageToken?: string | null }
type ReadPage = (cursor: string | undefined) => Promise<Page>

function readCursor(token: string | null | undefined): [Cursor, Cursor] {
  if (token == null) return [undefined, undefined]
  const parsed: unknown = JSON.parse(token)
  if (
    !Array.isArray(parsed) ||
    parsed.length !== 2 ||
    parsed.some((value) => value !== null && typeof value !== 'string')
  ) {
    throw new Error('Invalid Snoozed page token')
  }
  return [parsed[0], parsed[1]]
}

export async function readSnoozedPage(
  token: string | null | undefined,
  readNative: ReadPage,
  readEmulated: ReadPage | null
): Promise<{ ids: string[]; nextPageToken: string | null }> {
  const [native, emulated] = readCursor(token)
  const pages = await Promise.all([
    native === null ? null : readNative(native),
    emulated === null || !readEmulated ? null : readEmulated(emulated)
  ])
  const cursors = pages.map((page) => page?.nextPageToken ?? null)
  const ids = pages.flatMap((page) =>
    (page?.threads ?? []).flatMap(({ id }) => (id?.trim() ? [id] : []))
  )
  return {
    ids: [...new Set(ids)],
    nextPageToken: cursors.some((cursor) => cursor !== null) ? JSON.stringify(cursors) : null
  }
}
