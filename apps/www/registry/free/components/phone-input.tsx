'use client'

import * as React from 'react'
import { cn } from 'cn'
import {
  AsYouType,
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
  type NumberType,
} from 'libphonenumber-js'
import { CheckIcon, ChevronsUpDownIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

export type { CountryCode }

export interface PhoneDetails {
  /** The number's country, or the selected one while it is incomplete. */
  country: CountryCode | undefined
  valid: boolean
  /** The length is right for the country, even if the number isn't assigned. */
  possible: boolean
  /** `MOBILE`, `FIXED_LINE` and so on, when it can be told. */
  type: NumberType | undefined
}

export interface PhoneInputLabels {
  phone: string
  country: string
  search: string
  noResults: string
  placeholder: string
}

export const defaultPhoneInputLabels: PhoneInputLabels = {
  phone: 'Phone number',
  country: 'Country',
  search: 'Search countries',
  noResults: 'No country found',
  placeholder: 'Enter a phone number',
}

export interface PhoneInputProps {
  /** E.164, such as `+447911123456`, or `''`. */
  value?: string
  defaultValue?: string
  onValueChange?: (value: string, details: PhoneDetails) => void
  /** The country selected at first. Defaults to `US`. */
  defaultCountry?: CountryCode
  onCountryChange?: (country: CountryCode) => void
  /** Only these countries are offered. */
  countries?: CountryCode[]
  /** Listed first, above a separator. */
  preferredCountries?: CountryCode[]
  /** One field for numbers starting with `+`, with no country picker. */
  international?: boolean
  /** When to mark the field invalid. */
  validateOn?: 'blur' | 'change' | 'never'
  /** Show flags in the picker. Some systems (Windows) draw flag emoji as letters. */
  showFlags?: boolean
  /** Show the dialling code on the country button. */
  showDialCode?: boolean
  /** Language for country names. Defaults to the browser's. */
  locale?: string
  size?: 'sm' | 'default' | 'lg'
  disabled?: boolean
  placeholder?: string
  /** Adds a hidden input with the E.164 value, for forms. */
  name?: string
  id?: string
  autoFocus?: boolean
  labels?: Partial<PhoneInputLabels>
  className?: string
}

const flagOf = (code: string) =>
  String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65))

const namesCache = new Map<string, Intl.DisplayNames | null>()
function countryName(code: string, locale?: string) {
  const key = locale ?? ''
  if (!namesCache.has(key)) {
    try {
      namesCache.set(key, new Intl.DisplayNames(locale ? [locale] : undefined, { type: 'region' }))
    } catch {
      namesCache.set(key, null)
    }
  }
  return namesCache.get(key)?.of(code) ?? code
}

interface Parsed {
  text: string
  value: string
  details: PhoneDetails
  detected?: CountryCode
}

function parseTyped(raw: string, country: CountryCode | undefined): Parsed {
  const formatter = new AsYouType(country)
  const text = formatter.input(raw)
  const number = formatter.getNumber()
  const detected = (formatter.getCountry() ?? number?.country) as CountryCode | undefined
  return {
    text,
    value: number?.number ?? '',
    detected,
    details: {
      country: number?.country ?? detected ?? country,
      valid: number?.isValid() ?? false,
      possible: number?.isPossible() ?? false,
      type: number?.getType(),
    },
  }
}

function fromValue(value: string, country: CountryCode, international: boolean) {
  const parsed = value ? parsePhoneNumberFromString(value) : undefined
  if (!parsed) return { text: value, country }
  const next = (parsed.country as CountryCode | undefined) ?? country
  return {
    text: international ? parsed.formatInternational() : parsed.formatNational(),
    country: next,
  }
}

/** A phone number field with a country picker, formatting as you type and E.164 values. */
export function PhoneInput(props: PhoneInputProps) {
  const {
    defaultValue,
    onValueChange,
    defaultCountry = 'US',
    onCountryChange,
    countries,
    preferredCountries,
    international = false,
    validateOn = 'blur',
    showFlags = true,
    showDialCode = true,
    locale,
    size = 'default',
    disabled = false,
    placeholder,
    name,
    id,
    autoFocus,
    labels: labelsProp,
    className,
  } = props
  const labels = { ...defaultPhoneInputLabels, ...labelsProp }
  const controlled = 'value' in props
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [open, setOpen] = React.useState(false)
  const [touched, setTouched] = React.useState(false)
  const [state, setState] = React.useState(() => {
    const from = (controlled ? props.value : defaultValue) ?? ''
    return { from, ...fromValue(from, defaultCountry, international) }
  })
  const current =
    controlled && (props.value ?? '') !== state.from
      ? {
          from: props.value ?? '',
          ...fromValue(props.value ?? '', state.country, international),
        }
      : state
  const { text, country } = current
  const value = current.from

  const allowed = React.useMemo(() => {
    const all = (countries ?? getCountries()) as CountryCode[]
    return new Set(all)
  }, [countries])

  const list = React.useMemo(() => {
    const byName = (a: CountryCode, b: CountryCode) =>
      countryName(a, locale).localeCompare(countryName(b, locale), locale)
    const preferred = (preferredCountries ?? []).filter((c) => allowed.has(c))
    const rest = [...allowed].filter((c) => !preferred.includes(c)).sort(byName)
    return { preferred, rest }
  }, [allowed, preferredCountries, locale])

  const parsedNow = parseTyped(text, international ? undefined : country)
  const showInvalid =
    validateOn !== 'never' &&
    (validateOn === 'change' || touched) &&
    text.trim() !== '' &&
    !parsedNow.details.valid

  const apply = (next: Parsed, nextCountry: CountryCode) => {
    setState({ from: next.value, text: next.text, country: nextCountry })
    if (validateOn === 'blur') setTouched(false)
    onValueChange?.(next.value, next.details)
  }

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value
    const atEnd = e.target.selectionStart === null || e.target.selectionStart >= raw.length
    let parsed = parseTyped(raw, international ? undefined : country)
    // Deleting a formatting character would put it straight back: drop the digit before it.
    if (atEnd && raw.length < text.length && parsed.text === text) {
      const digits = raw.replace(/[^\d+]/g, '').slice(0, -1)
      parsed = parseTyped(digits, international ? undefined : country)
    }
    let nextCountry = country
    if (
      !international &&
      raw.trim().startsWith('+') &&
      parsed.detected &&
      parsed.detected !== country &&
      allowed.has(parsed.detected)
    ) {
      nextCountry = parsed.detected
      onCountryChange?.(nextCountry)
    }
    apply({ ...parsed, text: atEnd ? parsed.text : raw }, nextCountry)
  }

  const chooseCountry = (next: CountryCode) => {
    setOpen(false)
    if (next !== country) {
      onCountryChange?.(next)
      const national = text.trim().startsWith('+') ? '' : text
      apply(parseTyped(national, next), next)
    }
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  const dial = `+${getCountryCallingCode(country)}`
  const heights = { sm: 'h-8', default: 'h-9', lg: 'h-10' }[size]

  const item = (code: CountryCode) => {
    const label = countryName(code, locale)
    const code_ = `+${getCountryCallingCode(code)}`
    return (
      <CommandItem
        key={code}
        value={`${label} ${code}`}
        keywords={[code_, code]}
        onSelect={() => chooseCountry(code)}
      >
        {showFlags && (
          <span aria-hidden className="text-base leading-none">
            {flagOf(code)}
          </span>
        )}
        <span className="flex-1 truncate">{label}</span>
        <span className="text-muted-foreground text-xs tabular-nums">{code_}</span>
        <CheckIcon className={cn('size-4', code === country ? 'opacity-100' : 'opacity-0')} />
      </CommandItem>
    )
  }

  return (
    <div data-slot="phone-input" className={cn('flex w-full', className)}>
      {!international && (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              role="combobox"
              aria-expanded={open}
              aria-label={`${labels.country}: ${countryName(country, locale)} (${dial})`}
              disabled={disabled}
              className={cn('shrink-0 gap-1.5 rounded-e-none px-2.5 font-normal', heights)}
            >
              {showFlags && (
                <span aria-hidden className="text-base leading-none">
                  {flagOf(country)}
                </span>
              )}
              {(showDialCode || !showFlags) && (
                <span className="text-sm tabular-nums">{showDialCode ? dial : country}</span>
              )}
              <ChevronsUpDownIcon className="text-muted-foreground size-3.5" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-72 p-0">
            <Command>
              <CommandInput placeholder={labels.search} />
              <CommandList>
                <CommandEmpty>{labels.noResults}</CommandEmpty>
                {list.preferred.length > 0 && (
                  <>
                    <CommandGroup>{list.preferred.map(item)}</CommandGroup>
                    <CommandSeparator />
                  </>
                )}
                <CommandGroup>{list.rest.map(item)}</CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      )}
      <Input
        ref={inputRef}
        id={id}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        autoFocus={autoFocus}
        aria-label={id ? undefined : labels.phone}
        aria-invalid={showInvalid || undefined}
        placeholder={placeholder ?? (international ? '+1 555 123 4567' : labels.placeholder)}
        value={text}
        disabled={disabled}
        onChange={onChange}
        onBlur={() => setTouched(true)}
        className={cn(heights, 'min-w-0 flex-1', !international && '-ms-px rounded-s-none')}
      />
      {name && <input type="hidden" name={name} value={value} />}
    </div>
  )
}
