/**
 * @jest-environment jsdom
 */

import { act, fireEvent, render, screen } from '@testing-library/react'
import { KeepScreenAwakeProvider, useKeepScreenAwake } from '@/contexts/KeepScreenAwakeContext'
import { resetGospelClientStorageForTests } from '@/lib/gospelClientStorage'
import { getScreenWakeLockSnapshot, resetScreenWakeLockForTests } from '@/lib/screenWakeLock'
import {
  installFakeScreenWakeLock,
  uninstallFakeScreenWakeLock,
  type FakeScreenWakeLock,
} from '@/lib/testing/fakeScreenWakeLock'
import { installTestLocalStorage } from '@/lib/testing/testLocalStorage'

const STORAGE_KEY = 'gospel-keep-screen-awake'

function Probe() {
  const { keepScreenAwake, setKeepScreenAwake } = useKeepScreenAwake()
  return (
    <button type="button" onClick={() => setKeepScreenAwake(!keepScreenAwake)}>
      {keepScreenAwake ? 'awake on' : 'awake off'}
    </button>
  )
}

function renderProvider() {
  return render(
    <KeepScreenAwakeProvider>
      <Probe />
    </KeepScreenAwakeProvider>
  )
}

async function flushMicrotasks() {
  await act(async () => {
    for (let i = 0; i < 5; i += 1) await Promise.resolve()
  })
}

describe('KeepScreenAwakeContext', () => {
  let wakeLock: FakeScreenWakeLock
  let storage: Storage

  beforeEach(() => {
    resetGospelClientStorageForTests()
    storage = installTestLocalStorage()
    wakeLock = installFakeScreenWakeLock()
  })

  afterEach(() => {
    resetScreenWakeLockForTests()
    uninstallFakeScreenWakeLock()
  })

  it('defaults to off and does not acquire the wake lock', async () => {
    renderProvider()
    await flushMicrotasks()

    expect(screen.getByRole('button', { name: 'awake off' })).toBeInTheDocument()
    expect(wakeLock.request).not.toHaveBeenCalled()
  })

  it('treats an unrecognized stored value as off', async () => {
    storage.setItem(STORAGE_KEY, 'yes')
    renderProvider()
    await flushMicrotasks()

    expect(screen.getByRole('button', { name: 'awake off' })).toBeInTheDocument()
    expect(wakeLock.request).not.toHaveBeenCalled()
  })

  it('toggling on saves `on` and acquires; toggling off saves `off` and releases', async () => {
    renderProvider()

    fireEvent.click(screen.getByRole('button', { name: 'awake off' }))
    await flushMicrotasks()

    expect(storage.getItem(STORAGE_KEY)).toBe('on')
    expect(screen.getByRole('button', { name: 'awake on' })).toBeInTheDocument()
    expect(wakeLock.request).toHaveBeenCalledTimes(1)
    expect(getScreenWakeLockSnapshot()).toBe('active')

    fireEvent.click(screen.getByRole('button', { name: 'awake on' }))
    await flushMicrotasks()

    expect(storage.getItem(STORAGE_KEY)).toBe('off')
    expect(wakeLock.sentinels[0].release).toHaveBeenCalledTimes(1)
    expect(getScreenWakeLockSnapshot()).toBe('idle')
  })

  it('acquires on mount when `on` is already saved', async () => {
    storage.setItem(STORAGE_KEY, 'on')
    renderProvider()
    await flushMicrotasks()

    expect(screen.getByRole('button', { name: 'awake on' })).toBeInTheDocument()
    expect(wakeLock.request).toHaveBeenCalledTimes(1)
  })

  it('releases its hold when the provider unmounts', async () => {
    storage.setItem(STORAGE_KEY, 'on')
    const { unmount } = renderProvider()
    await flushMicrotasks()

    unmount()
    await flushMicrotasks()

    expect(wakeLock.sentinels[0].release).toHaveBeenCalledTimes(1)
  })
})
