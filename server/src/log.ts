function write(level: string, args: unknown[]): void {
  const line = [new Date().toISOString(), level, ...args]
  if (level === 'ERROR' || level === 'WARN') console.error(...line)
  else console.log(...line)
}

export const log = {
  info: (...args: unknown[]) => write('INFO', args),
  warn: (...args: unknown[]) => write('WARN', args),
  error: (...args: unknown[]) => write('ERROR', args),
}
