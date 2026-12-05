import { renderHook, act } from '@testing-library/react'
import { useConferenceTableListen } from '@/components/conferenceTable/useConferenceTableListen'
import { claimExclusiveListenOwner } from '@/lib/gospelExclusiveListen'
import { installTestLocalStorage, resetGospelStorageTestState } from '@/lib/testing/testLocalStorage'

const speak = jest.fn()
const cancel = jest.fn()

jest.mock('@/lib/gospelListenSpeechEngine', () => ({
  getGospelListenSpeechEngine: () => ({
    isAvailable: () => true,
    speak,
    cancel,
  }),
}))

jest.mock('@/lib/memorizeListenSpeedStorage', () => ({
  readMemorizeListenSpeedFromStorage: () => 1,
}))

describe('useConferenceTableListen', () => {
  beforeEach(async () => {
    speak.mockClear()
    cancel.mockClear()
    await resetGospelStorageTestState()
    installTestLocalStorage()
  })

  it('reads text and stops when another Listen starts', () => {
    const { result } = renderHook(() => useConferenceTableListen())
    act(() => {
      result.current.speak('Ephesians four.')
    })
    expect(speak).toHaveBeenCalledWith('Ephesians four.', 1, expect.any(Object))
    act(() => {
      claimExclusiveListenOwner('memorize-practice')
    })
    expect(cancel).toHaveBeenCalled()
  })
})
