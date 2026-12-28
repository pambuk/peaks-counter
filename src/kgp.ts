// Korona Gór Polski (Crown of Polish Mountains): the 28 peaks of the PTTK list.
// A user's peak counts toward KGP when it is linked to one of these, either
// explicitly (Peak.kgpId) or automatically by name.

import type { AppData, Peak } from './model'

export interface KgpPeak {
  id: string
  name: string
  elevation: number
  range: string
  /** Other names people write for this peak (matched like the main name). */
  aliases?: string[]
}

export const KGP_TOTAL = 28

/** Peak.kgpId value meaning "this peak is not a KGP peak, don't auto-match it". */
export const KGP_NONE = 'none'

export const KGP_PEAKS: KgpPeak[] = [
  { id: 'rysy', name: 'Rysy', elevation: 2499, range: 'Tatry' },
  { id: 'babia-gora', name: 'Babia Góra', elevation: 1725, range: 'Beskid Żywiecki', aliases: ['Diablak'] },
  { id: 'sniezka', name: 'Śnieżka', elevation: 1603, range: 'Karkonosze' },
  { id: 'snieznik', name: 'Śnieżnik', elevation: 1425, range: 'Masyw Śnieżnika' },
  { id: 'tarnica', name: 'Tarnica', elevation: 1346, range: 'Bieszczady' },
  { id: 'turbacz', name: 'Turbacz', elevation: 1310, range: 'Gorce' },
  { id: 'radziejowa', name: 'Radziejowa', elevation: 1266, range: 'Beskid Sądecki' },
  { id: 'skrzyczne', name: 'Skrzyczne', elevation: 1257, range: 'Beskid Śląski' },
  { id: 'mogielica', name: 'Mogielica', elevation: 1170, range: 'Beskid Wyspowy' },
  { id: 'wysoka-kopa', name: 'Wysoka Kopa', elevation: 1126, range: 'Góry Izerskie' },
  { id: 'rudawiec', name: 'Rudawiec', elevation: 1112, range: 'Góry Bialskie' },
  { id: 'orlica', name: 'Orlica', elevation: 1084, range: 'Góry Orlickie' },
  { id: 'wysoka', name: 'Wysoka', elevation: 1050, range: 'Pieniny', aliases: ['Wysokie Skałki'] },
  { id: 'wielka-sowa', name: 'Wielka Sowa', elevation: 1015, range: 'Góry Sowie' },
  { id: 'lackowa', name: 'Lackowa', elevation: 997, range: 'Beskid Niski' },
  { id: 'kowadlo', name: 'Kowadło', elevation: 989, range: 'Góry Złote' },
  { id: 'jagodna', name: 'Jagodna', elevation: 977, range: 'Góry Bystrzyckie' },
  { id: 'skalnik', name: 'Skalnik', elevation: 945, range: 'Rudawy Janowickie' },
  { id: 'waligora', name: 'Waligóra', elevation: 936, range: 'Góry Kamienne' },
  { id: 'czupel', name: 'Czupel', elevation: 933, range: 'Beskid Mały' },
  { id: 'szczeliniec-wielki', name: 'Szczeliniec Wielki', elevation: 919, range: 'Góry Stołowe', aliases: ['Szczeliniec'] },
  { id: 'lubomir', name: 'Lubomir', elevation: 904, range: 'Beskid Makowski' },
  { id: 'biskupia-kopa', name: 'Biskupia Kopa', elevation: 890, range: 'Góry Opawskie' },
  { id: 'chelmiec', name: 'Chełmiec', elevation: 851, range: 'Góry Wałbrzyskie' },
  { id: 'klodzka-gora', name: 'Kłodzka Góra', elevation: 765, range: 'Góry Bardzkie' },
  { id: 'skopiec', name: 'Skopiec', elevation: 724, range: 'Góry Kaczawskie' },
  { id: 'sleza', name: 'Ślęża', elevation: 718, range: 'Masyw Ślęży' },
  { id: 'lysica', name: 'Łysica', elevation: 614, range: 'Góry Świętokrzyskie' },
]

const byId = new Map(KGP_PEAKS.map((k) => [k.id, k]))

export const kgpById = (id: string): KgpPeak | undefined => byId.get(id)

/** Lowercase, strip Polish diacritics and punctuation so "sniezka" matches "Śnieżka". */
export function normalizeName(s: string): string {
  return s
    .toLocaleLowerCase('pl')
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const byName = new Map<string, KgpPeak>()
for (const k of KGP_PEAKS) for (const n of [k.name, ...(k.aliases ?? [])]) byName.set(normalizeName(n), k)

/** KGP entry whose name or alias matches, ignoring case, diacritics and a "(…)" suffix. */
export function matchKgpByName(name: string): KgpPeak | undefined {
  return byName.get(normalizeName(name)) ?? byName.get(normalizeName(name.replace(/\(.*\)/g, '')))
}

/** How many characters to type before suggestions appear. */
const SUGGEST_MIN = 2

/**
 * KGP peaks to offer while a name is being typed: any word of the name or an alias may start with the text
 * ("gor" finds Babia Góra). Names that begin with it come first.
 */
export function suggestKgp(typed: string, limit = 5): KgpPeak[] {
  const q = normalizeName(typed)
  if (q.length < SUGGEST_MIN) return []
  const starts: KgpPeak[] = []
  const inside: KgpPeak[] = []
  for (const k of KGP_PEAKS) {
    const names = [k.name, ...(k.aliases ?? [])].map(normalizeName)
    if (names.some((n) => n.startsWith(q))) starts.push(k)
    else if (names.some((n) => n.includes(` ${q}`))) inside.push(k)
  }
  return [...starts, ...inside].slice(0, limit)
}

/**
 * The user's peak that a newly typed name would duplicate: the same name (ignoring case and diacritics),
 * or another name for the same KGP peak ("Diablak" when Babia Góra is on the list).
 */
export function findDuplicate(peaks: Peak[], typed: string): Peak | undefined {
  // Names with no Latin letters or digits normalize to nothing, so compare those as written.
  const key = (s: string) => normalizeName(s) || s.trim().toLocaleLowerCase()
  const q = key(typed)
  if (!q) return undefined
  const sameName = peaks.find((p) => key(p.name) === q)
  if (sameName) return sameName
  const kgp = matchKgpByName(typed)
  return kgp && peaks.find((p) => kgpFor(p)?.id === kgp.id)
}

/** The KGP peak this user peak counts as: explicit link first, else name match. */
export function kgpFor(peak: Peak): KgpPeak | undefined {
  if (peak.kgpId === KGP_NONE) return undefined
  if (peak.kgpId) return kgpById(peak.kgpId)
  return matchKgpByName(peak.name)
}

export interface KgpStatus {
  kgp: KgpPeak
  /** User peaks linked to this KGP peak (usually 0 or 1). */
  peaks: Peak[]
  /** Date of the first ascent of any linked peak, if reached. */
  firstReached?: string
}

/** Status of all 28 KGP peaks for this data, in list order. */
export function kgpProgress(data: AppData): { done: number; total: number; items: KgpStatus[] } {
  const peaksByKgp = new Map<string, Peak[]>()
  for (const p of data.peaks) {
    const k = kgpFor(p)
    if (k) peaksByKgp.set(k.id, [...(peaksByKgp.get(k.id) ?? []), p])
  }
  const firstByPeak = new Map<string, string>()
  for (const a of data.ascents) {
    const cur = firstByPeak.get(a.peakId)
    if (!cur || a.date < cur) firstByPeak.set(a.peakId, a.date)
  }
  let done = 0
  const items = KGP_PEAKS.map((kgp) => {
    const peaks = peaksByKgp.get(kgp.id) ?? []
    let firstReached: string | undefined
    for (const p of peaks) {
      const d = firstByPeak.get(p.id)
      if (d && (!firstReached || d < firstReached)) firstReached = d
    }
    if (firstReached) done++
    return { kgp, peaks, firstReached }
  })
  return { done, total: KGP_TOTAL, items }
}
