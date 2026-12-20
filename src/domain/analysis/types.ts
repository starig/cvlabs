export type Priority = 'required' | 'standard' | 'preferred'
export type MatchStatus = 'matched' | 'related' | 'missing' | 'review'
export type RequirementKind = 'skill' | 'responsibility' | 'constraint'

export interface TextEvidence {
  source: 'resume' | 'vacancy'
  quote: string
  start: number
  end: number
  fieldPath?: string
}

export interface Requirement {
  requirementId: string
  kind: RequirementKind
  priority: Priority
  label: string
  alternatives: string[]
  evidence: TextEvidence[]
}

export interface RequirementMatch {
  points: number
  possible: number
  skillsOnly: boolean
  requirement: Requirement
  status: MatchStatus
  evidence: TextEvidence[]
  reason: string
}

export interface AnalysisResult {
  coveragePercent: number | null
  evaluatedCount: number
  reviewCount: number
  matches: RequirementMatch[]
  recommendations: Recommendation[]
  warnings: string[]
}

export interface AnalysisInput {
  resumeText: string
  vacancyText: string
  resumeFields?: Array<{ fieldPath: string; start: number; end: number }>
}
export interface Recommendation {
  id: string
  kind: 'alias' | 'skill' | 'summary' | 'experience' | 'reorder' | 'review'
  requirementId: string
  reason: string
  target: string
  before: string
  after: string
  confirmation: 'skill' | 'edit' | 'apply'
}
