import { act, fireEvent, render, screen } from '@testing-library/react'
import { useConferenceTableDeck } from '@/components/conferenceTable/useConferenceTableDeck'
import { useRuleBrokenDeck } from '@/components/conferenceTable/useRuleBrokenDeck'
import { deliverCardSignal } from '@/lib/conferenceTable/conferenceTableCardSync'
import { buildCardStepSignal } from '@/lib/conferenceTable/conferenceTableLive'
import type { RuleEventBody } from '@/lib/conferenceTable/conferenceTableRuleDeck'

function mockMotion(reduce: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: reduce && query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
    onchange: null,
  })) as typeof window.matchMedia
}

function width(node: HTMLElement) {
  node.getBoundingClientRect = () =>
    ({
      width: 200,
      height: 80,
      top: 0,
      left: 0,
      right: 200,
      bottom: 80,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect
}

function swipe(node: HTMLElement, fromX: number, toX: number, fromY = 20, toY = 20) {
  fireEvent.pointerDown(node, { pointerId: 1, clientX: fromX, clientY: fromY, timeStamp: 0 })
  fireEvent.pointerMove(node, { pointerId: 1, clientX: toX, clientY: toY, timeStamp: 20 })
  fireEvent.pointerUp(node, { pointerId: 1, clientX: toX, clientY: toY, timeStamp: 40 })
}

function DeckProbe({
  withField,
  ...props
}: Partial<Parameters<typeof useConferenceTableDeck>[0]> & { withField?: boolean }) {
  const deck = useConferenceTableDeck({
    issues: [{ id: 'i1' }, { id: 'i2' }],
    linked: false,
    deviceId: 'ada',
    sessionId: 'session-1',
    speakerName: 'Ada',
    leaderName: 'Ada',
    leaderDeviceId: 'ada',
    leaderId: 'ada',
    ownerName: 'Ada',
    ownerDeviceId: 'ada',
    presentDeviceIds: ['ada'],
    peopleCount: 2,
    createId: () => 'card-signal',
    now: () => '2026-06-01T00:03:00.000Z',
    ...props,
  })
  return (
    <div>
      <div data-testid="deck" tabIndex={0} {...deck.handlers}>
        {withField ? <input aria-label="Problem" /> : null}
      </div>
      <p data-testid="kind">{deck.card.kind}</p>
      <p data-testid="index">{deck.index}</p>
      <p data-testid="waiting">{deck.waitingLabel ?? ''}</p>
      <p data-testid="back">{deck.backVisible ? 'yes' : 'no'}</p>
      <p data-testid="next">{deck.nextLabel}</p>
      <p data-testid="timer">{deck.timerMode}</p>
      <p data-testid="exit">{deck.exitVisible ? 'yes' : 'no'}</p>
      <p data-testid="animate">{deck.animate ? 'yes' : 'no'}</p>
      <p data-testid="touch">{deck.touchAction}</p>
      <button type="button" onClick={deck.goNext}>
        Next
      </button>
      <button type="button" onClick={deck.goBack}>
        Back
      </button>
    </div>
  )
}

describe('useConferenceTableDeck', () => {
  beforeEach(() => {
    mockMotion(false)
  })

  it('moves one card with Next, Back, arrow keys, and a swipe', () => {
    render(<DeckProbe />)
    const deck = screen.getByTestId('deck')
    width(deck)
    expect(screen.getByTestId('kind')).toHaveTextContent('get-ready-place')
    expect(screen.getByTestId('touch')).toHaveTextContent('pan-y')

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByTestId('kind')).toHaveTextContent('get-ready-people')

    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByTestId('index')).toHaveTextContent('0')

    deck.focus()
    fireEvent.keyDown(deck, { key: 'ArrowRight' })
    expect(screen.getByTestId('index')).toHaveTextContent('1')
    fireEvent.keyDown(deck, { key: 'ArrowLeft' })
    expect(screen.getByTestId('index')).toHaveTextContent('0')

    swipe(deck, 180, 20)
    expect(screen.getByTestId('index')).toHaveTextContent('1')
    swipe(deck, 20, 180)
    expect(screen.getByTestId('index')).toHaveTextContent('0')

    swipe(deck, 80, 52)
    expect(screen.getByTestId('index')).toHaveTextContent('1')
    swipe(deck, 40, 48)
    expect(screen.getByTestId('index')).toHaveTextContent('1')
  })

  it('ignores a swipe or arrow key while a field is focused, and a vertical drag', () => {
    render(<DeckProbe withField />)
    const deck = screen.getByTestId('deck')
    width(deck)
    const field = screen.getByLabelText('Problem')
    swipe(field, 180, 20)
    expect(screen.getByTestId('index')).toHaveTextContent('0')
    field.focus()
    fireEvent.keyDown(field, { key: 'ArrowRight' })
    expect(screen.getByTestId('index')).toHaveTextContent('0')
    swipe(deck, 40, 46, 10, 80)
    expect(screen.getByTestId('index')).toHaveTextContent('0')
  })

  it('still moves on a swipe when reduced motion is on, without a slide', () => {
    mockMotion(true)
    render(<DeckProbe />)
    const deck = screen.getByTestId('deck')
    width(deck)
    expect(screen.getByTestId('animate')).toHaveTextContent('no')
    swipe(deck, 180, 20)
    expect(screen.getByTestId('index')).toHaveTextContent('1')
    expect(screen.getByTestId('animate')).toHaveTextContent('no')
  })

  it('holds Next and a swipe on the roster card when the roster is incomplete', () => {
    const commits: unknown[] = []
    render(<DeckProbe peopleCount={1} leaderId="" onCommit={(commit) => commits.push(commit)} />)
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByTestId('kind')).toHaveTextContent('get-ready-people')
    expect(commits).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByTestId('kind')).toHaveTextContent('get-ready-people')
    const deck = screen.getByTestId('deck')
    width(deck)
    swipe(deck, 180, 20)
    expect(screen.getByTestId('kind')).toHaveTextContent('get-ready-people')
    expect(commits).toHaveLength(1)
  })

  it('sends the leader card index to other phones and ignores that signal on the leader phone', () => {
    const commits: { signal: { cardIndex?: number; completedStep?: string; step?: string } | null }[] = []
    render(
      <DeckProbe
        linked
        presentDeviceIds={['ada', 'ben']}
        onCommit={(commit) => commits.push(commit)}
      />
    )
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(commits[0]?.signal).toMatchObject({
      type: 'step_changed',
      cardIndex: 1,
      step: 'get-ready',
    })
    expect(commits[0]?.signal).not.toHaveProperty('completedStep')
    act(() => {
      deliverCardSignal(
        buildCardStepSignal({
          eventId: 'remote',
          deviceId: 'ben',
          sessionId: 'session-1',
          at: '2026-06-01T00:04:00.000Z',
          name: 'Ben',
          step: 'get-ready',
          cardIndex: 3,
        })
      )
    })
    expect(screen.getByTestId('index')).toHaveTextContent('1')
  })

  it('shows the waiting state for a linked phone that is not the Leader', () => {
    render(
      <DeckProbe
        linked
        deviceId="ben"
        leaderName="Ada"
        leaderDeviceId="ada"
        presentDeviceIds={['ada', 'ben']}
      />
    )
    expect(screen.getByTestId('waiting')).toHaveTextContent('Waiting for Ada')
    expect(screen.getByTestId('next')).toHaveTextContent('Waiting for Ada')
    expect(screen.getByTestId('back')).toHaveTextContent('no')
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByTestId('index')).toHaveTextContent('0')
    act(() => {
      deliverCardSignal(
        buildCardStepSignal({
          eventId: 'from-ada',
          deviceId: 'ada',
          sessionId: 'session-1',
          at: '2026-06-01T00:04:00.000Z',
          name: 'Ada',
          step: 'open',
          cardIndex: 4,
          completedStep: 'get-ready',
        })
      )
    })
    expect(screen.getByTestId('kind')).toHaveTextContent('open-passage')
    expect(screen.getByTestId('timer')).toHaveTextContent('not-started')
  })

  it('opens a phone that missed the live signal on the first card of the logged section', () => {
    render(<DeckProbe section="discuss" />)
    expect(screen.getByTestId('kind')).toHaveTextContent('discuss-problem')
    expect(screen.getByTestId('timer')).toHaveTextContent('running')
    expect(screen.getByTestId('back')).toHaveTextContent('no')
  })

  it('completes Open once when the Leader reaches the first Discuss card, then finishes the summary once', () => {
    const commits: {
      completedStep: string | null
      closesSession: boolean
      signal: { completedStep?: string; step?: string; cardIndex?: number } | null
      card: { kind: string }
      timerMode: string
    }[] = []
    render(<DeckProbe linked presentDeviceIds={['ada', 'ben']} onCommit={(commit) => commits.push(commit)} />)
    for (let step = 0; step < 19; step += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    }
    expect(screen.getByTestId('kind')).toHaveTextContent('close-summary')
    const opened = commits.filter((commit) => commit.completedStep === 'open')
    expect(opened).toHaveLength(1)
    expect(opened[0]).toMatchObject({
      card: { kind: 'discuss-problem' },
      timerMode: 'running',
      signal: { completedStep: 'open', step: 'discuss', cardIndex: 7 },
    })
    const finished = commits.filter((commit) => commit.closesSession)
    expect(finished).toHaveLength(1)
    expect(finished[0]?.signal).toBeNull()
  })

  it('hides Exit while Rule broken is open', () => {
    render(<DeckProbe ruleOpen />)
    expect(screen.getByTestId('exit')).toHaveTextContent('no')
  })
})

function RuleProbe({
  forgivenByIds,
  onEvent,
}: {
  forgivenByIds: readonly string[]
  onEvent: (event: RuleEventBody) => void
}) {
  const deck = useRuleBrokenDeck({
    incidentId: 'incident-1',
    requiredIds: ['ada', 'ben'],
    confessed: false,
    forgivenByIds,
    onEvent,
  })
  return (
    <div>
      <p data-testid="rule-label">{deck.label}</p>
      <p data-testid="rule-exit">{deck.exitVisible ? 'yes' : 'no'}</p>
      <p data-testid="rule-back">{deck.backEnabled ? 'yes' : 'no'}</p>
      <p data-testid="rule-resume">{deck.resumeEnabled ? 'yes' : 'no'}</p>
      <p data-testid="rule-resume-label">{deck.resumeLabel}</p>
      <button type="button" onClick={deck.goNext}>
        Rule next
      </button>
      <button type="button" onClick={deck.goBack}>
        Rule back
      </button>
      <button type="button" onClick={deck.confess}>
        I confess
      </button>
      <button type="button" onClick={() => deck.forgive('ada')}>
        Ada forgives
      </button>
      <button type="button" onClick={() => deck.forgive('ben')}>
        Ben forgives
      </button>
      <button type="button" onClick={deck.resume}>
        Resume
      </button>
    </div>
  )
}

describe('useRuleBrokenDeck', () => {
  it('keeps Back, hides Exit, and holds Resume until every named person has forgiven', () => {
    const events: RuleEventBody[] = []
    const view = render(<RuleProbe forgivenByIds={[]} onEvent={(event) => events.push(event)} />)
    expect(screen.getByTestId('rule-exit')).toHaveTextContent('no')
    expect(screen.getByTestId('rule-back')).toHaveTextContent('no')
    fireEvent.click(screen.getByRole('button', { name: 'Rule next' }))
    expect(screen.getByTestId('rule-label')).toHaveTextContent('Rule broken · 2 of 4')
    expect(screen.getByTestId('rule-back')).toHaveTextContent('yes')
    fireEvent.click(screen.getByRole('button', { name: 'Rule back' }))
    expect(screen.getByTestId('rule-label')).toHaveTextContent('Rule broken · 1 of 4')
    fireEvent.click(screen.getByRole('button', { name: 'Rule next' }))
    fireEvent.click(screen.getByRole('button', { name: 'Rule next' }))
    fireEvent.click(screen.getByRole('button', { name: 'Rule next' }))
    expect(screen.getByTestId('rule-label')).toHaveTextContent('Rule broken · 4 of 4')
    fireEvent.click(screen.getByRole('button', { name: 'Rule next' }))
    expect(screen.getByTestId('rule-label')).toHaveTextContent('Rule broken · 4 of 4')

    fireEvent.click(screen.getByRole('button', { name: 'I confess' }))
    fireEvent.click(screen.getByRole('button', { name: 'I confess' }))
    fireEvent.click(screen.getByRole('button', { name: 'Ada forgives' }))
    fireEvent.click(screen.getByRole('button', { name: 'Ada forgives' }))
    expect(events).toEqual([
      { type: 'confessed', incidentId: 'incident-1' },
      { type: 'forgiven', incidentId: 'incident-1', byId: 'ada' },
    ])
    expect(screen.getByTestId('rule-resume')).toHaveTextContent('no')
    expect(screen.getByTestId('rule-resume-label')).toHaveTextContent('Resume (0 of 2 have forgiven)')

    view.rerender(
      <RuleProbe forgivenByIds={['ada']} onEvent={(event) => events.push(event)} />
    )
    expect(screen.getByTestId('rule-resume')).toHaveTextContent('no')
    expect(screen.getByTestId('rule-resume-label')).toHaveTextContent('Resume (1 of 2 have forgiven)')
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }))
    expect(events.some((event) => event.type === 'resumed')).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: 'Ben forgives' }))
    view.rerender(
      <RuleProbe forgivenByIds={['ada', 'ben']} onEvent={(event) => events.push(event)} />
    )
    expect(screen.getByTestId('rule-resume')).toHaveTextContent('yes')
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }))
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }))
    expect(events.filter((event) => event.type === 'forgiven')).toEqual([
      { type: 'forgiven', incidentId: 'incident-1', byId: 'ada' },
      { type: 'forgiven', incidentId: 'incident-1', byId: 'ben' },
    ])
    expect(events.filter((event) => event.type === 'resumed')).toEqual([
      { type: 'resumed', incidentId: 'incident-1' },
    ])
    expect(screen.getByTestId('rule-exit')).toHaveTextContent('yes')
  })
})
