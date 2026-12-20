import type { RequestPair } from './worker'
import { analyzeResume } from '../domain/analysis'
self.onmessage = ({ data }: MessageEvent<RequestPair>) =>
  self.postMessage({ current: analyzeResume(data.current), base: analyzeResume(data.base) })
