import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useHebrewLearnAudio } from '@/hooks/useHebrewLearnAudio'

type SpeechUtterance = { text: string; lang: string; rate: number; volume: number }

function Harness({ form, plain }: { form: string; plain: string }) {
  const { play } = useHebrewLearnAudio(form, plain)
  return (
    <button type="button" onClick={play}>
      Play pronunciation
    </button>
  )
}

describe('useHebrewLearnAudio', () => {
  let speak: jest.Mock
  let cancel: jest.Mock

  beforeEach(() => {
    speak = jest.fn()
    cancel = jest.fn()
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: { speak, cancel },
    })
    global.SpeechSynthesisUtterance = class {
      text: string
      lang = ''
      rate = 1
      volume = 1
      constructor(text: string) {
        this.text = text
      }
    } as unknown as typeof SpeechSynthesisUtterance
    global.fetch = jest.fn()
  })

  it('speaks the plain respelling in en-US at rate 0.8 and does not fetch clips', async () => {
    const user = userEvent.setup()
    render(<Harness form="בְּרֵאשִׁית" plain="beh-ray-sheet" />)
    await user.click(screen.getByRole('button', { name: 'Play pronunciation' }))
    expect(global.fetch).not.toHaveBeenCalled()
    expect(cancel).toHaveBeenCalled()
    const utterance = speak.mock.calls[0]?.[0] as SpeechUtterance
    expect(utterance.text).toBe('beh-ray-sheet')
    expect(utterance.lang).toBe('en-US')
    expect(utterance.rate).toBe(0.8)
  })
})
