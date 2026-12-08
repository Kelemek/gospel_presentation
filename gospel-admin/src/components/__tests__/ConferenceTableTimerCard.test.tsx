/**
 * @jest-environment jsdom
 */

import { render, screen } from '@testing-library/react'
import ConferenceTableTimerCard from '@/components/ConferenceTableTimerCard'

jest.mock('@/hooks/useConferenceTableTimer', () => ({
  useConferenceTableTimer: () => ({
    elapsedLabel: '00:00',
    showStopState: false,
    showStopButton: false,
    showStart: true,
    start: jest.fn(),
    stop: jest.fn(),
  }),
}))

describe('ConferenceTableTimerCard', () => {
  it('shows a 30-minute timer label above the clock', () => {
    render(<ConferenceTableTimerCard />)
    expect(screen.getByTestId('conference-table-timer-label')).toHaveTextContent('30-minute timer')
    expect(screen.getByTestId('conference-table-timer-elapsed')).toHaveTextContent('00:00')
  })

  it('hides the timer card when the page is printed', () => {
    render(<ConferenceTableTimerCard />)
    expect(screen.getByTestId('conference-table-timer-card')).toHaveClass('print-hide')
  })
})