import { parseCsv } from '@verdeui/core'
import { readFixture, type FixtureName } from '@verdeui/fixtures'
import type { CountryCode } from 'libphonenumber-js'
import { describe, expect, it } from 'vitest'

import {
  detectKind,
  normalize,
  normalizeDate,
  normalizeEmail,
  normalizeName,
  normalizePhone,
  normalizeValues,
  normalizeWhitespace,
} from '../src'

const table = (name: FixtureName) => {
  const t = parseCsv(readFixture(name))
  return t.rows.map((r) => Object.fromEntries(t.headers.map((h, i) => [h, r[i] ?? ''])))
}

describe('normalizeWhitespace', () => {
  it('trims, collapses spaces and removes invisible characters', () => {
    expect(normalizeWhitespace('  a   b​\tc  ')).toEqual({
      value: 'a b c',
      changed: true,
      valid: true,
    })
    expect(normalizeWhitespace('ok').changed).toBe(false)
  })
})

describe('normalizeEmail', () => {
  it.each(table('cleanupEmails'))('$note', ({ raw, expected }) => {
    expect(normalizeEmail(raw!).value).toBe(expected)
  })

  it('flags invalid addresses and says why typos were fixed', () => {
    expect(normalizeEmail('not-an-email')).toMatchObject({ valid: false, changed: false })
    expect(normalizeEmail('katherine@gmial.com')).toMatchObject({
      valid: true,
      changed: true,
      reason: 'Fixed gmial.com to gmail.com',
    })
  })

  it('can keep case, skip typo fixes, and drop Gmail dots and +tags', () => {
    expect(normalizeEmail('Ada@Example.com', { lowercase: false }).value).toBe('Ada@example.com')
    expect(normalizeEmail('k@gmial.com', { fixTypos: false }).value).toBe('k@gmial.com')
    expect(normalizeEmail('a.d.a+news@gmail.com', { gmail: true }).value).toBe('ada@gmail.com')
    expect(normalizeEmail('a.d.a+news@example.com', { gmail: true }).value).toBe(
      'a.d.a+news@example.com',
    )
  })

  it('leaves empty values empty and valid', () => {
    expect(normalizeEmail('')).toEqual({ value: '', changed: false, valid: true })
  })
})

describe('normalizePhone', () => {
  it.each(table('cleanupPhones'))('$note', ({ raw, country, expected }) => {
    expect(normalizePhone(raw!, { defaultCountry: country as CountryCode }).value).toBe(expected)
  })

  it('marks numbers that cannot be real as invalid', () => {
    expect(normalizePhone('12345', { defaultCountry: 'GB' })).toMatchObject({
      valid: false,
      changed: false,
    })
  })

  it('keeps the extension and offers other formats', () => {
    expect(normalizePhone('+44 7400 123456 ext. 12', { defaultCountry: 'GB' })).toMatchObject({
      value: '+447400123456',
      extension: '12',
    })
    expect(
      normalizePhone('07400123456', { defaultCountry: 'GB', format: 'international' }).value,
    ).toBe('+44 7400 123456')
    expect(normalizePhone('07400123456', { defaultCountry: 'GB', format: 'national' }).value).toBe(
      '07400 123456',
    )
  })
})

describe('normalizeName', () => {
  it.each(table('cleanupNames'))('$note', ({ raw, expected }) => {
    expect(normalizeName(raw!).value).toBe(expected)
  })

  it('can also fix mixed-case words', () => {
    expect(normalizeName('jOHN sMITH', { keepMixedCase: false }).value).toBe('John Smith')
    expect(normalizeName('jOHN sMITH').value).toBe('jOHN sMITH')
  })
})

describe('normalizeDate', () => {
  it.each(table('cleanupDates'))('$note', ({ raw, expected }) => {
    expect(normalizeDate(raw!).value).toBe(expected)
  })

  it('reads ambiguous dates month first when asked, and says when it guessed', () => {
    expect(normalizeDate('03/04/2026', { order: 'MDY' }).value).toBe('2026-03-04')
    expect(normalizeDate('03/04/2026').reason).toBe('Read as day/month/year')
    expect(normalizeDate('25/12/2026').reason).toBeUndefined()
  })

  it('writes other formats and turns off Excel serials', () => {
    expect(normalizeDate('2026-12-12', { output: 'dmy' }).value).toBe('12/12/2026')
    expect(normalizeDate('2026-12-12', { output: 'mdy' }).value).toBe('12/12/2026')
    expect(normalizeDate('2026-01-31', { output: (d) => `${d.getMonth() + 1}` }).value).toBe('1')
    expect(normalizeDate('46368', { excelSerial: false }).valid).toBe(false)
  })

  it('marks impossible and unreadable dates invalid', () => {
    expect(normalizeDate('31/02/2026')).toMatchObject({ valid: false, changed: false })
    expect(normalizeDate('soon')).toMatchObject({ valid: false, changed: false })
  })
})

describe('detectKind', () => {
  it('reads the header first', () => {
    expect(detectKind('E-mail address', [])).toBe('email')
    expect(detectKind('Mobile', [])).toBe('phone')
    expect(detectKind('Full name', [])).toBe('name')
    expect(detectKind('Date of birth', [])).toBe('date')
  })

  it('falls back to the values', () => {
    expect(detectKind('Contact', ['a@x.com', 'b@y.org', ''])).toBe('email')
    expect(detectKind('Col 3', ['2026-01-02', '03/04/2026'])).toBe('date')
    expect(detectKind('Col 4', ['+44 7400 123456', '(415) 555-2671'])).toBe('phone')
    expect(detectKind('Notes', ['hello', 'world'])).toBe('text')
  })
})

describe('normalize and normalizeValues', () => {
  it('runs the normaliser for a kind', () => {
    expect(normalize(' A@B.COM ', 'email').value).toBe('a@b.com')
    expect(normalize('  x  y ', 'text').value).toBe('x y')
  })

  it('summarises a column', () => {
    const out = normalizeValues(['ADA@X.COM', 'b@y.org', 'nope'], 'email')
    expect(out.changed).toBe(1)
    expect(out.invalid).toBe(1)
    expect(out.results.map((r) => r.value)).toEqual(['ada@x.com', 'b@y.org', 'nope'])
  })
})
