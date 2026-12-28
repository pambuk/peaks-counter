import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addPeak, emptyData } from './model'
import { damagedCopies, deleteDamagedCopy, loadData, saveData, STORAGE_KEY } from './storage'

class FakeStorage {
  map = new Map<string, string>()
  full = false
  get length() {
    return this.map.size
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null
  }
  getItem(k: string) {
    return this.map.get(k) ?? null
  }
  setItem(k: string, v: string) {
    if (this.full) throw new Error('QuotaExceededError')
    this.map.set(k, v)
  }
  removeItem(k: string) {
    this.map.delete(k)
  }
}

let store: FakeStorage
beforeEach(() => {
  store = new FakeStorage()
  vi.stubGlobal('localStorage', store)
})

const saved = () => JSON.stringify(addPeak(emptyData(), 'Rysy', 2499))

describe('loadData', () => {
  it('starts empty, with no damage, when nothing is saved', () => {
    expect(loadData()).toEqual({ data: emptyData() })
    expect(damagedCopies()).toEqual([])
  })

  it('reads back what was saved', () => {
    const data = addPeak(emptyData(), 'Rysy', 2499)
    saveData(data)
    expect(loadData()).toEqual({ data })
    expect(damagedCopies()).toEqual([])
  })

  it.each([
    ['cut off', saved().slice(0, -5)],
    ['blank', ''],
    ['null', 'null'],
    ['the wrong shape', '{"version":1,"peaks":{}}'],
    ['one broken entry', '{"version":1,"peaks":[{"id":1}],"ascents":[]}'],
    ['a newer version', '{"version":2,"peaks":[],"ascents":[]}'],
  ])('reports data that is %s, sets it aside and leaves the original alone', (_, raw) => {
    store.map.set(STORAGE_KEY, raw)
    expect(loadData()).toEqual({ data: emptyData(), damage: { raw, kept: true } })
    expect(damagedCopies().map((c) => c.raw)).toEqual([raw])
    expect(store.getItem(STORAGE_KEY)).toBe(raw)
  })

  it('keeps one copy however often the same damaged data is loaded', () => {
    store.map.set(STORAGE_KEY, '{oops')
    loadData()
    loadData()
    expect(damagedCopies()).toHaveLength(1)
  })

  it('keeps an earlier copy when data is damaged again', () => {
    vi.useFakeTimers()
    try {
      vi.setSystemTime('2026-01-01T10:00:00Z')
      store.map.set(STORAGE_KEY, '{first')
      loadData()
      saveData(emptyData())
      vi.setSystemTime('2026-02-01T10:00:00Z')
      store.map.set(STORAGE_KEY, '{second')
      loadData()
    } finally {
      vi.useRealTimers()
    }
    const copies = damagedCopies()
    expect(copies.map((c) => [c.date, c.raw])).toEqual([
      ['2026-01-01T10:00:00.000Z', '{first'],
      ['2026-02-01T10:00:00.000Z', '{second'],
    ])
    deleteDamagedCopy(copies[0].key)
    expect(damagedCopies().map((c) => c.raw)).toEqual(['{second'])
  })

  it('says so when there is no room for a copy', () => {
    store.map.set(STORAGE_KEY, '{oops')
    store.full = true
    expect(loadData().damage).toEqual({ raw: '{oops', kept: false })
    expect(store.getItem(STORAGE_KEY)).toBe('{oops')
  })
})
