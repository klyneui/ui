import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js'

import type { CleanResult } from './types'

export interface PhoneOptions {
  /** Country assumed for numbers written without a +country code. */
  defaultCountry?: CountryCode
  /** Output format. `e164` (default) is `+447400123456`. */
  format?: 'e164' | 'international' | 'national' | 'rfc3966'
}

export interface PhoneResult extends CleanResult {
  /** The number's country, when it could be read. */
  country?: CountryCode
  /** An extension found after the number ("ext. 12"), kept out of `value`. */
  extension?: string
}

/** Reads a phone number written any common way and writes it in one format (E.164 by default). */
export function normalizePhone(input: string, options: PhoneOptions = {}): PhoneResult {
  const { defaultCountry, format = 'e164' } = options
  const text = input.trim()
  if (!text) return { value: input, changed: false, valid: true }
  const prepared = text.replace(/^00(?=\s*[1-9])/, '+').replace(/^(\+\d{1,3})\s*\(0\)/, '$1')
  const parsed = parsePhoneNumberFromString(
    prepared,
    defaultCountry ? { defaultCountry } : undefined,
  )
  if (!parsed || !parsed.isValid()) return { value: input, changed: false, valid: false }

  const value =
    format === 'international'
      ? parsed.formatInternational().replace(/ ext\. .*$/, '')
      : format === 'national'
        ? parsed.formatNational().replace(/ ext\. .*$/, '')
        : format === 'rfc3966'
          ? parsed.getURI().replace(/;ext=.*$/, '')
          : parsed.number
  return {
    value,
    changed: value !== input,
    valid: true,
    ...(parsed.country ? { country: parsed.country } : {}),
    ...(parsed.ext ? { extension: parsed.ext } : {}),
  }
}
