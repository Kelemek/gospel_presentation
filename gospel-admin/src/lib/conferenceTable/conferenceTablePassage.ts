export function scripturePlainTextToHtml(text: string): string {
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
  return escaped
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${paragraph.replace(/\n/g, '<br>')}</p>`)
    .join('')
}

export async function fetchConferenceTablePassage(
  reference: string,
  translation: string
): Promise<{ reference: string; text: string } | { error: string }> {
  try {
    const params = new URLSearchParams({ reference, translation })
    const response = await fetch(`/api/scripture?${params.toString()}`)
    const body = (await response.json()) as { text?: unknown; reference?: unknown }
    if (!response.ok || typeof body.text !== 'string' || !body.text.trim()) {
      return { error: 'Could not load the passage. You can still read it from the button below.' }
    }
    return {
      reference: typeof body.reference === 'string' && body.reference.trim() ? body.reference : reference,
      text: body.text,
    }
  } catch {
    return { error: 'Could not load the passage. You can still read it from the button below.' }
  }
}
