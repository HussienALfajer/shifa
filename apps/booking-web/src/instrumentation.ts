/** Runs once as the server starts (slice A-11a-03). */
export async function register(): Promise<void> {
  if (process.env['NEXT_RUNTIME'] === 'nodejs') await import('./lib/start.ts');
}
