import { type Dispatch, type DragEvent, type SetStateAction } from 'react'
import type { GospelProfile } from '@/lib/types'
import type { ScriptureDragItem } from './ScriptureListEditor'

type UpdateSubsection = (
  sectionIndex: number,
  subsectionIndex: number,
  field: string,
  value: unknown
) => void

export async function saveProfileContent(
  profile: GospelProfile | null,
  slug: string,
  setIsSaving: Dispatch<SetStateAction<boolean>>,
  setError: Dispatch<SetStateAction<string>>,
  setHasChanges: Dispatch<SetStateAction<boolean>>,
  showAlert: (message: string) => void
) {
  if (!profile) return

  setIsSaving(true)
  setError('')

  try {
    const response = await fetch(`/api/profiles/${slug}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        gospelData: profile.gospelData
      })
    })

    if (response.ok) {
      setHasChanges(false)
      showAlert('Content saved successfully!')
    } else {
      const errorData = await response.json().catch(() => ({}))
      setError(errorData.error || 'Failed to save content')
    }
  } catch {
    setError('Failed to save content')
  } finally {
    setIsSaving(false)
  }
}

export function beginScriptureDrag(
  e: DragEvent,
  setDraggedItem: Dispatch<SetStateAction<ScriptureDragItem | null>>,
  sectionIndex: number,
  subsectionIndex: number,
  scriptureIndex: number,
  nestedIndex?: number
) {
  setDraggedItem({ sectionIndex, subsectionIndex, scriptureIndex, nestedIndex })
  e.dataTransfer.effectAllowed = 'move'
}

export function dragScriptureOver(
  e: DragEvent,
  setDragOverItem: Dispatch<SetStateAction<ScriptureDragItem | null>>,
  sectionIndex: number,
  subsectionIndex: number,
  scriptureIndex: number,
  nestedIndex?: number
) {
  e.preventDefault()
  e.dataTransfer.dropEffect = 'move'
  setDragOverItem({ sectionIndex, subsectionIndex, scriptureIndex, nestedIndex })
}

export function leaveScriptureDrag(setDragOverItem: Dispatch<SetStateAction<ScriptureDragItem | null>>) {
  setDragOverItem(null)
}

export function dropScriptureReference(
  e: DragEvent,
  profile: GospelProfile | null,
  draggedItem: ScriptureDragItem | null,
  targetSectionIndex: number,
  targetSubsectionIndex: number,
  targetScriptureIndex: number,
  targetNestedIndex: number | undefined,
  updateSubsection: UpdateSubsection,
  setHasChanges: Dispatch<SetStateAction<boolean>>,
  setDraggedItem: Dispatch<SetStateAction<ScriptureDragItem | null>>,
  setDragOverItem: Dispatch<SetStateAction<ScriptureDragItem | null>>
) {
  e.preventDefault()
  
  if (!draggedItem || !profile) return

  const { sectionIndex: sourceSectionIndex, subsectionIndex: sourceSubsectionIndex, scriptureIndex: sourceScriptureIndex, nestedIndex: sourceNestedIndex } = draggedItem

  if (sourceSectionIndex === targetSectionIndex && 
      sourceSubsectionIndex === targetSubsectionIndex && 
      sourceScriptureIndex === targetScriptureIndex &&
      sourceNestedIndex === targetNestedIndex) {
    setDraggedItem(null)
    setDragOverItem(null)
    return
  }

  const newGospelData = [...profile.gospelData]

  if (sourceNestedIndex !== undefined && targetNestedIndex !== undefined) {
    const sourceSubsection = newGospelData[sourceSectionIndex].subsections[sourceSubsectionIndex]
    const targetSubsection = newGospelData[targetSectionIndex].subsections[targetSubsectionIndex]
    
    if (sourceSubsection.nestedSubsections && targetSubsection.nestedSubsections &&
        sourceSubsection.nestedSubsections[sourceNestedIndex].scriptureReferences &&
        targetSubsection.nestedSubsections[targetNestedIndex].scriptureReferences) {
      
      const sourceScriptures = [...sourceSubsection.nestedSubsections[sourceNestedIndex].scriptureReferences!]
      const targetScriptures = [...targetSubsection.nestedSubsections[targetNestedIndex].scriptureReferences!]
      
      const [movedScripture] = sourceScriptures.splice(sourceScriptureIndex, 1)
      
      const adjustedTargetIndex = (sourceSectionIndex === targetSectionIndex && 
                                 sourceSubsectionIndex === targetSubsectionIndex && 
                                 sourceNestedIndex === targetNestedIndex && 
                                 sourceScriptureIndex < targetScriptureIndex) ? 
                                 targetScriptureIndex - 1 : targetScriptureIndex
      
      if (sourceSectionIndex === targetSectionIndex && 
          sourceSubsectionIndex === targetSubsectionIndex && 
          sourceNestedIndex === targetNestedIndex) {
        sourceScriptures.splice(adjustedTargetIndex, 0, movedScripture)
        
        const newNestedSubsections = [...sourceSubsection.nestedSubsections]
        newNestedSubsections[sourceNestedIndex] = {
          ...newNestedSubsections[sourceNestedIndex],
          scriptureReferences: sourceScriptures
        }
        updateSubsection(sourceSectionIndex, sourceSubsectionIndex, 'nestedSubsections', newNestedSubsections)
      } else {
        targetScriptures.splice(adjustedTargetIndex, 0, movedScripture)
        
        const sourceNewNestedSubsections = [...sourceSubsection.nestedSubsections]
        sourceNewNestedSubsections[sourceNestedIndex] = {
          ...sourceNewNestedSubsections[sourceNestedIndex],
          scriptureReferences: sourceScriptures
        }
        updateSubsection(sourceSectionIndex, sourceSubsectionIndex, 'nestedSubsections', sourceNewNestedSubsections)
        
        const targetNewNestedSubsections = [...targetSubsection.nestedSubsections]
        targetNewNestedSubsections[targetNestedIndex] = {
          ...targetNewNestedSubsections[targetNestedIndex],
          scriptureReferences: targetScriptures
        }
        updateSubsection(targetSectionIndex, targetSubsectionIndex, 'nestedSubsections', targetNewNestedSubsections)
      }
    }
  }
  else if (sourceNestedIndex === undefined && targetNestedIndex === undefined) {
    const sourceSubsection = newGospelData[sourceSectionIndex].subsections[sourceSubsectionIndex]
    const targetSubsection = newGospelData[targetSectionIndex].subsections[targetSubsectionIndex]
    
    if (sourceSubsection.scriptureReferences && targetSubsection.scriptureReferences) {
      const sourceScriptures = [...sourceSubsection.scriptureReferences]
      const targetScriptures = [...targetSubsection.scriptureReferences]
      
      const [movedScripture] = sourceScriptures.splice(sourceScriptureIndex, 1)
      
      const adjustedTargetIndex = (sourceSectionIndex === targetSectionIndex && 
                                 sourceSubsectionIndex === targetSubsectionIndex && 
                                 sourceScriptureIndex < targetScriptureIndex) ? 
                                 targetScriptureIndex - 1 : targetScriptureIndex
      
      if (sourceSectionIndex === targetSectionIndex && sourceSubsectionIndex === targetSubsectionIndex) {
        sourceScriptures.splice(adjustedTargetIndex, 0, movedScripture)
        updateSubsection(sourceSectionIndex, sourceSubsectionIndex, 'scriptureReferences', sourceScriptures)
      } else {
        targetScriptures.splice(adjustedTargetIndex, 0, movedScripture)
        updateSubsection(sourceSectionIndex, sourceSubsectionIndex, 'scriptureReferences', sourceScriptures)
        updateSubsection(targetSectionIndex, targetSubsectionIndex, 'scriptureReferences', targetScriptures)
      }
    }
  }

  setHasChanges(true)
  setDraggedItem(null)
  setDragOverItem(null)
}

export function endScriptureDrag(
  setDraggedItem: Dispatch<SetStateAction<ScriptureDragItem | null>>,
  setDragOverItem: Dispatch<SetStateAction<ScriptureDragItem | null>>
) {
  setDraggedItem(null)
  setDragOverItem(null)
}

export function moveGospelSectionUp(
  profile: GospelProfile | null,
  sectionIndex: number,
  setProfile: Dispatch<SetStateAction<GospelProfile | null>>,
  setHasChanges: Dispatch<SetStateAction<boolean>>
) {
  if (!profile || sectionIndex <= 0) return

  const newGospelData = [...profile.gospelData]
  ;[newGospelData[sectionIndex - 1], newGospelData[sectionIndex]] = [
    newGospelData[sectionIndex],
    newGospelData[sectionIndex - 1],
  ]
  newGospelData.forEach((s, i) => {
    s.section = (i + 1).toString()
  })

  setProfile({
    ...profile,
    gospelData: newGospelData,
  })
  setHasChanges(true)
}

export function moveGospelSectionDown(
  profile: GospelProfile | null,
  sectionIndex: number,
  setProfile: Dispatch<SetStateAction<GospelProfile | null>>,
  setHasChanges: Dispatch<SetStateAction<boolean>>
) {
  if (!profile || sectionIndex >= profile.gospelData.length - 1) return

  const newGospelData = [...profile.gospelData]
  ;[newGospelData[sectionIndex], newGospelData[sectionIndex + 1]] = [
    newGospelData[sectionIndex + 1],
    newGospelData[sectionIndex],
  ]
  newGospelData.forEach((s, i) => {
    s.section = (i + 1).toString()
  })

  setProfile({
    ...profile,
    gospelData: newGospelData,
  })
  setHasChanges(true)
}
