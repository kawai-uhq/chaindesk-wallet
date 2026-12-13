export interface CsvRow {
  date: number
  network: string
  asset: string
  amount: string
  to: string
  status: string
  txid: string
}

function cell(value: string): string {
  // A leading =, +, - or @ would run as a formula in spreadsheet apps.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return `"${safe.replace(/"/g, '""')}"`
}

export function activityCsv(rows: CsvRow[]): string {
  const header = ['Date (UTC)', 'Network', 'Asset', 'Amount', 'To', 'Status', 'Transaction']
  const lines = rows.map((row) => [
    new Date(row.date).toISOString(),
    row.network,
    row.asset,
    row.amount,
    row.to,
    row.status,
    row.txid,
  ])
  return [header, ...lines].map((line) => line.map(cell).join(',')).join('\r\n')
}
