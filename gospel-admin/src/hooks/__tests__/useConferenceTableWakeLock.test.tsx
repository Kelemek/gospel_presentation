import { renderHook } from '@testing-library/react'
import { useConferenceTableWakeLock } from '@/hooks/useConferenceTableWakeLock'

describe('useConferenceTableWakeLock', () => {
  it('does not throw when the screen lock is rejected', async () => {
    const request = jest.fn().mockRejectedValue(new Error('denied'))
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request },
    })
    const { unmount } = renderHook(() => useConferenceTableWakeLock(true))
    expect(request).toHaveBeenCalledWith('screen')
    await Promise.resolve()
    unmount()
  })
})
