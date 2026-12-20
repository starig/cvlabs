import { z } from 'zod'
const kind = z.enum(['alias', 'skill', 'summary', 'reorder', 'experience'])
function event<Name extends string, Shape extends z.ZodRawShape>(name: Name, shape: Shape) {
  return z.strictObject({ name: z.literal(name), props: z.strictObject(shape) })
}
export const schema = z.discriminatedUnion('name', [
  event('app_opened', {}),
  event('resume_pdf_selected', {}),
  event('resume_pdf_imported', {}),
  event('resume_import_failed', {
    reason: z.enum([
      'invalid',
      'encrypted',
      'no_text',
      'size_limit',
      'page_limit',
      'text_limit',
      'other',
    ]),
  }),
  event('resume_ready', { source: z.enum(['pdf', 'text', 'manual', 'saved']) }),
  event('vacancy_entered', { method: z.enum(['paste', 'typed']) }),
  event('inputs_ready', { first_input: z.enum(['resume', 'vacancy', 'together']) }),
  event('analysis_started', {}),
  event('analysis_completed', { result: z.enum(['scored', 'insufficient_data']) }),
  event('analysis_failed', { reason: z.enum(['worker', 'invalid_result', 'other']) }),
  event('recommendation_applied', { kind }),
  event('recommendation_rejected', { kind }),
  event('pdf_generated', {}),
  event('pdf_download_started', {}),
  event('pdf_export_failed', { reason: z.enum(['render', 'download', 'other']) }),
  event('new_application_started', {}),
])
export type Metric = z.infer<typeof schema>
export interface AnalyticsClient {
  send(metric: Metric): void
  stop(): void
}
export const noop: AnalyticsClient = { send() {}, stop() {} }
export class Recorder implements AnalyticsClient {
  events: Metric[] = []
  send(metric: Metric) {
    this.events.push(metric)
  }
  stop() {}
}
