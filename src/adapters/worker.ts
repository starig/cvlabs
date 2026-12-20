import type { AnalysisInput, AnalysisResult } from '../domain/analysis'
export type RequestPair = { current: AnalysisInput; base: AnalysisInput }
export type Reports = { current: AnalysisResult; base: AnalysisResult }
export function calculate(input: RequestPair, signal: AbortSignal) {
  return new Promise<Reports>((resolve, reject) => {
    const worker = new Worker(new URL('./run.ts', import.meta.url), { type: 'module' })
    function stop() {
      worker.terminate()
      reject(Error('worker'))
    }
    signal.addEventListener('abort', stop, { once: true })
    worker.onmessage = ({ data }) => {
      worker.terminate()
      if (!data?.current?.matches || !data?.base?.matches) reject(Error('invalid_result'))
      else resolve(data)
    }
    worker.onerror = stop
    worker.postMessage(input)
  })
}
