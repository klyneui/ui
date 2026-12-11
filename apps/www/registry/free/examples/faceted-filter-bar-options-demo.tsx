import { ArrowDownIcon, ArrowRightIcon, ArrowUpIcon, UserIcon } from 'lucide-react'

import { FacetedFilter, type FacetFilter } from '@/components/faceted-filter-bar'

const priority: FacetFilter = {
  id: 'priority',
  label: 'Priority',
  multiple: false,
  options: [
    { value: 'high', label: 'High', icon: <ArrowUpIcon />, description: 'Within a day', count: 4 },
    {
      value: 'medium',
      label: 'Medium',
      icon: <ArrowRightIcon />,
      description: 'This week',
      count: 4,
    },
    {
      value: 'low',
      label: 'Low',
      icon: <ArrowDownIcon />,
      description: 'When there is time',
      count: 4,
    },
  ],
}

const names = [
  'Ada',
  'Ben',
  'Cy',
  'Dee',
  'Eve',
  'Fay',
  'Gus',
  'Hal',
  'Ida',
  'Jo',
  'Kai',
  'Lea',
  'Max',
  'Nia',
  'Oto',
  'Pia',
  'Quin',
  'Rae',
  'Sol',
  'Tia',
]
const owner: FacetFilter = {
  id: 'owner',
  label: 'Owner',
  icon: <UserIcon />,
  options: names.map((name, i) => ({
    value: name.toLowerCase(),
    label: name,
    count: (i * 7) % 11,
  })),
}

const status: FacetFilter = {
  id: 'status',
  label: 'Status',
  options: [
    { value: 'todo', label: 'Todo', count: 5 },
    { value: 'doing', label: 'In progress', count: 3 },
    { value: 'blocked', label: 'Blocked', count: 0 },
    { value: 'done', label: 'Done', count: 8 },
  ],
}

export default function FacetedFilterBarOptionsDemo() {
  return (
    <div className="flex flex-col items-start gap-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <FacetedFilter filter={priority} defaultValue={['high']} />
        <FacetedFilter filter={owner} defaultValue={['ada', 'ben', 'cy']} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <FacetedFilter
          filter={status}
          defaultValue={['todo']}
          variant="outline"
          size="default"
          chips="count"
        />
        <FacetedFilter filter={status} variant="ghost" hideEmpty />
      </div>
    </div>
  )
}
