import { ExpandableText } from '@/components/expandable-text'

export default function ExpandableTextDemo() {
  return (
    <div className="max-w-sm text-sm">
      <ExpandableText lines={2}>
        The import ran against the March customer export. Rows with a missing email were skipped,
        phone numbers were normalised to E.164, and 14 duplicate accounts were merged into the
        oldest record. Review the skipped rows before running the next batch, because the same file
        is scheduled to sync again tomorrow morning.
      </ExpandableText>
    </div>
  )
}
