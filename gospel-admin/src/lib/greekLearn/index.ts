import type { LanguageProfile } from './types'

export const ENGINE_REV = 1

export const GRC_PROFILE: LanguageProfile = {
  id: 'grc',
  engineRev: ENGINE_REV,
}

export { analyze } from './engine'
export { greekClipKey } from './clipKey'

export type {
  GreekBreathingChunk,
  GreekChunk,
  GreekChunkKind,
  GreekLearnAnalysis,
  GreekLetterChunk,
  GreekMark,
  LanguageProfile,
  LearnLanguageId,
  TtsOverrides,
} from './types'
