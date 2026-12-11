import * as React from 'react'

import { findHighlights, HighlightText } from '@/components/highlight-text'
import { Input } from '@/components/ui/input'

const customers = [
  { name: 'Ada Lovelace', company: 'Analytical Engines Ltd', city: 'London' },
  { name: 'Grace Hopper', company: 'Compiler Co.', city: 'New York' },
  { name: 'Zoë Martín', company: 'Café Núñez', city: 'Málaga' },
  { name: 'Alan Turing', company: 'Bletchley Data', city: 'Manchester' },
  { name: 'Katherine Johnson', company: 'Orbital Maths', city: 'Hampton' },
]

export default function HighlightTextDemo() {
  const [query, setQuery] = React.useState('cafe ma')
  const rows = customers.filter(
    (c) => !query.trim() || findHighlights(`${c.name} ${c.company} ${c.city}`, query).length > 0,
  )
  return (
    <div className="grid w-full max-w-md gap-3">
      <Input
        aria-label="Search customers"
        placeholder="Search customers…"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <ul className="divide-y rounded-md border text-sm">
        {rows.map((c) => (
          <li key={c.name} className="grid gap-0.5 px-3 py-2">
            <HighlightText text={c.name} query={query} className="font-medium" />
            <span className="text-muted-foreground">
              <HighlightText text={`${c.company} · ${c.city}`} query={query} />
            </span>
          </li>
        ))}
        {rows.length === 0 && (
          <li className="text-muted-foreground px-3 py-6 text-center">No customers found.</li>
        )}
      </ul>
    </div>
  )
}
