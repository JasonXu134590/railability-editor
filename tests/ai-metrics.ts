import type { Reporter, TestCase, TestResult } from '@playwright/test/reporter'

interface Metric {
  model: string
  group: string
  i: number
  success: boolean
  claimed: boolean
  outcome: string
  ms: number
  calls: number
  tokens: number
}

// Score saved documents independently of the agent's status and prose.
// A case that fails before export must not disappear from the denominator.
export default class AiMetrics implements Reporter {
  private rows: Metric[] = []
  private runs = 0

  onTestEnd(_test: TestCase, result: TestResult) {
    this.runs++
    const data = result.attachments.find((item) => item.name === 'metrics')?.body
    if (data) this.rows.push(JSON.parse(data.toString()))
  }

  onEnd() {
    const rate = (n: number, d: number) => (d ? +((100 * n) / d).toFixed(2) : null)
    const rows = this.rows
    const successes = rows.filter((row) => row.success)
    const claims = rows.filter((row) => row.claimed)
    const repeated = new Map<string, Metric[]>()
    for (const row of rows) {
      const id = row.group + '/' + row.i
      if (!repeated.has(id)) repeated.set(id, [])
      repeated.get(id)!.push(row)
    }
    const repeats = [...repeated.values()].filter((batch) => batch.length > 1)
    const avg = (key: 'ms' | 'tokens' | 'calls') =>
      successes.length ? +(successes.reduce((sum, row) => sum + row[key], 0) / successes.length).toFixed(2) : null
    console.log(
      'AI_SUMMARY ' +
        JSON.stringify({
          model: rows[0]?.model,
          attempts: this.runs,
          missingResults: this.runs - rows.length,
          savedStateSuccessPercent: rate(successes.length, this.runs),
          falseCompletionPercent: rate(claims.filter((row) => !row.success).length, claims.length),
          falseVerificationCount: rows.filter((row) => row.outcome === 'verified' && !row.success).length,
          partialCount: rows.filter((row) => row.outcome === 'partial').length,
          repeatedSuccessPercent: rate(
            repeats.filter((batch) => batch.every((row) => row.success)).length,
            repeats.length,
          ),
          meanMs: avg('ms'),
          meanCalls: avg('calls'),
          meanTokens: successes.some((row) => row.tokens) ? avg('tokens') : null,
        }),
    )
  }
}
