export type FakeWakeLockSentinel = WakeLockSentinel & { release: jest.Mock<Promise<void>, []> }

export type FakeScreenWakeLock = {
  request: jest.Mock<Promise<WakeLockSentinel>, [WakeLockType?]>
  sentinels: FakeWakeLockSentinel[]
  systemRelease: (index: number) => void
}

function createFakeSentinel(): FakeWakeLockSentinel {
  const target = new EventTarget()
  const release = jest.fn(async () => {
    target.dispatchEvent(new Event('release'))
  })
  return Object.assign(target, {
    onrelease: null,
    released: false,
    type: 'screen' as const,
    release,
  }) as FakeWakeLockSentinel
}

export function installFakeScreenWakeLock(): FakeScreenWakeLock {
  const sentinels: FakeWakeLockSentinel[] = []
  const request = jest.fn(async () => {
    const sentinel = createFakeSentinel()
    sentinels.push(sentinel)
    return sentinel
  })
  Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true })
  return {
    request,
    sentinels,
    systemRelease: (index) => {
      sentinels[index].dispatchEvent(new Event('release'))
    },
  }
}

export function uninstallFakeScreenWakeLock(): void {
  delete (navigator as { wakeLock?: unknown }).wakeLock
}

export function setDocumentVisibilityForTests(state: DocumentVisibilityState): void {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
}
