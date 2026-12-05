import { fireEvent, render, screen } from '@testing-library/react'
import ConferenceTableListbox, {
  computeConferenceTableListboxPlacement,
} from '@/components/conferenceTable/ConferenceTableListbox'
import { MEETING_LENGTHS } from '@/lib/conferenceTable/conferenceTableEvents'
import { lengthLabel } from '@/lib/conferenceTable/conferenceTableTimer'

const lengths = MEETING_LENGTHS.map((minutes) => ({
  value: String(minutes),
  label: lengthLabel(minutes),
}))

describe('computeConferenceTableListboxPlacement', () => {
  const listEl = (scrollHeight: number) => ({ scrollHeight }) as HTMLElement

  it('shifts a tall menu up so every option stays inside the viewport', () => {
    const trigger = new DOMRect(24, 280, 320, 48)
    const contentH = 480
    const placement = computeConferenceTableListboxPlacement(trigger, listEl(contentH), 700, 390)
    expect(placement.maxHeight).toBeUndefined()
    expect(placement.top).toBeGreaterThanOrEqual(8)
    expect(placement.top + contentH).toBeLessThanOrEqual(700 - 8)
    expect(placement.top + contentH).toBeGreaterThan(trigger.bottom)
  })

  it('opens below the trigger when the full list fits there', () => {
    const trigger = new DOMRect(24, 80, 320, 48)
    const placement = computeConferenceTableListboxPlacement(trigger, listEl(200), 800, 390)
    expect(placement.top).toBe(trigger.bottom + 4)
    expect(placement.maxHeight).toBeUndefined()
    expect(placement.width).toBe(320)
  })

  it('opens above the trigger when that is the side with room', () => {
    const trigger = new DOMRect(24, 640, 320, 48)
    const contentH = 200
    const placement = computeConferenceTableListboxPlacement(trigger, listEl(contentH), 800, 390)
    expect(placement.maxHeight).toBeUndefined()
    expect(placement.top).toBe(trigger.top - 4 - contentH)
  })

  it('scrolls inside the viewport when the options are taller than the screen', () => {
    const trigger = new DOMRect(24, 200, 280, 48)
    const placement = computeConferenceTableListboxPlacement(trigger, listEl(480), 360, 320)
    expect(placement.top).toBe(8)
    expect(placement.maxHeight).toBe(360 - 16)
    expect(placement.left).toBeGreaterThanOrEqual(8)
  })
})

describe('ConferenceTableListbox', () => {
  it('opens the meeting lengths on the page, outside a clipping modal panel', () => {
    const onChange = jest.fn()
    render(
      <div className="gospel-modal-safe-panel max-h-[88vh] overflow-y-auto">
        <ConferenceTableListbox label="Length" value="25" options={lengths} onChange={onChange} />
      </div>
    )
    fireEvent.click(screen.getByRole('button', { name: 'Length' }))
    const list = screen.getByRole('listbox', { name: 'Length' })
    expect(list.parentElement).toBe(document.body)
    expect(document.querySelector('.gospel-modal-safe-panel')?.contains(list)).toBe(false)
    expect(list.className).toContain('fixed')
    for (const minutes of MEETING_LENGTHS) {
      expect(screen.getByRole('option', { name: new RegExp(`${minutes} minutes`) })).toBeInTheDocument()
    }
    fireEvent.click(screen.getByRole('option', { name: /60 minutes/ }))
    expect(onChange).toHaveBeenCalledWith('60')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })
})
