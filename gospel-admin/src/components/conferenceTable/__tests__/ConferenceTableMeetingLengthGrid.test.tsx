import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ConferenceTableMeetingLengthGrid from '@/components/conferenceTable/ConferenceTableMeetingLengthGrid'

describe('ConferenceTableMeetingLengthGrid', () => {
  it('renders all length options and uses the selected tint', () => {
    render(<ConferenceTableMeetingLengthGrid value={30} onChange={jest.fn()} />)
    expect(screen.getByTestId('meeting-length-grid')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '30 minutes' })).toHaveClass('bg-blue-50')
    expect(screen.getByRole('button', { name: '45 minutes' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('calls onChange when a different length is chosen', async () => {
    const user = userEvent.setup()
    const onChange = jest.fn()
    render(<ConferenceTableMeetingLengthGrid value={30} onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: '45 minutes' }))
    expect(onChange).toHaveBeenCalledWith(45)
  })
})