import { ErrorCell } from '@/components/error-cell'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

export default function ErrorCellDemo() {
  return (
    <Table className="max-w-lg">
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Age</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>Ada Lovelace</TableCell>
          <TableCell>ada@example.com</TableCell>
          <TableCell>36</TableCell>
        </TableRow>
        <TableRow>
          <TableCell>Grace Hopper</TableCell>
          <TableCell>
            <ErrorCell value="grace@" error="Not a valid email address" />
          </TableCell>
          <TableCell>
            <ErrorCell value="-5" error={['Must be positive', 'Must be a whole number']} />
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  )
}
