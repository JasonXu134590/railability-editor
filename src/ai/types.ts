import type { EditorStore } from '@/core/editorStore'

export type AiProtocol = 'openai-compatible'

export type AiPermission = 'strict' | 'relaxed' | 'free'

export interface AiProviderConfig {
  permission?: AiPermission
  id: string
  name: string
  protocol: AiProtocol
  baseUrl: string
  apiKey: string
  model: string
  supportsVision: boolean
  maxTokens?: number
}

export interface AiProviderPreset {
  id: string
  label: string
  baseUrl: string
  defaultModel: string
  supportsVision: boolean
  requiresApiKey: boolean
  setupUrl?: string
}

export interface AiImageAttachment {
  id: string
  name: string
  dataUrl: string
  source: 'upload' | 'viewport'
}

export interface AiToolCall {
  id: string
  name: string
  argumentsText: string
}

export interface AiToolCallRecord {
  id: string
  name: string
  arguments: Record<string, unknown>
  status: 'running' | 'pending-confirm' | 'success' | 'error' | 'rejected'
  mutates: boolean
  summary: string
  result?: unknown
  /** Compact structured entity ledger (IDs, names) retained across turns and persistence. */
  entities?: Record<string, unknown>
  error?: string
}

export interface AiTokenUsage {
  promptTokens: number
  completionTokens: number
  totalTokens: number
}

export type Target = import('@railability/editor-sdk').ObjectRef
export interface TaskIssue {
  reason: string
  target?: Target
}
export interface TaskReport {
  quality?: {
    occupied?: number
    unbalanced?: boolean
    missingKeys?: number
    reviewTitle?: boolean
    aestheticScore?: number
    aestheticGrade?: 'A' | 'B' | 'C' | 'D'
    crossings?: number
    octiViolations?: number
    bends?: number
    overlaps?: number
    stationCollisions?: number
    paths: number
    labels: number
    reversals: number
    spacing: number
  }
  outcome: 'verified' | 'partial' | 'failed' | 'cancelled' | 'unverified'
  issues: TaskIssue[]
  changes: (Target & { kind: 'added' | 'modified' | 'deleted'; name?: string })[]
  addedMapObjects?: { lines: number; stations: number }
  totals: Record<'added' | 'modified' | 'deleted', number>
  checks: number
  categories?: { reason: string; passed: boolean }[]
  retries?: number
  rolledBack?: number
  repairs: number
  plan: string[]
}
export interface AiTurnMeta {
  owner?: string
  unsafe?: boolean
  report?: TaskReport
  undoSteps: number
  reverted?: boolean
  revisionBefore?: number
  revisionAfter?: number
  usage?: AiTokenUsage
}

export interface AiMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: number
  attachments?: AiImageAttachment[]
  toolCalls?: AiToolCallRecord[]
  turn?: AiTurnMeta
  error?: AiErrorInfo
  streaming?: boolean
  statusText?: string
}

export type AiErrorCode =
  | 'UNDO_FAILED'
  | 'CONFIG_MISSING'
  | 'CORS_OR_NETWORK'
  | 'TIMEOUT'
  | 'AUTH'
  | 'RATE_LIMIT'
  | 'HTTP_ERROR'
  | 'ABORTED'
  | 'INVALID_RESPONSE'

export interface AiErrorInfo {
  finishReason?: 'length'
  code: AiErrorCode
  message: string
  status?: number
}

export interface AiToolExecutionResult {
  ok: boolean
  data?: unknown
  error?: string
  summary: string
  /** Optional PNG data URL returned by visual inspection tools (e.g. capture_viewport). */
  imageDataUrl?: string
  /** Optional vision detail level for imageDataUrl (defaults to 'auto'). */
  imageDetail?: 'low' | 'auto' | 'high'
  /** Number of map undo steps created by this tool call (defaults to 0 if read-only, 1 if revision changed). */
  undoSteps?: number
}

export interface AiToolContext {
  store: EditorStore
  signal: AbortSignal
  supportsVision: boolean
}

export interface AiToolDefinition {
  name: string
  description: string
  mutates: boolean
  parameters: Record<string, unknown>
  requiresConfirmation?: (args: Record<string, unknown>, ctx: AiToolContext) => string | null
  execute: (args: Record<string, unknown>, ctx: AiToolContext) => Promise<AiToolExecutionResult>
}

export interface PendingToolConfirmation {
  toolCallId: string
  toolName: string
  reason: string
  resolve: (approved: boolean) => void
}

export interface PendingRevisionConflict {
  expectedRevision: number
  actualRevision: number
  resolve: (choice: 'continue' | 'abort') => void
}

/** Internal wire message format sent to OpenAI-compatible Chat Completions API. */
export type WireMessage =
  | { role: 'system'; content: string }
  | {
      role: 'user'
      content:
        | string
        | Array<
            | { type: 'text'; text: string }
            | { type: 'image_url'; image_url: { url: string; detail?: 'low' | 'auto' | 'high' } }
          >
    }
  | {
      role: 'assistant'
      content: string | null
      reasoning_content?: string
      tool_calls?: Array<{
        id: string
        type: 'function'
        function: { name: string; arguments: string }
      }>
    }
  | {
      role: 'tool'
      tool_call_id: string
      content: string
    }
