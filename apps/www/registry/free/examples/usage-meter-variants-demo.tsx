import { DatabaseIcon, HardDriveIcon, UsersIcon, ZapIcon } from 'lucide-react'

import { UsageMeter, type UsageState } from '@/components/usage-meter'
import { Button } from '@/components/ui/button'

const format = (n: number) => n.toLocaleString('en-US')

const upgrade = (state: UsageState) =>
  state === 'warning' || state === 'over' ? (
    <Button size="sm" variant="outline" className="h-7">
      Upgrade
    </Button>
  ) : null

export default function UsageMeterVariantsDemo() {
  return (
    <div className="grid w-full max-w-xl gap-8">
      <Section title='variant="ring"'>
        <div className="grid gap-4 sm:grid-cols-3">
          <UsageMeter variant="ring" label="Rows" used={4200} limit={10000} format={format} />
          <UsageMeter
            variant="ring"
            label="Storage"
            used={8600}
            limit={10000}
            unit="MB"
            format={format}
          />
          <UsageMeter variant="ring" label="API calls" used={11200} limit={10000} format={format} />
        </div>
      </Section>

      <Section title='variant="segments"'>
        <UsageMeter
          variant="segments"
          label="Seats"
          icon={<UsersIcon />}
          used={7}
          limit={10}
          unit="seats"
          display="remaining"
        />
      </Section>

      <Section title="breakdown">
        <UsageMeter
          label="Storage"
          icon={<HardDriveIcon />}
          description="Resets on the 1st"
          used={7400}
          limit={10000}
          unit="MB"
          format={format}
          breakdown={[
            { label: 'Images', value: 3900 },
            { label: 'Video', value: 2300 },
            { label: 'Documents', value: 900 },
            { label: 'Other', value: 300 },
          ]}
        />
      </Section>

      <Section title='variant="inline" · action'>
        <div className="grid gap-3">
          <UsageMeter
            variant="inline"
            size="sm"
            label="Rows"
            icon={<DatabaseIcon />}
            used={2100}
            limit={10000}
            display="percent"
            format={format}
            action={upgrade}
          />
          <UsageMeter
            variant="inline"
            size="sm"
            label="API calls"
            icon={<ZapIcon />}
            used={9300}
            limit={10000}
            display="percent"
            format={format}
            action={upgrade}
            showStatus={false}
          />
        </div>
      </Section>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-3">
      <span className="text-muted-foreground font-mono text-xs">{title}</span>
      {children}
    </div>
  )
}
