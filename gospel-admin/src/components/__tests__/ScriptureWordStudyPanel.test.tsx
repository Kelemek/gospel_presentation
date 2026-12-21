import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ScriptureWordStudyPanel from '@/components/ScriptureWordStudyPanel'
import { capturePostHogEvent } from '@/lib/posthog-analytics'
import {
  readWordStudyLexiconDetailFromStorage,
  writeWordStudyLexiconDetailToStorage,
} from '@/lib/wordStudyLexiconDetailStorage'

jest.mock('@/components/ScriptureHoverModal', () => {
  return function MockScriptureHoverModal({
    children,
    reference,
  }: {
    children: React.ReactNode
    reference: string
  }) {
    return <div data-testid={`hover-${reference}`}>{children}</div>
  }
})

jest.mock('@/lib/posthog-analytics', () => ({
  capturePostHogEvent: jest.fn(),
}))

function lexiconFetchUrls(): string[] {
  return (global.fetch as jest.Mock).mock.calls
    .map((args) => String(args[0]))
    .filter((url) => url.includes('/api/scripture/lexicon'))
}

describe('ScriptureWordStudyPanel', () => {
  beforeEach(() => {
    localStorage.clear()
    global.fetch = jest.fn(async (url: string | URL) => {
      const u = String(url)
      if (u.includes('/api/scripture/word-study')) {
        return {
          ok: true,
          json: async () => ({
            reference: 'Romans 12:2',
            passageKey: 'ROM.12.2',
            stepRef: 'Rom.12.2',
            language: 'grc',
            words: [
              {
                position: 8,
                text: 'μεταμορφοῦσθε',
                transliteration: 'metamorphousthe',
                strongs: 'G3339',
                gloss: 'do be transformed',
              },
            ],
            verses: [
              {
                verse: 2,
                passageKey: 'ROM.12.2',
                stepRef: 'Rom.12.2',
                words: [
                  {
                    position: 8,
                    text: 'μεταμορφοῦσθε',
                    transliteration: 'metamorphousthe',
                    strongs: 'G3339',
                    gloss: 'do be transformed',
                  },
                ],
              },
            ],
          }),
        } as Response
      }
      if (u.includes('/api/scripture/lexicon')) {
        const detail = u.includes('detail=full') ? 'full' : 'brief'
        return {
          ok: true,
          json: async () => ({
            strongs: 'G3339',
            language: 'grc',
            gloss: 'to transform',
            definition: 'to transform',
            source: detail === 'full' ? 'TFLSJ' : 'TBESG',
            detail,
          }),
        } as Response
      }
      if (u.includes('/api/scripture/concordance')) {
        return {
          ok: true,
          json: async () => ({
            strongs: 'G3339',
            language: 'grc',
            total: 2,
            offset: 0,
            limit: 50,
            occurrences: [
              { passageKey: 'ROM.12.2', reference: 'Romans 12:2', position: 8 },
              { passageKey: 'ROM.12.3', reference: 'Romans 12:3', position: 1 },
            ],
          }),
        } as Response
      }
      return { ok: false, json: async () => ({}) } as Response
    }) as typeof fetch
  })

  it('renders nothing when disabled', () => {
    const { container } = render(
      <ScriptureWordStudyPanel reference="Romans 12:2" enabled={false} />
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('loads and shows words when enabled', async () => {
    render(<ScriptureWordStudyPanel reference="Romans 12:2" enabled />)
    await waitFor(() => {
      expect(screen.getByText('μεταμορφοῦσθε')).toBeInTheDocument()
    })
    expect(screen.getByText('G3339')).toBeInTheDocument()
  })

  it('shows verse labels when multiple verses are returned', async () => {
    ;(global.fetch as jest.Mock).mockImplementation(async (url: string | URL) => {
      if (String(url).includes('/api/scripture/word-study')) {
        return {
          ok: true,
          json: async () => ({
            reference: 'Romans 12:2-3',
            passageKey: 'ROM.12.2',
            stepRef: 'Rom.12.2-3',
            language: 'grc',
            words: [],
            verses: [
              {
                verse: 2,
                passageKey: 'ROM.12.2',
                stepRef: 'Rom.12.2',
                words: [{ position: 1, text: 'καὶ', strongs: 'G2532', gloss: 'and' }],
              },
              {
                verse: 3,
                passageKey: 'ROM.12.3',
                stepRef: 'Rom.12.3',
                words: [{ position: 1, text: 'λέγω', strongs: 'G3004', gloss: 'to speak' }],
              },
            ],
          }),
        } as Response
      }
      return { ok: false, json: async () => ({}) } as Response
    })
    render(<ScriptureWordStudyPanel reference="Romans 12:2-3" enabled />)
    await waitFor(() => {
      expect(screen.getByText('Verse 2')).toBeInTheDocument()
      expect(screen.getByText('Verse 3')).toBeInTheDocument()
    })
  })

  it('expands lexicon on word click', async () => {
    const user = userEvent.setup()
    render(<ScriptureWordStudyPanel reference="Romans 12:2" enabled />)
    await waitFor(() => expect(screen.getByText('G3339')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /G3339/i }))
    await waitFor(() => {
      expect(screen.getByText('Source: TBESG (brief)')).toBeInTheDocument()
    })
  })

  it('opens lexicon for Hebrew words when strongs/gloss were swapped in import', async () => {
    const swappedImportWord = {
      position: 1,
      text: 'אַתָּה',
      transliteration: 'a.Tah',
      strongs: 'you',
      gloss: '{H0859A}',
    }
    const wordStudyPayload = {
      reference: 'Deuteronomy 4:35',
      passageKey: 'DEU.4.35',
      stepRef: 'Deu.4.35',
      language: 'heb' as const,
      words: [swappedImportWord],
      verses: [
        {
          verse: 35,
          passageKey: 'DEU.4.35',
          stepRef: 'Deu.4.35',
          words: [swappedImportWord],
        },
      ],
    }

    ;(global.fetch as jest.Mock).mockImplementation(async (url: string | URL) => {
      const u = String(url)
      if (u.includes('/api/scripture/word-study')) {
        return {
          ok: true,
          json: async () => wordStudyPayload,
        } as Response
      }
      if (u.includes('/api/scripture/lexicon')) {
        return {
          ok: true,
          json: async () => ({
            strongs: 'H859',
            language: 'heb',
            lemma: 'אַ֫יִן',
            transliteration: 'a.yin',
            gloss: 'nothing',
            definition: 'nothingness; non-existence',
            source: 'TBESH',
            detail: 'brief',
          }),
        } as Response
      }
      return { ok: false, json: async () => ({}) } as Response
    })
    const user = userEvent.setup()
    render(<ScriptureWordStudyPanel reference="Deuteronomy 4:35" enabled embedded />)
    await waitFor(() => {
      expect(screen.getByText('a.Tah')).toBeInTheDocument()
      expect(screen.getByText('H859')).toBeInTheDocument()
    })
    await user.click(screen.getByRole('button', { name: /אַתָּה.*a\.Tah.*you.*H859/i }))
    await waitFor(() => {
      expect(screen.getByRole('region', { name: 'Lexicon definition' })).toBeInTheDocument()
      expect(screen.getByText('Source: TBESH (brief)')).toBeInTheDocument()
      expect(screen.getByText('nothingness; non-existence')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /^Full$/i })).not.toBeInTheDocument()
      const lexiconRegion = screen.getByRole('region', { name: 'Lexicon definition' })
      expect(lexiconRegion).toHaveTextContent('Lemma')
      expect(lexiconRegion).toHaveTextContent('Transliteration')
      expect(lexiconRegion).toHaveTextContent('Gloss')
      expect(lexiconRegion).toHaveTextContent('Definition')
    })
    const lemmaLine = screen.getByText('אַ֫יִן')
    const translitLine = screen.getByText('a.yin')
    expect(lemmaLine).toHaveAttribute('dir', 'rtl')
    expect(translitLine).toHaveAttribute('dir', 'ltr')
    expect(lemmaLine.tagName).toBe('P')
    expect(translitLine.tagName).toBe('P')
    expect(lemmaLine.textContent).not.toContain('a.yin')
  })

  it('shows server message when word study returns 503 without data', async () => {
    const message = 'Word study data is not installed on this server.'
    ;(global.fetch as jest.Mock).mockImplementation(async (url: string | URL) => {
      if (String(url).includes('/api/scripture/word-study')) {
        return {
          ok: false,
          status: 503,
          json: async () => ({
            unavailableReason: message,
            error: message,
            verses: [],
          }),
        } as Response
      }
      return { ok: false, json: async () => ({}) } as Response
    })

    render(<ScriptureWordStudyPanel reference="Romans 12:2" enabled />)
    await waitFor(() => {
      expect(screen.getByText(message)).toBeInTheDocument()
    })
  })

  it('shows unavailableReason on failed responses when error is omitted', async () => {
    const message = 'Word study data is not installed on this server.'
    ;(global.fetch as jest.Mock).mockImplementation(async (url: string | URL) => {
      if (String(url).includes('/api/scripture/word-study')) {
        return {
          ok: false,
          status: 503,
          json: async () => ({
            unavailableReason: message,
            verses: [],
          }),
        } as Response
      }
      return { ok: false, json: async () => ({}) } as Response
    })

    render(<ScriptureWordStudyPanel reference="Romans 12:2" enabled />)
    await waitFor(() => {
      expect(screen.getByText(message)).toBeInTheDocument()
    })
  })

  it('dedupes concordance list to one row per verse', async () => {
    ;(global.fetch as jest.Mock).mockImplementation(async (url: string | URL) => {
      const u = String(url)
      if (u.includes('/api/scripture/word-study')) {
        return {
          ok: true,
          json: async () => ({
            reference: 'Romans 12:2',
            passageKey: 'ROM.12.2',
            stepRef: 'Rom.12.2',
            language: 'grc',
            words: [
              {
                position: 8,
                text: 'μεταμορφοῦσθε',
                transliteration: 'metamorphousthe',
                strongs: 'G3339',
                gloss: 'do be transformed',
              },
            ],
            verses: [
              {
                verse: 2,
                passageKey: 'ROM.12.2',
                stepRef: 'Rom.12.2',
                words: [
                  {
                    position: 8,
                    text: 'μεταμορφοῦσθε',
                    strongs: 'G3339',
                    gloss: 'do be transformed',
                  },
                ],
              },
            ],
          }),
        } as Response
      }
      if (u.includes('/api/scripture/lexicon')) {
        return {
          ok: true,
          json: async () => ({
            strongs: 'G3339',
            language: 'grc',
            gloss: 'to transform',
            definition: 'to transform',
            source: 'TBESG',
            detail: 'brief',
          }),
        } as Response
      }
      if (u.includes('/api/scripture/concordance')) {
        return {
          ok: true,
          json: async () => ({
            strongs: 'G3339',
            language: 'grc',
            total: 3,
            offset: 0,
            limit: 50,
            occurrences: [
              { passageKey: '1CH.11.2', reference: '1 Chronicles 11:2', position: 1, gloss: 'you' },
              { passageKey: '1CH.11.2', reference: '1 Chronicles 11:2', position: 4, gloss: 'you' },
              { passageKey: 'ROM.12.3', reference: 'Romans 12:3', position: 1 },
            ],
          }),
        } as Response
      }
      return { ok: false, json: async () => ({}) } as Response
    })
    const user = userEvent.setup()
    render(<ScriptureWordStudyPanel reference="Romans 12:2" enabled />)
    await waitFor(() => expect(screen.getByText('G3339')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /G3339/i }))
    await user.click(await screen.findByRole('button', { name: /^Concordance$/i }))
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /1 Chronicles 11:2/i })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Romans 12:3/i })).toBeInTheDocument()
    })
    expect(screen.getAllByRole('button', { name: /1 Chronicles 11:2/i })).toHaveLength(1)
  })

  it('shows concordance tab with verse links', async () => {
    const user = userEvent.setup()
    const onOpenReference = jest.fn()
    render(
      <ScriptureWordStudyPanel
        reference="Romans 12:2"
        enabled
        onOpenReference={onOpenReference}
      />
    )
    await waitFor(() => expect(screen.getByText('G3339')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /G3339/i }))
    await waitFor(() => expect(screen.getByRole('button', { name: /^Concordance$/i })).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /^Concordance$/i }))
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Romans 12:3/i })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Concordance \(2\)/i })).toBeInTheDocument()
    })
    expect(screen.queryByText('Source: TBESG (brief)')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Romans 12:3/i }))
    expect(onOpenReference).toHaveBeenCalledWith('Romans 12:3')
  })

  it('shows lexicon in a bottom sheet when embedded', async () => {
    const user = userEvent.setup()
    render(
      <div className="relative h-80">
        <ScriptureWordStudyPanel reference="Romans 12:2" enabled embedded />
      </div>
    )
    await waitFor(() => expect(screen.getByText('G3339')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /G3339/i }))
    await waitFor(() => {
      expect(screen.getByRole('region', { name: 'Lexicon definition' })).toBeInTheDocument()
      expect(screen.getByText('Source: TBESG (brief)')).toBeInTheDocument()
    })
  })

  it('reopens Greek lexicon on Full after Full is chosen', async () => {
    const user = userEvent.setup()
    render(<ScriptureWordStudyPanel reference="Romans 12:2" enabled />)
    await waitFor(() => expect(screen.getByText('G3339')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /G3339/i }))
    await waitFor(() => expect(screen.getByText('Source: TBESG (brief)')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /^Full$/i }))
    await waitFor(() => expect(screen.getByText('Source: TFLSJ (full)')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'Close definition' }))
    await user.click(screen.getByRole('button', { name: /G3339/i }))
    await waitFor(() => expect(screen.getByText('Source: TFLSJ (full)')).toBeInTheDocument())
    expect(lexiconFetchUrls().at(-1)).toContain('detail=full')
  })

  it('returns to Brief for the next Greek word after switching back', async () => {
    const user = userEvent.setup()
    render(<ScriptureWordStudyPanel reference="Romans 12:2" enabled />)
    await waitFor(() => expect(screen.getByText('G3339')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /G3339/i }))
    await user.click(await screen.findByRole('button', { name: /^Full$/i }))
    await waitFor(() => expect(screen.getByText('Source: TFLSJ (full)')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /^Brief$/i }))
    await waitFor(() => expect(screen.getByText('Source: TBESG (brief)')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'Close definition' }))
    await user.click(screen.getByRole('button', { name: /G3339/i }))
    await waitFor(() => expect(screen.getByText('Source: TBESG (brief)')).toBeInTheDocument())
    expect(lexiconFetchUrls().at(-1)).toContain('detail=brief')
  })

  it('opens the next Greek word on last Brief/Full after Concordance', async () => {
    ;(global.fetch as jest.Mock).mockImplementation(async (url: string | URL) => {
      const u = String(url)
      if (u.includes('/api/scripture/word-study')) {
        return {
          ok: true,
          json: async () => ({
            reference: 'Romans 12:2',
            passageKey: 'ROM.12.2',
            stepRef: 'Rom.12.2',
            language: 'grc',
            words: [
              {
                position: 1,
                text: 'καὶ',
                transliteration: 'kai',
                strongs: 'G2532',
                gloss: 'and',
              },
              {
                position: 8,
                text: 'μεταμορφοῦσθε',
                transliteration: 'metamorphousthe',
                strongs: 'G3339',
                gloss: 'do be transformed',
              },
            ],
            verses: [
              {
                verse: 2,
                passageKey: 'ROM.12.2',
                stepRef: 'Rom.12.2',
                words: [
                  {
                    position: 1,
                    text: 'καὶ',
                    transliteration: 'kai',
                    strongs: 'G2532',
                    gloss: 'and',
                  },
                  {
                    position: 8,
                    text: 'μεταμορφοῦσθε',
                    transliteration: 'metamorphousthe',
                    strongs: 'G3339',
                    gloss: 'do be transformed',
                  },
                ],
              },
            ],
          }),
        } as Response
      }
      if (u.includes('/api/scripture/lexicon')) {
        const detail = u.includes('detail=full') ? 'full' : 'brief'
        const strongs = u.includes('G2532') ? 'G2532' : 'G3339'
        return {
          ok: true,
          json: async () => ({
            strongs,
            language: 'grc',
            gloss: 'gloss',
            definition: 'definition',
            source: detail === 'full' ? 'TFLSJ' : 'TBESG',
            detail,
          }),
        } as Response
      }
      if (u.includes('/api/scripture/concordance')) {
        return {
          ok: true,
          json: async () => ({
            strongs: 'G3339',
            language: 'grc',
            total: 1,
            offset: 0,
            limit: 50,
            occurrences: [{ passageKey: 'ROM.12.3', reference: 'Romans 12:3', position: 1 }],
          }),
        } as Response
      }
      return { ok: false, json: async () => ({}) } as Response
    })
    const user = userEvent.setup()
    render(<ScriptureWordStudyPanel reference="Romans 12:2" enabled />)
    await waitFor(() => expect(screen.getByText('G3339')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /G3339/i }))
    await user.click(await screen.findByRole('button', { name: /^Full$/i }))
    await waitFor(() => expect(screen.getByText('Source: TFLSJ (full)')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /^Concordance$/i }))
    await waitFor(() => expect(screen.getByRole('button', { name: /Romans 12:3/i })).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /G2532/i }))
    await waitFor(() => expect(screen.getByText('Source: TFLSJ (full)')).toBeInTheDocument())
    expect(lexiconFetchUrls().at(-1)).toContain('strongs=G2532')
    expect(lexiconFetchUrls().at(-1)).toContain('detail=full')
  })

  it('opens Hebrew on Brief even when Full is stored from Greek', async () => {
    writeWordStudyLexiconDetailToStorage('full')
    const hebrewWord = {
      position: 1,
      text: 'אֱלֹהִים',
      transliteration: 'elohim',
      strongs: 'H430',
      gloss: 'God',
    }
    ;(global.fetch as jest.Mock).mockImplementation(async (url: string | URL) => {
      const u = String(url)
      if (u.includes('/api/scripture/word-study')) {
        return {
          ok: true,
          json: async () => ({
            reference: 'Genesis 1:1',
            passageKey: 'GEN.1.1',
            stepRef: 'Gen.1.1',
            language: 'heb',
            words: [hebrewWord],
            verses: [
              {
                verse: 1,
                passageKey: 'GEN.1.1',
                stepRef: 'Gen.1.1',
                words: [hebrewWord],
              },
            ],
          }),
        } as Response
      }
      if (u.includes('/api/scripture/lexicon')) {
        return {
          ok: true,
          json: async () => ({
            strongs: 'H430',
            language: 'heb',
            gloss: 'God',
            definition: 'God, gods',
            source: 'TBESH',
            detail: 'brief',
          }),
        } as Response
      }
      return { ok: false, json: async () => ({}) } as Response
    })
    const user = userEvent.setup()
    render(<ScriptureWordStudyPanel reference="Genesis 1:1" enabled />)
    await waitFor(() => expect(screen.getByText('H430')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /H430/i }))
    await waitFor(() => {
      expect(screen.getByText('Source: TBESH (brief)')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /^Full$/i })).not.toBeInTheDocument()
    })
    expect(lexiconFetchUrls().at(-1)).toContain('detail=brief')
    expect(readWordStudyLexiconDetailFromStorage()).toBe('full')
    expect(screen.getByRole('button', { name: /^Learn$/i })).toBeInTheDocument()
  })

  it('shows Learn for Hebrew, stays on Learn for another word, and labels Aramaic per word', async () => {
    ;(global.fetch as jest.Mock).mockImplementation(async (url: string | URL) => {
      const u = String(url)
      if (u.includes('/api/scripture/word-study')) {
        return {
          ok: true,
          json: async () => ({
            reference: 'Daniel 2:4',
            passageKey: 'DAN.2.4',
            stepRef: 'Dan.2.4',
            language: 'heb',
            words: [],
            verses: [
              {
                verse: 4,
                passageKey: 'DAN.2.4',
                stepRef: 'Dan.2.4',
                words: [
                  {
                    position: 1,
                    text: 'וַֽ/יְדַבְּר֧וּ',
                    transliteration: 'va/y.da.be.Ru',
                    strongs: 'H1696',
                    morph: 'Hc/Vpw3mp',
                    gloss: 'and/ they spoke',
                  },
                  {
                    position: 5,
                    text: 'מַלְכָּ/א֙',
                    transliteration: "mal.Ka/'",
                    strongs: 'H4430',
                    morph: 'ANcbsd/Ta',
                    gloss: 'king/ the',
                  },
                ],
              },
            ],
          }),
        } as Response
      }
      if (u.includes('/api/scripture/lexicon')) {
        return {
          ok: true,
          json: async () => ({
            strongs: u.includes('H4430') ? 'H4430' : 'H1696',
            language: 'heb',
            gloss: 'gloss',
            definition: 'definition',
            source: 'TBESH',
            detail: 'brief',
          }),
        } as Response
      }
      return { ok: false, json: async () => ({}) } as Response
    })
    const user = userEvent.setup()
    render(<ScriptureWordStudyPanel reference="Daniel 2:4" enabled />)
    await waitFor(() => expect(screen.getByText('H1696')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /H1696/i }))
    await user.click(await screen.findByRole('button', { name: /^Learn$/i }))
    expect(await screen.findByText('Pronunciation: Seminary / Modern')).toBeInTheDocument()
    expect(screen.getByText('Language: Hebrew')).toBeInTheDocument()
    expect(screen.getByText('Reads right to left ←')).toBeInTheDocument()
    expect(screen.getByText('vah-yeh-dah-beh-ROO')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /H4430/i }))
    expect(await screen.findByText('Pronunciation: Seminary / Modern')).toBeInTheDocument()
    expect(screen.getByText('Language: Aramaic')).toBeInTheDocument()
    expect(screen.getByText('mahl-KAH')).toBeInTheDocument()
    expect(screen.queryByText('vah-yeh-dah-beh-ROO')).not.toBeInTheDocument()
    expect(screen.queryByText('Source: TBESH (brief)')).not.toBeInTheDocument()
  })

  it('opens Learn for an unread Hebrew chip that has no Strong’s number', async () => {
    const unread = {
      position: 2,
      text: '',
      transliteration: '[ ]',
      strongs: '',
      gloss: '[ ]',
    }
    const spoken = {
      position: 1,
      text: 'וַיְהִי',
      transliteration: 'va.y.Hi',
      strongs: 'H1961',
      gloss: 'and it was',
    }
    ;(global.fetch as jest.Mock).mockImplementation(async (url: string | URL) => {
      const u = String(url)
      if (u.includes('/api/scripture/word-study')) {
        return {
          ok: true,
          json: async () => ({
            reference: 'Judges 16:25',
            passageKey: 'JDG.16.25',
            stepRef: 'Jdg.16.25',
            language: 'heb',
            words: [spoken, unread],
            verses: [
              {
                verse: 25,
                passageKey: 'JDG.16.25',
                stepRef: 'Jdg.16.25',
                words: [spoken, unread],
              },
            ],
          }),
        } as Response
      }
      if (u.includes('/api/scripture/lexicon')) {
        return {
          ok: true,
          json: async () => ({
            strongs: 'H1961',
            language: 'heb',
            gloss: 'to be',
            definition: 'to be',
            source: 'TBESH',
            detail: 'brief',
          }),
        } as Response
      }
      return { ok: false, json: async () => ({}) } as Response
    })
    const user = userEvent.setup()
    render(<ScriptureWordStudyPanel reference="Judges 16:25" enabled />)
    await waitFor(() => expect(screen.getByText('H1961')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /H1961/i }))
    await user.click(await screen.findByRole('button', { name: /^Learn$/i }))
    expect(await screen.findByText('Pronunciation: Seminary / Modern')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /\[ \], \[ \]/ }))
    expect(await screen.findByText('This written word is not read.')).toBeInTheDocument()
    expect(screen.queryByText('Pronunciation: Seminary / Modern')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Play' })).not.toBeInTheDocument()
    expect(screen.queryByText(/No Strong’s number/)).not.toBeInTheDocument()
  })

  it('lays out Hebrew chips right to left with the first verse word first in the list', async () => {
    ;(global.fetch as jest.Mock).mockImplementation(async (url: string | URL) => {
      if (String(url).includes('/api/scripture/word-study')) {
        return {
          ok: true,
          json: async () => ({
            reference: 'Genesis 1:1',
            passageKey: 'GEN.1.1',
            stepRef: 'Gen.1.1',
            language: 'heb',
            words: [],
            verses: [
              {
                verse: 1,
                passageKey: 'GEN.1.1',
                stepRef: 'Gen.1.1',
                words: [
                  {
                    position: 1,
                    text: 'בְּרֵאשִׁית',
                    transliteration: 'be.re.Shit',
                    strongs: 'H7225',
                    gloss: 'beginning',
                  },
                  {
                    position: 2,
                    text: 'בָּרָא',
                    transliteration: 'ba.Ra',
                    strongs: 'H1254',
                    gloss: 'created',
                  },
                ],
              },
            ],
          }),
        } as Response
      }
      return { ok: false, json: async () => ({}) } as Response
    })
    render(<ScriptureWordStudyPanel reference="Genesis 1:1" enabled />)
    await waitFor(() => expect(screen.getByText('H7225')).toBeInTheDocument())
    const chipList = screen.getByRole('list')
    expect(chipList).toHaveAttribute('dir', 'rtl')
    const chips = chipList.querySelectorAll(':scope > li')
    expect(chips[0]).toHaveTextContent('בְּרֵאשִׁית')
    expect(chips[0]).toHaveTextContent('H7225')
    expect(chips[1]).toHaveTextContent('בָּרָא')
    expect(screen.getByText('be.re.Shit')).toHaveAttribute('dir', 'ltr')
    expect(screen.getByText('beginning')).toHaveAttribute('dir', 'ltr')
    expect(screen.getByText('H7225')).toHaveAttribute('dir', 'ltr')
    expect(screen.getByText('בְּרֵאשִׁית')).toHaveAttribute('dir', 'rtl')
  })

  it('lays out Aramaic chips right to left with the first verse word first in the list', async () => {
    ;(global.fetch as jest.Mock).mockImplementation(async (url: string | URL) => {
      if (String(url).includes('/api/scripture/word-study')) {
        return {
          ok: true,
          json: async () => ({
            reference: 'Daniel 2:4',
            passageKey: 'DAN.2.4',
            stepRef: 'Dan.2.4',
            language: 'heb',
            words: [],
            verses: [
              {
                verse: 4,
                passageKey: 'DAN.2.4',
                stepRef: 'Dan.2.4',
                words: [
                  {
                    position: 1,
                    text: 'וַֽ/יְדַבְּר֧וּ',
                    transliteration: 'va/y.da.be.Ru',
                    strongs: 'H1696',
                    morph: 'Hc/Vpw3mp',
                    gloss: 'and/ they spoke',
                  },
                  {
                    position: 5,
                    text: 'מַלְכָּ/א֙',
                    transliteration: "mal.Ka/'",
                    strongs: 'H4430',
                    morph: 'ANcbsd/Ta',
                    gloss: 'king/ the',
                  },
                ],
              },
            ],
          }),
        } as Response
      }
      return { ok: false, json: async () => ({}) } as Response
    })
    render(<ScriptureWordStudyPanel reference="Daniel 2:4" enabled />)
    await waitFor(() => expect(screen.getByText('H1696')).toBeInTheDocument())
    const chipList = screen.getByRole('list')
    expect(chipList).toHaveAttribute('dir', 'rtl')
    const chips = chipList.querySelectorAll(':scope > li')
    expect(chips[0]).toHaveTextContent('וַֽ/יְדַבְּר֧וּ')
    expect(chips[0]).toHaveTextContent('H1696')
    expect(chips[1]).toHaveTextContent('מַלְכָּ/א֙')
  })

  it('keeps Greek chips left to right with the first Greek word first in the list', async () => {
    ;(global.fetch as jest.Mock).mockImplementation(async (url: string | URL) => {
      if (String(url).includes('/api/scripture/word-study')) {
        return {
          ok: true,
          json: async () => ({
            reference: 'Romans 11:33',
            passageKey: 'ROM.11.33',
            stepRef: 'Rom.11.33',
            language: 'grc',
            words: [],
            verses: [
              {
                verse: 33,
                passageKey: 'ROM.11.33',
                stepRef: 'Rom.11.33',
                words: [
                  {
                    position: 1,
                    text: 'βάθος',
                    transliteration: 'bathos',
                    strongs: 'G899',
                    gloss: 'depth',
                  },
                  {
                    position: 2,
                    text: 'γνώσεως',
                    transliteration: 'gnoseos',
                    strongs: 'G1108',
                    gloss: 'knowledge',
                  },
                ],
              },
            ],
          }),
        } as Response
      }
      return { ok: false, json: async () => ({}) } as Response
    })
    render(<ScriptureWordStudyPanel reference="Romans 11:33" enabled />)
    await waitFor(() => expect(screen.getByText('G899')).toBeInTheDocument())
    const chipList = screen.getByRole('list')
    expect(chipList).not.toHaveAttribute('dir', 'rtl')
    const chips = chipList.querySelectorAll(':scope > li')
    expect(chips[0]).toHaveTextContent('βάθος')
    expect(chips[0]).toHaveTextContent('G899')
    expect(chips[1]).toHaveTextContent('γνώσεως')
  })

  it('shows no-Strong’s error after Concordance when a chip has no lookup key', async () => {
    const noStrongsWord = {
      position: 1,
      text: 'καὶ',
      transliteration: 'kai',
      strongs: 'not-a-strongs',
      gloss: 'and',
    }
    ;(global.fetch as jest.Mock).mockImplementation(async (url: string | URL) => {
      const u = String(url)
      if (u.includes('/api/scripture/word-study')) {
        return {
          ok: true,
          json: async () => ({
            reference: 'Romans 12:2',
            passageKey: 'ROM.12.2',
            stepRef: 'Rom.12.2',
            language: 'grc',
            words: [
              noStrongsWord,
              {
                position: 8,
                text: 'μεταμορφοῦσθε',
                transliteration: 'metamorphousthe',
                strongs: 'G3339',
                gloss: 'do be transformed',
              },
            ],
            verses: [
              {
                verse: 2,
                passageKey: 'ROM.12.2',
                stepRef: 'Rom.12.2',
                words: [
                  noStrongsWord,
                  {
                    position: 8,
                    text: 'μεταμορφοῦσθε',
                    strongs: 'G3339',
                    gloss: 'do be transformed',
                  },
                ],
              },
            ],
          }),
        } as Response
      }
      if (u.includes('/api/scripture/lexicon')) {
        const detail = u.includes('detail=full') ? 'full' : 'brief'
        return {
          ok: true,
          json: async () => ({
            strongs: 'G3339',
            language: 'grc',
            gloss: 'to transform',
            definition: 'to transform',
            source: detail === 'full' ? 'TFLSJ' : 'TBESG',
            detail,
          }),
        } as Response
      }
      if (u.includes('/api/scripture/concordance')) {
        return {
          ok: true,
          json: async () => ({
            strongs: 'G3339',
            language: 'grc',
            total: 1,
            offset: 0,
            limit: 50,
            occurrences: [{ passageKey: 'ROM.12.3', reference: 'Romans 12:3', position: 1 }],
          }),
        } as Response
      }
      return { ok: false, json: async () => ({}) } as Response
    })
    const user = userEvent.setup()
    render(<ScriptureWordStudyPanel reference="Romans 12:2" enabled />)
    await waitFor(() => expect(screen.getByText('G3339')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /G3339/i }))
    await user.click(await screen.findByRole('button', { name: /^Concordance$/i }))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Romans 12:3/i })).toBeInTheDocument()
    )
    await user.click(screen.getByRole('button', { name: 'Close definition' }))
    await user.click(screen.getByRole('button', { name: /not-a-strongs/i }))
    await waitFor(() => {
      expect(
        screen.getByText(
          'No Strong’s number for this token. The English gloss on the chip is from STEP word data only.'
        )
      ).toBeInTheDocument()
    })
  })

  it('shows Learn for Greek, does not store it, and stays on Learn when selecting another word', async () => {
    writeWordStudyLexiconDetailToStorage('full')
    ;(global.fetch as jest.Mock).mockImplementation(async (url: string | URL) => {
      const u = String(url)
      if (u.includes('/api/scripture/word-study')) {
        return {
          ok: true,
          json: async () => ({
            reference: 'Romans 11:33',
            passageKey: 'ROM.11.33',
            stepRef: 'Rom.11.33',
            language: 'grc',
            words: [
              {
                position: 1,
                text: 'βάθος',
                transliteration: 'bathos',
                strongs: 'G899',
                gloss: 'depth',
              },
              {
                position: 2,
                text: 'γνώσεως',
                transliteration: 'gnoseos',
                strongs: 'G1108',
                gloss: 'knowledge',
              },
            ],
            verses: [
              {
                verse: 33,
                passageKey: 'ROM.11.33',
                stepRef: 'Rom.11.33',
                words: [
                  {
                    position: 1,
                    text: 'βάθος',
                    strongs: 'G899',
                    gloss: 'depth',
                  },
                  {
                    position: 2,
                    text: 'γνώσεως',
                    strongs: 'G1108',
                    gloss: 'knowledge',
                  },
                ],
              },
            ],
          }),
        } as Response
      }
      if (u.includes('/api/scripture/lexicon')) {
        const detail = u.includes('detail=full') ? 'full' : 'brief'
        const strongs = u.includes('G1108') ? 'G1108' : 'G899'
        return {
          ok: true,
          json: async () => ({
            strongs,
            language: 'grc',
            gloss: 'gloss',
            definition: 'definition',
            source: detail === 'full' ? 'TFLSJ' : 'TBESG',
            detail,
          }),
        } as Response
      }
      return { ok: false, json: async () => ({}) } as Response
    })
    const user = userEvent.setup()
    jest.mocked(capturePostHogEvent).mockClear()
    render(<ScriptureWordStudyPanel reference="Romans 11:33" enabled />)
    await waitFor(() => expect(screen.getByText('G899')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /βάθος/i }))
    await user.click(await screen.findByRole('button', { name: /^Learn$/i }))
    expect(await screen.findByText('Pronunciation: Erasmian (seminary)')).toBeInTheDocument()
    expect(screen.getByText('BAH-thos')).toBeInTheDocument()
    expect(screen.queryByText('silent here, at the start before ν')).not.toBeInTheDocument()
    expect(capturePostHogEvent).toHaveBeenCalledWith('greek_learn_opened')
    expect(readWordStudyLexiconDetailFromStorage()).toBe('full')
    await user.click(screen.getByRole('button', { name: /γνώσεως/i }))
    expect(await screen.findByText('Pronunciation: Erasmian (seminary)')).toBeInTheDocument()
    expect(screen.getByText('NOH-seh-ohs')).toBeInTheDocument()
    expect(await screen.findByText('silent here, at the start before ν')).toBeInTheDocument()
    expect(screen.queryByText('Source: TFLSJ (full)')).not.toBeInTheDocument()
    expect(screen.queryByText('BAH-thos')).not.toBeInTheDocument()
    expect(readWordStudyLexiconDetailFromStorage()).toBe('full')
  })
})
