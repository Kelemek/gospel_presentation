/**
 * @jest-environment jsdom
 */

import {
  acquireScreenWakeLock,
  getScreenWakeLockServerSnapshot,
  getScreenWakeLockSnapshot,
  isScreenWakeLockSupported,
  releaseScreenWakeLock,
  resetScreenWakeLockForTests,
  subscribeScreenWakeLock,
} from '@/lib/screenWakeLock'
import {
  installFakeScreenWakeLock,
  setDocumentVisibilityForTests,
  uninstallFakeScreenWakeLock,
  type FakeScreenWakeLock,
} from '@/lib/testing/fakeScreenWakeLock'

async function flushMicrotasks() {
  for (let i = 0; i < 5; i += 1) await Promise.resolve()
}

describe('screenWakeLock', () => {
  let wakeLock: FakeScreenWakeLock

  beforeEach(() => {
    wakeLock = installFakeScreenWakeLock()
  })

  afterEach(() => {
    resetScreenWakeLockForTests()
    setDocumentVisibilityForTests('visible')
    uninstallFakeScreenWakeLock()
  })

  it('two holders share one request', async () => {
    await acquireScreenWakeLock('conference-timer')
    await acquireScreenWakeLock('keep-awake-setting')

    expect(wakeLock.request).toHaveBeenCalledTimes(1)
    expect(wakeLock.request).toHaveBeenCalledWith('screen')
    expect(getScreenWakeLockSnapshot()).toBe('active')
  })

  it('releases the sentinel once, only when the last holder lets go', async () => {
    await acquireScreenWakeLock('conference-timer')
    await acquireScreenWakeLock('keep-awake-setting')

    await releaseScreenWakeLock('conference-timer')
    expect(wakeLock.sentinels[0].release).not.toHaveBeenCalled()
    expect(getScreenWakeLockSnapshot()).toBe('active')

    await releaseScreenWakeLock('keep-awake-setting')
    await releaseScreenWakeLock('keep-awake-setting')
    expect(wakeLock.sentinels[0].release).toHaveBeenCalledTimes(1)
    expect(getScreenWakeLockSnapshot()).toBe('idle')
  })

  it('re-requests once after the system drops the lock and the page is visible again', async () => {
    await acquireScreenWakeLock('keep-awake-setting')

    setDocumentVisibilityForTests('hidden')
    wakeLock.systemRelease(0)
    await flushMicrotasks()
    expect(getScreenWakeLockSnapshot()).toBe('idle')
    expect(wakeLock.request).toHaveBeenCalledTimes(1)

    setDocumentVisibilityForTests('visible')
    setDocumentVisibilityForTests('visible')
    await flushMicrotasks()

    expect(wakeLock.request).toHaveBeenCalledTimes(2)
    expect(getScreenWakeLockSnapshot()).toBe('active')
  })

  it('does not re-request on visible when nothing holds the lock', async () => {
    await acquireScreenWakeLock('keep-awake-setting')
    await releaseScreenWakeLock('keep-awake-setting')

    setDocumentVisibilityForTests('visible')
    await flushMicrotasks()

    expect(wakeLock.request).toHaveBeenCalledTimes(1)
  })

  it('concurrent acquires share one in-flight request', async () => {
    await Promise.all([
      acquireScreenWakeLock('conference-timer'),
      acquireScreenWakeLock('keep-awake-setting'),
    ])

    expect(wakeLock.request).toHaveBeenCalledTimes(1)
    expect(wakeLock.sentinels).toHaveLength(1)
  })

  it('releases a sentinel that arrives after every holder already let go', async () => {
    const pending = acquireScreenWakeLock('keep-awake-setting')
    await releaseScreenWakeLock('keep-awake-setting')
    await pending

    expect(wakeLock.sentinels[0].release).toHaveBeenCalledTimes(1)
    expect(getScreenWakeLockSnapshot()).toBe('idle')
  })

  it('reports unsupported and makes no request when navigator.wakeLock is missing', async () => {
    uninstallFakeScreenWakeLock()

    await expect(acquireScreenWakeLock('keep-awake-setting')).resolves.toBeUndefined()

    expect(isScreenWakeLockSupported()).toBe(false)
    expect(getScreenWakeLockSnapshot()).toBe('unsupported')
    expect(wakeLock.request).not.toHaveBeenCalled()
  })

  it('a rejected request sets error, keeps the holder, and does not retry on its own', async () => {
    wakeLock.request.mockRejectedValueOnce(new DOMException('Not allowed', 'NotAllowedError'))
    const listener = jest.fn()
    const unsubscribe = subscribeScreenWakeLock(listener)

    await expect(acquireScreenWakeLock('keep-awake-setting')).resolves.toBeUndefined()
    await flushMicrotasks()

    expect(getScreenWakeLockSnapshot()).toBe('error')
    expect(listener).toHaveBeenCalled()
    expect(wakeLock.request).toHaveBeenCalledTimes(1)

    setDocumentVisibilityForTests('visible')
    await flushMicrotasks()
    expect(wakeLock.request).toHaveBeenCalledTimes(2)
    expect(getScreenWakeLockSnapshot()).toBe('active')
    unsubscribe()
  })

  it('server snapshot is idle', () => {
    expect(getScreenWakeLockServerSnapshot()).toBe('idle')
  })
})
