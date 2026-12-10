/** The warning printed at startup when the fleet is about to sign real transactions. */
export function liveModeWarning(): string {
  return (
    '\n⚠ LIVE MODE: this process will sign and broadcast real transactions with real funds.\n' +
    '  Risk caps are active but are not a guarantee against loss. Ctrl-C or POST /api/kill to halt.\n'
  )
}
