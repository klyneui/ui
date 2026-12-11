'use client'

import { CascadingSelect, type CascadeOption } from '@/components/cascading-select'

const categories: CascadeOption[] = [
  {
    value: 'hardware',
    label: 'Hardware',
    children: [
      {
        value: 'laptops',
        label: 'Laptops',
        children: [
          { value: 'ultrabook', label: 'Ultrabooks' },
          { value: 'workstation', label: 'Workstations' },
        ],
      },
      { value: 'monitors', label: 'Monitors' },
      { value: 'cables', label: 'Cables', disabled: true },
    ],
  },
  {
    value: 'software',
    label: 'Software',
    children: [
      { value: 'licences', label: 'Licences' },
      { value: 'subscriptions', label: 'Subscriptions' },
    ],
  },
]

// Pretend server: each level arrives after a short delay.
const regions: Record<string, CascadeOption[]> = {
  '': [
    { value: 'eu', label: 'Europe' },
    { value: 'asia', label: 'Asia' },
  ],
  eu: [
    { value: 'fr', label: 'France', isLeaf: true },
    { value: 'es', label: 'Spain', isLeaf: true },
  ],
  asia: [
    { value: 'jp', label: 'Japan', isLeaf: true },
    { value: 'in', label: 'India', isLeaf: true },
  ],
}
const loadRegions = (path: string[]) =>
  new Promise<CascadeOption[]>((resolve) =>
    setTimeout(() => resolve(regions[path.join('/')] ?? []), 600),
  )

export default function CascadingSelectOptionsDemo() {
  return (
    <div className="grid w-full max-w-md gap-6">
      <div className="grid gap-1.5">
        <span className="text-sm font-medium">Menu with search</span>
        <CascadingSelect
          layout="menu"
          options={categories}
          placeholder="Pick a category"
          searchable
          clearable
        />
      </div>
      <div className="grid gap-1.5">
        <span className="text-sm font-medium">Any level, last label only</span>
        <CascadingSelect
          layout="menu"
          options={categories}
          placeholder="Pick a category"
          allowPartial
          displayValue={(labels) => labels.at(-1)}
        />
      </div>
      <div className="grid gap-1.5">
        <span className="text-sm font-medium">Loaded on demand, stacked</span>
        <CascadingSelect
          loadOptions={loadRegions}
          orientation="vertical"
          size="sm"
          levels={[{ placeholder: 'Region' }, { placeholder: 'Country' }]}
        />
      </div>
    </div>
  )
}
