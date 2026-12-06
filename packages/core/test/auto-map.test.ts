import { describe, expect, it } from 'vitest'

import { autoMap, normalizeHeader, similarity, type TargetField } from '../src'

const fields: TargetField[] = [
  { key: 'firstName', label: 'First name', required: true },
  { key: 'email', label: 'Email', aliases: ['mail', 'email address'] },
  { key: 'phone', label: 'Phone number', aliases: ['mobile', 'tel'] },
]

describe('normalizeHeader', () => {
  it('lowercases and strips punctuation, spaces and accents', () => {
    expect(normalizeHeader(' First_Name ')).toBe('firstname')
    expect(normalizeHeader('E-Mail')).toBe('email')
    expect(normalizeHeader('Café')).toBe('cafe')
  })
})

describe('similarity', () => {
  it('is 1 for identical strings and 0 for unrelated ones', () => {
    expect(similarity('email', 'email')).toBe(1)
    expect(similarity('email', 'zzzz')).toBe(0)
  })
})

describe('autoMap', () => {
  it('maps exact, alias and fuzzy matches', () => {
    const { mapping } = autoMap(['First Name', 'E-Mail', 'Mobile'], fields)
    expect(mapping).toEqual({ firstName: 0, email: 1, phone: 2 })
  })

  it('leaves fields unmapped when nothing is close enough', () => {
    const { mapping } = autoMap(['Company', 'Country'], fields)
    expect(mapping).toEqual({ firstName: null, email: null, phone: null })
  })

  it('never uses one source column for two fields', () => {
    const { mapping } = autoMap(
      ['email'],
      [
        { key: 'email', label: 'Email' },
        { key: 'workEmail', label: 'Work email' },
      ],
    )
    expect(mapping).toEqual({ email: 0, workEmail: null })
  })

  it('reports confidence for each suggestion', () => {
    const { confidence } = autoMap(['Email Address'], fields)
    expect(confidence.email).toBe(1)
  })
})
