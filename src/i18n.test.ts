import { describe, expect, it } from 'vitest'
import { makeI18n, pluralForm, STRINGS } from './i18n'
import { detectLang, parseSettings } from './settings'

describe('pluralForm', () => {
  const forms = ['szczyt', 'szczyty', 'szczytów'] as const
  it('uses the three Polish forms', () => {
    expect([0, 1, 2, 4, 5, 11, 12, 14, 21, 22, 24, 25, 112, 122].map((n) => pluralForm('pl', n, forms))).toEqual([
      'szczytów', 'szczyt', 'szczyty', 'szczyty', 'szczytów', 'szczytów', 'szczytów', 'szczytów',
      'szczytów', 'szczyty', 'szczyty', 'szczytów', 'szczytów', 'szczyty',
    ])
  })
  it('uses one/many in English', () => {
    expect(makeI18n('en').count(1, STRINGS.en.peaks)).toBe('1 peak')
    expect(makeI18n('en').count(0, STRINGS.en.peaks)).toBe('0 peaks')
    expect(makeI18n('pl').count(3, STRINGS.pl.ascents)).toBe('3 wejścia')
  })
})

describe('strings', () => {
  it('Polish has every English string', () => {
    expect(Object.keys(STRINGS.pl).sort()).toEqual(Object.keys(STRINGS.en).sort())
  })
})

describe('settings', () => {
  it('defaults to KGP on, auto theme, and the browser language', () => {
    const defaults = { lang: 'pl' as const, theme: 'auto' as const, kgp: true }
    expect(parseSettings(null, defaults)).toEqual(defaults)
    expect(parseSettings({ kgp: false, theme: 'dark', lang: 'en' }, defaults)).toEqual({ kgp: false, theme: 'dark', lang: 'en' })
    expect(parseSettings({ kgp: 'yes', theme: 'purple', lang: 'de' }, defaults)).toEqual(defaults)
  })
  it('detects Polish from the browser languages', () => {
    expect(detectLang(['pl-PL', 'en'])).toBe('pl')
    expect(detectLang(['de-DE', 'pl'])).toBe('pl')
    expect(detectLang(['en-GB', 'pl'])).toBe('en')
    expect(detectLang(['de-DE'])).toBe('en')
  })
})
