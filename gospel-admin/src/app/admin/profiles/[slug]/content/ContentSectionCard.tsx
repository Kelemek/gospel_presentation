'use client'

import { Fragment, type Dispatch, type DragEvent, type SetStateAction } from 'react'
import { GospelSection, type ExternalResourceLink } from '@/lib/types'
import ScriptureHoverModal from '@/components/ScriptureHoverModal'
import InlineRichTextEditor, { stripParagraphTags } from '@/components/InlineRichTextEditor'
import RichTextEditor from '@/components/RichTextEditor'
import ExternalLinksEditorBlock from './ExternalLinksEditorBlock'

export type ScriptureDragItem = {
  sectionIndex: number
  subsectionIndex: number
  scriptureIndex: number
  nestedIndex?: number
}

export interface ContentSectionCardProps {
  section: GospelSection
  sectionIndex: number
  sectionCount: number
  isSaving: boolean
  hasChanges: boolean
  newScriptureRef: string
  addingScriptureToSection: string | null
  newNestedScriptureRef: string
  addingScriptureToNested: string | null
  editingScriptureId: string | null
  editingScriptureValue: string
  draggedItem: ScriptureDragItem | null
  dragOverItem: ScriptureDragItem | null
  newQuestion: string
  addingQuestionToSection: string | null
  editingQuestionId: string | null
  editingQuestionValue: string
  setHasChanges: Dispatch<SetStateAction<boolean>>
  setNewScriptureRef: Dispatch<SetStateAction<string>>
  setAddingScriptureToSection: Dispatch<SetStateAction<string | null>>
  setNewNestedScriptureRef: Dispatch<SetStateAction<string>>
  setAddingScriptureToNested: Dispatch<SetStateAction<string | null>>
  setEditingScriptureValue: Dispatch<SetStateAction<string>>
  setNewQuestion: Dispatch<SetStateAction<string>>
  setAddingQuestionToSection: Dispatch<SetStateAction<string | null>>
  setEditingQuestionValue: Dispatch<SetStateAction<string>>
  updateSection: (sectionIndex: number, field: keyof GospelSection, value: unknown) => void
  updateSubsection: (sectionIndex: number, subsectionIndex: number, field: string, value: unknown) => void
  updateNestedSubsection: (
    sectionIndex: number,
    subsectionIndex: number,
    nestedIndex: number,
    field: string,
    value: unknown
  ) => void
  splitSubsectionAtCursor: (
    sectionIndex: number,
    subsectionIndex: number,
    parts: { beforeHtml: string; afterHtml: string }
  ) => void
  moveSectionUp: (sectionIndex: number) => void
  moveSectionDown: (sectionIndex: number) => void
  deleteSection: (sectionIndex: number) => void
  deleteSubsection: (sectionIndex: number, subsectionIndex: number) => void
  deleteNestedSubsection: (sectionIndex: number, subsectionIndex: number, nestedIndex: number) => void
  createNewSectionAfter: (afterSectionIndex: number) => void
  createNewSubsection: (sectionIndex: number) => void
  createNewNestedSubsection: (sectionIndex: number, subsectionIndex: number) => void
  addScriptureReference: (sectionIndex: number, subsectionIndex: number) => void
  removeScriptureReference: (sectionIndex: number, subsectionIndex: number, scriptureIndex: number) => void
  toggleScriptureFavorite: (sectionIndex: number, subsectionIndex: number, scriptureIndex: number) => void
  addNestedScriptureReference: (sectionIndex: number, subsectionIndex: number, nestedIndex: number) => void
  removeNestedScriptureReference: (
    sectionIndex: number,
    subsectionIndex: number,
    nestedIndex: number,
    scriptureIndex: number
  ) => void
  toggleNestedScriptureFavorite: (
    sectionIndex: number,
    subsectionIndex: number,
    nestedIndex: number,
    scriptureIndex: number
  ) => void
  startEditingScripture: (
    sectionIndex: number,
    subsectionIndex: number,
    scriptureIndex: number,
    nestedIndex?: number
  ) => void
  cancelEditingScripture: () => void
  saveEditedScripture: (
    sectionIndex: number,
    subsectionIndex: number,
    scriptureIndex: number,
    nestedIndex?: number
  ) => void
  handleDragStart: (
    e: DragEvent,
    sectionIndex: number,
    subsectionIndex: number,
    scriptureIndex: number,
    nestedIndex?: number
  ) => void
  handleDragOver: (
    e: DragEvent,
    sectionIndex: number,
    subsectionIndex: number,
    scriptureIndex: number,
    nestedIndex?: number
  ) => void
  handleDragLeave: () => void
  handleDrop: (
    e: DragEvent,
    targetSectionIndex: number,
    targetSubsectionIndex: number,
    targetScriptureIndex: number,
    targetNestedIndex?: number
  ) => void
  handleDragEnd: () => void
  addQuestion: (sectionIndex: number, subsectionIndex: number, nestedIndex?: number) => void
  removeQuestion: (
    sectionIndex: number,
    subsectionIndex: number,
    questionIndex: number,
    nestedIndex?: number
  ) => void
  startEditingQuestion: (
    sectionIndex: number,
    subsectionIndex: number,
    questionIndex: number,
    nestedIndex?: number
  ) => void
  cancelEditingQuestion: () => void
  saveEditedQuestion: (
    sectionIndex: number,
    subsectionIndex: number,
    questionIndex: number,
    nestedIndex?: number
  ) => void
  applyComaQuestions: (sectionIndex: number, subsectionIndex: number, nestedIndex?: number) => void
  handleSaveContent: () => void
  showAlert: (message: string) => void
  showConfirm: (message: string) => Promise<boolean>
}

export function ContentSectionCard({
  section,
  sectionIndex,
  sectionCount,
  isSaving,
  hasChanges,
  newScriptureRef,
  addingScriptureToSection,
  newNestedScriptureRef,
  addingScriptureToNested,
  editingScriptureId,
  editingScriptureValue,
  draggedItem,
  dragOverItem,
  newQuestion,
  addingQuestionToSection,
  editingQuestionId,
  editingQuestionValue,
  setHasChanges,
  setNewScriptureRef,
  setAddingScriptureToSection,
  setNewNestedScriptureRef,
  setAddingScriptureToNested,
  setEditingScriptureValue,
  setNewQuestion,
  setAddingQuestionToSection,
  setEditingQuestionValue,
  updateSection,
  updateSubsection,
  updateNestedSubsection,
  splitSubsectionAtCursor,
  moveSectionUp,
  moveSectionDown,
  deleteSection,
  deleteSubsection,
  deleteNestedSubsection,
  createNewSectionAfter,
  createNewSubsection,
  createNewNestedSubsection,
  addScriptureReference,
  removeScriptureReference,
  toggleScriptureFavorite,
  addNestedScriptureReference,
  removeNestedScriptureReference,
  toggleNestedScriptureFavorite,
  startEditingScripture,
  cancelEditingScripture,
  saveEditedScripture,
  handleDragStart,
  handleDragOver,
  handleDragLeave,
  handleDrop,
  handleDragEnd,
  addQuestion,
  removeQuestion,
  startEditingQuestion,
  cancelEditingQuestion,
  saveEditedQuestion,
  applyComaQuestions,
  handleSaveContent,
  showAlert,
  showConfirm,
}: ContentSectionCardProps) {
  return (
            <Fragment key={section.section}>
          <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-6 mb-6 shadow-lg">
            <div className="mb-6">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="flex-1 min-w-0">
                  <InlineRichTextEditor
                    value={section.title}
                    onChange={(newTitle) => {
                      updateSection(sectionIndex, 'title', newTitle)
                      setHasChanges(true)
                    }}
                    className="text-2xl font-bold text-slate-800 w-full"
                    placeholder="Section title..."
                    as="h2"
                    variant="field"
                  />
                </div>
                <div className="flex flex-wrap gap-2 shrink-0 items-center">
                  <button
                    type="button"
                    onClick={() => moveSectionUp(sectionIndex)}
                    disabled={sectionIndex === 0}
                    className="text-slate-600 hover:text-slate-800 disabled:opacity-40 disabled:pointer-events-none text-xs font-medium border border-slate-200 hover:border-slate-300 px-2 py-1 rounded bg-slate-50 hover:bg-slate-100 transition-colors"
                    title="Move section up"
                    aria-label="Move section up"
                  >
                    Up
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSectionDown(sectionIndex)}
                    disabled={sectionIndex === sectionCount - 1}
                    className="text-slate-600 hover:text-slate-800 disabled:opacity-40 disabled:pointer-events-none text-xs font-medium border border-slate-200 hover:border-slate-300 px-2 py-1 rounded bg-slate-50 hover:bg-slate-100 transition-colors"
                    title="Move section down"
                    aria-label="Move section down"
                  >
                    Down
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const confirmed = await showConfirm(`Are you sure you want to delete section ${section.section}. "${section.title}"? This will delete all subsections, scriptures, and questions within it. This action cannot be undone.`)
                      if (confirmed) deleteSection(sectionIndex)
                    }}
                    className="text-red-600 hover:text-red-800 text-xs font-medium border border-red-200 hover:border-red-300 px-2 py-1 rounded bg-red-50 hover:bg-red-100 transition-colors"
                    title="Delete section"
                  >
                    Delete
                  </button>
                </div>
              </div>
              
              <div className="mt-4 border-t border-slate-200 pt-4">
                <h4 className="text-sm font-medium text-slate-700 mb-3">Optional Link (appears below title):</h4>
                <div className="space-y-3 bg-slate-50 p-3 rounded-lg">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Link URL:</label>
                    <input
                      type="url"
                      value={section.linkUrl || ''}
                      onChange={(e) => {
                        updateSection(sectionIndex, 'linkUrl', e.target.value)
                        setHasChanges(true)
                      }}
                      placeholder="https://example.com (optional)"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-blue-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Link Text/Description:</label>
                    <input
                      type="text"
                      value={section.linkDescription || ''}
                      onChange={(e) => {
                        updateSection(sectionIndex, 'linkDescription', e.target.value)
                        setHasChanges(true)
                      }}
                      placeholder="e.g., 'Watch the video' or 'Read more here' (optional)"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-blue-400"
                    />
                    <p className="text-xs text-slate-500 mt-1">This text will appear on the link button</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              {section.subsections.map((subsection, subsectionIndex) => (
                <div key={subsectionIndex} className="border-l-4 border-slate-300 pl-6 pr-6 mb-6 bg-slate-50 rounded-r-lg py-4">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex-1 min-w-0">
                      <InlineRichTextEditor
                        value={subsection.title}
                        onChange={(newTitle) => {
                          updateSubsection(sectionIndex, subsectionIndex, 'title', newTitle)
                          setHasChanges(true)
                        }}
                        className="text-xl font-bold text-slate-800 w-full"
                        placeholder="Subsection title..."
                        as="h3"
                        variant="field"
                      />
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        onClick={async () => {
                          const confirmed = await showConfirm(`Are you sure you want to delete the subsection "${subsection.title}"? This will delete all scriptures and questions within it. This action cannot be undone.`)
                          if (confirmed) deleteSubsection(sectionIndex, subsectionIndex)
                        }}
                        className="text-red-600 hover:text-red-800 text-xs font-medium border border-red-200 hover:border-red-300 px-2 py-1 rounded bg-red-50 hover:bg-red-100 transition-colors"
                        title="Delete subsection"
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  <div className="pr-2">
                    <RichTextEditor
                      value={subsection.content}
                      onChange={(newContent) => {
                        updateSubsection(sectionIndex, subsectionIndex, 'content', newContent)
                        setHasChanges(true)
                      }}
                      className="text-slate-700 mb-4 leading-relaxed w-full block"
                      placeholder="Click to edit content..."
                      multiline
                      as="p"
                      onSplitContent={(p) => splitSubsectionAtCursor(sectionIndex, subsectionIndex, p)}
                      onSplitFailed={(msg) => void showAlert(msg)}
                    />
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center justify-between mb-3 pr-2">
                      <h4 className="text-sm font-medium text-slate-700">Scripture References:</h4>
                      <button
                        onClick={() => {
                          const sectionKey = `${sectionIndex}-${subsectionIndex}`
                          setAddingScriptureToSection(addingScriptureToSection === sectionKey ? null : sectionKey)
                          setNewScriptureRef('')
                        }}
                          className="text-green-600 hover:text-green-800 text-xs font-medium border border-green-200 hover:border-green-300 px-2 py-1 rounded bg-green-50 hover:bg-green-100 transition-colors"
                        >
                          {addingScriptureToSection === `${sectionIndex}-${subsectionIndex}` ? 'Cancel' : (
                            <>
                              <span className="hidden sm:inline">+ Add Scripture</span>
                              <span className="sm:hidden">+ Add</span>
                            </>
                          )}
                      </button>
                    </div>

                    {addingScriptureToSection === `${sectionIndex}-${subsectionIndex}` && (
                      <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-3">
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={newScriptureRef}
                            onChange={(e) => setNewScriptureRef(e.target.value)}
                            placeholder="e.g., John 3:16 or Rom 3:23; 6:23; 10:9-10"
                            className="flex-1 px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
                            onKeyPress={(e) => {
                              if (e.key === 'Enter') {
                                addScriptureReference(sectionIndex, subsectionIndex)
                              }
                            }}
                          />
                          <button
                            onClick={() => addScriptureReference(sectionIndex, subsectionIndex)}
                            disabled={!newScriptureRef.trim()}
                            className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
                          >
                            Add
                          </button>
                        </div>
                      </div>
                    )}

                    {subsection.scriptureReferences && subsection.scriptureReferences.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {subsection.scriptureReferences.map((scripture, scriptureIndex) => {
                          const editId = `${sectionIndex}-${subsectionIndex}-${scriptureIndex}`
                          const isEditing = editingScriptureId === editId
                          const isDragging = draggedItem?.sectionIndex === sectionIndex && 
                                           draggedItem?.subsectionIndex === subsectionIndex && 
                                           draggedItem?.scriptureIndex === scriptureIndex &&
                                           draggedItem?.nestedIndex === undefined
                          const isDragOver = dragOverItem?.sectionIndex === sectionIndex && 
                                           dragOverItem?.subsectionIndex === subsectionIndex && 
                                           dragOverItem?.scriptureIndex === scriptureIndex &&
                                           dragOverItem?.nestedIndex === undefined
                          
                          return (
                            <div 
                              key={scriptureIndex} 
                              className={`relative group ${isDragging ? 'opacity-50' : ''} ${isDragOver ? 'ring-2 ring-blue-400' : ''}`}
                              draggable={!isEditing}
                              onDragStart={(e) => handleDragStart(e, sectionIndex, subsectionIndex, scriptureIndex)}
                              onDragOver={(e) => handleDragOver(e, sectionIndex, subsectionIndex, scriptureIndex)}
                              onDragLeave={handleDragLeave}
                              onDrop={(e) => handleDrop(e, sectionIndex, subsectionIndex, scriptureIndex)}
                              onDragEnd={handleDragEnd}
                            >
                              {isEditing ? (
                                <div className="flex items-center gap-1 bg-yellow-50 border border-yellow-300 rounded-md p-1">
                                  <input
                                    type="text"
                                    value={editingScriptureValue}
                                    onChange={(e) => setEditingScriptureValue(e.target.value)}
                                    onKeyPress={(e) => {
                                      if (e.key === 'Enter') {
                                        saveEditedScripture(sectionIndex, subsectionIndex, scriptureIndex)
                                      } else if (e.key === 'Escape') {
                                        cancelEditingScripture()
                                      }
                                    }}
                                    className="text-xs px-2 py-1 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                                    placeholder="e.g., John 3:16"
                                    autoFocus
                                  />
                                  <button
                                    onClick={() => saveEditedScripture(sectionIndex, subsectionIndex, scriptureIndex)}
                                    disabled={!editingScriptureValue.trim()}
                                    className="bg-green-600 text-white px-2 py-1 rounded text-xs hover:bg-green-700 transition-colors disabled:opacity-50"
                                    title="Save changes"
                                  >
                                    ✓
                                  </button>
                                  <button
                                    onClick={cancelEditingScripture}
                                    className="bg-gray-600 text-white px-2 py-1 rounded text-xs hover:bg-gray-700 transition-colors"
                                    title="Cancel editing"
                                  >
                                    ✗
                                  </button>
                                </div>
                              ) : (
                                <>
                                  <div className="flex items-center">
                                    <div 
                                      className="drag-handle cursor-move p-1 opacity-0 group-hover:opacity-100 transition-opacity mr-1"
                                      title="Drag to reorder"
                                    >
                                      <svg width="8" height="12" viewBox="0 0 8 12" fill="none" className="text-gray-400">
                                        <circle cx="2" cy="2" r="1" fill="currentColor"/>
                                        <circle cx="6" cy="2" r="1" fill="currentColor"/>
                                        <circle cx="2" cy="6" r="1" fill="currentColor"/>
                                        <circle cx="6" cy="6" r="1" fill="currentColor"/>
                                        <circle cx="2" cy="10" r="1" fill="currentColor"/>
                                        <circle cx="6" cy="10" r="1" fill="currentColor"/>
                                      </svg>
                                    </div>
                                    <ScriptureHoverModal reference={scripture.reference} hoverDelayMs={500}>
                                      <button
                                        onClick={() => toggleScriptureFavorite(sectionIndex, subsectionIndex, scriptureIndex)}
                                        className={`inline-block px-3 py-1 text-sm rounded-md transition-colors cursor-pointer ${
                                          scripture.favorite
                                            ? 'bg-blue-200 hover:bg-blue-300 text-blue-900 border-2 border-blue-400 hover:border-blue-500 font-medium'
                                            : 'bg-blue-100 hover:bg-blue-200 text-blue-800 border border-blue-200 hover:border-blue-300'
                                        }`}
                                      >
                                        {scripture.favorite ? '⭐' : '☆'} {scripture.reference}
                                      </button>
                                    </ScriptureHoverModal>
                                  </div>
                                  <button
                                    onClick={() => removeScriptureReference(sectionIndex, subsectionIndex, scriptureIndex)}
                                    className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-4 h-4 text-xs opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                                    title="Remove scripture"
                                  >
                                    ×
                                  </button>
                                  <button
                                    onClick={() => startEditingScripture(sectionIndex, subsectionIndex, scriptureIndex)}
                                    className="absolute -bottom-1 -right-1 bg-orange-500 text-white rounded-full w-4 h-4 text-xs opacity-0 group-hover:opacity-100 transition-opacity hover:bg-orange-600"
                                    title="Edit scripture reference"
                                  >
                                    ✏️
                                  </button>
                                </>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <p className="text-slate-500 text-sm italic">No scripture references yet. Click &ldquo;Add Scripture&rdquo; to add some.</p>
                    )}
                    
                    <p className="text-xs text-slate-500 mt-2">
                      Click scripture to toggle favorite (⭐), hover for 1 sec to preview verse text, hover and click × to remove, ✏️ to edit, drag ⋮⋮ to reorder
                    </p>
                  </div>

                  <ExternalLinksEditorBlock
                    locationId={`${sectionIndex}-${subsectionIndex}`}
                    links={subsection.externalResourceLinks ?? []}
                    onLinksChange={(links: ExternalResourceLink[]) => {
                      updateSubsection(
                        sectionIndex,
                        subsectionIndex,
                        'externalResourceLinks',
                        links.length > 0 ? links : undefined
                      )
                    }}
                  />

                  <div className="mt-6">
                    <div className="flex items-center justify-between mb-3 pr-2 flex-wrap gap-2">
                      <h4 className="text-sm font-medium text-slate-700">Questions & Answers:</h4>
                      <div className="flex gap-2">
                        <button
                          onClick={() => applyComaQuestions(sectionIndex, subsectionIndex)}
                          className="text-blue-600 hover:text-blue-800 text-xs font-medium border border-blue-200 hover:border-blue-300 px-2 py-1 rounded bg-blue-50 hover:bg-blue-100 transition-colors"
                          title="Apply COMA questions template"
                        >
                          <span className="hidden sm:inline">Apply COMA</span>
                          <span className="sm:hidden">COMA</span>
                        </button>
                        <button
                          onClick={() => {
                            const sectionKey = `${sectionIndex}-${subsectionIndex}`
                            setAddingQuestionToSection(addingQuestionToSection === sectionKey ? null : sectionKey)
                            setNewQuestion('')
                          }}
                          className="text-green-600 hover:text-green-800 text-xs font-medium border border-green-200 hover:border-green-300 px-2 py-1 rounded bg-green-50 hover:bg-green-100 transition-colors"
                        >
                          {addingQuestionToSection === `${sectionIndex}-${subsectionIndex}` ? 'Cancel' : (
                            <>
                              <span className="hidden sm:inline">+ Add Question</span>
                              <span className="sm:hidden">+ Q</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {addingQuestionToSection === `${sectionIndex}-${subsectionIndex}` && (
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 mb-3">
                        <div className="flex flex-col gap-2">
                          <RichTextEditor
                            value={newQuestion}
                            onChange={(newValue) => setNewQuestion(newValue)}
                            placeholder="Enter your question (max 500 characters)"
                            multiline
                            as="div"
                            className="w-full text-sm"
                          />
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-slate-500">{newQuestion.length}/500 characters</span>
                            <button
                              onClick={() => addQuestion(sectionIndex, subsectionIndex)}
                              disabled={!newQuestion.trim()}
                              className="bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-700 border border-slate-200 hover:border-slate-300 px-4 py-2 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              Add Question
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {subsection.questions && subsection.questions.length > 0 ? (
                      <div className="space-y-3 pr-2">
                        {subsection.questions.map((question, questionIndex) => {
                          const editId = `${sectionIndex}-${subsectionIndex}-${questionIndex}`
                          const isEditing = editingQuestionId === editId
                          
                          return (
                            <div 
                              key={question.id} 
                              className="bg-white border border-slate-200 rounded-lg p-3 hover:border-slate-300 transition-colors"
                            >
                              <div className="flex items-start justify-between gap-2 mb-2">
                                <div className="flex-1">
                                  {isEditing ? (
                                    <div className="space-y-2">
                                      <RichTextEditor
                                        value={editingQuestionValue}
                                        onChange={(newValue) => setEditingQuestionValue(newValue)}
                                        multiline
                                        as="div"
                                        className="w-full text-sm"
                                      />
                                      <div className="flex gap-2">
                                        <button
                                          onClick={() => saveEditedQuestion(sectionIndex, subsectionIndex, questionIndex)}
                                          disabled={!editingQuestionValue.trim()}
                                          className="bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-700 border border-slate-200 hover:border-slate-300 px-3 py-1 rounded text-xs transition-colors disabled:opacity-50"
                                        >
                                          Save
                                        </button>
                                        <button
                                          onClick={cancelEditingQuestion}
                                          className="bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-700 border border-slate-200 hover:border-slate-300 px-3 py-1 rounded text-xs transition-colors"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="text-slate-700 font-medium" dangerouslySetInnerHTML={{ __html: stripParagraphTags(question.question) || 'Q: ' }} />
                                  )}
                                </div>
                                {!isEditing && (
                                  <div className="flex gap-1">
                                    <button
                                      onClick={() => startEditingQuestion(sectionIndex, subsectionIndex, questionIndex)}
                                      className="text-slate-600 hover:text-slate-800 text-xs px-2 py-1 rounded hover:bg-slate-100 transition-colors"
                                      title="Edit question"
                                    >
                                      ✏️
                                    </button>
                                    <button
                                      onClick={() => removeQuestion(sectionIndex, subsectionIndex, questionIndex)}
                                      className="text-slate-600 hover:text-slate-800 text-sm px-2 py-1 rounded hover:bg-slate-100 transition-colors"
                                      title="Remove question"
                                    >
                                      ×
                                    </button>
                                  </div>
                                )}
                              </div>
                              {!isEditing && (
                                <p className="text-xs text-slate-500 mt-1">
                                  Answer field will be shown to users viewing this profile (max {question.maxLength || 2000} characters)
                                </p>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <p className="text-slate-500 text-sm italic">No questions yet. Click &ldquo;Add Question&rdquo; to create reflection questions.</p>
                    )}
                  </div>

                  {subsection.nestedSubsections && subsection.nestedSubsections.map((nested, nestedIndex) => (
                    <div key={nestedIndex} className="ml-4 mt-4 border-l-2 border-slate-300 pl-4 bg-linear-to-r from-slate-25 to-blue-25 rounded-r-lg py-3">
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex-1 min-w-0">
                          <InlineRichTextEditor
                            value={nested.title}
                            onChange={(newTitle) => {
                              updateNestedSubsection(sectionIndex, subsectionIndex, nestedIndex, 'title', newTitle)
                              setHasChanges(true)
                            }}
                            className="font-medium text-slate-800 w-full"
                            placeholder="Nested subsection title..."
                            as="h4"
                            variant="field"
                          />
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <button
                            onClick={async () => {
                              const confirmed = await showConfirm('Are you sure you want to delete this sub-subsection? This action cannot be undone.')
                              if (confirmed) deleteNestedSubsection(sectionIndex, subsectionIndex, nestedIndex)
                            }}
                            className="text-red-600 hover:text-red-800 text-xs font-medium border border-red-200 hover:border-red-300 px-1.5 py-0.5 rounded bg-red-50 hover:bg-red-100 transition-colors"
                            title="Delete sub-subsection"
                          >
                            Delete
                          </button>
                        </div>
                      </div>

                      <div className="pr-2">
                        <RichTextEditor
                          value={nested.content}
                          onChange={(newContent) => {
                            updateNestedSubsection(sectionIndex, subsectionIndex, nestedIndex, 'content', newContent)
                            setHasChanges(true)
                          }}
                          className="text-slate-700 text-sm mb-2 w-full block"
                          placeholder="Click to edit content..."
                          multiline
                          as="p"
                        />
                      </div>
                      
                      <div className="mt-3">
                        <div className="flex items-center justify-between mb-2 pr-2">
                          <h5 className="text-xs font-medium text-slate-600">Scripture References:</h5>
                          <button
                            onClick={() => {
                              const nestedKey = `${sectionIndex}-${subsectionIndex}-${nestedIndex}`
                              setAddingScriptureToNested(addingScriptureToNested === nestedKey ? null : nestedKey)
                              setNewNestedScriptureRef('')
                            }}
                            className="text-green-600 hover:text-green-800 text-xs font-medium border border-green-200 hover:border-green-300 px-1.5 py-0.5 rounded bg-green-50 hover:bg-green-100 transition-colors"
                          >
                            {addingScriptureToNested === `${sectionIndex}-${subsectionIndex}-${nestedIndex}` ? 'Cancel' : (
                              <>
                                <span className="hidden sm:inline">+ Add Scripture</span>
                                <span className="sm:hidden">+ Add</span>
                              </>
                            )}
                          </button>
                        </div>

                        {addingScriptureToNested === `${sectionIndex}-${subsectionIndex}-${nestedIndex}` && (
                          <div className="bg-green-50 border border-green-200 rounded p-2 mb-2">
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={newNestedScriptureRef}
                                onChange={(e) => setNewNestedScriptureRef(e.target.value)}
                                placeholder="e.g., Rom 6:23; 10:9, 13; Eph 2:8-9"
                                className="flex-1 px-2 py-1 border border-slate-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-green-500"
                                onKeyPress={(e) => {
                                  if (e.key === 'Enter') {
                                    addNestedScriptureReference(sectionIndex, subsectionIndex, nestedIndex)
                                  }
                                }}
                              />
                              <button
                                onClick={() => addNestedScriptureReference(sectionIndex, subsectionIndex, nestedIndex)}
                                disabled={!newNestedScriptureRef.trim()}
                                className="bg-green-600 text-white px-2 py-1 rounded text-xs hover:bg-green-700 transition-colors disabled:opacity-50"
                              >
                                Add
                              </button>
                            </div>
                          </div>
                        )}

                        {nested.scriptureReferences && nested.scriptureReferences.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {nested.scriptureReferences.map((scripture, scriptureIndex) => {
                              const editId = `${sectionIndex}-${subsectionIndex}-${nestedIndex}-${scriptureIndex}`
                              const isEditing = editingScriptureId === editId
                              const isDragging = draggedItem?.sectionIndex === sectionIndex && 
                                               draggedItem?.subsectionIndex === subsectionIndex && 
                                               draggedItem?.scriptureIndex === scriptureIndex &&
                                               draggedItem?.nestedIndex === nestedIndex
                              const isDragOver = dragOverItem?.sectionIndex === sectionIndex && 
                                               dragOverItem?.subsectionIndex === subsectionIndex && 
                                               dragOverItem?.scriptureIndex === scriptureIndex &&
                                               dragOverItem?.nestedIndex === nestedIndex
                              
                              return (
                                <div 
                                  key={scriptureIndex} 
                                  className={`relative group ${isDragging ? 'opacity-50' : ''} ${isDragOver ? 'ring-2 ring-blue-400' : ''}`}
                                  draggable={!isEditing}
                                  onDragStart={(e) => handleDragStart(e, sectionIndex, subsectionIndex, scriptureIndex, nestedIndex)}
                                  onDragOver={(e) => handleDragOver(e, sectionIndex, subsectionIndex, scriptureIndex, nestedIndex)}
                                  onDragLeave={handleDragLeave}
                                  onDrop={(e) => handleDrop(e, sectionIndex, subsectionIndex, scriptureIndex, nestedIndex)}
                                  onDragEnd={handleDragEnd}
                                >
                                  {isEditing ? (
                                    <div className="flex items-center gap-1 bg-yellow-50 border border-yellow-300 rounded p-1">
                                      <input
                                        type="text"
                                        value={editingScriptureValue}
                                        onChange={(e) => setEditingScriptureValue(e.target.value)}
                                        onKeyPress={(e) => {
                                          if (e.key === 'Enter') {
                                            saveEditedScripture(sectionIndex, subsectionIndex, scriptureIndex, nestedIndex)
                                          } else if (e.key === 'Escape') {
                                            cancelEditingScripture()
                                          }
                                        }}
                                        className="text-xs px-1 py-0.5 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                                        placeholder="e.g., John 3:16"
                                        autoFocus
                                      />
                                      <button
                                        onClick={() => saveEditedScripture(sectionIndex, subsectionIndex, scriptureIndex, nestedIndex)}
                                        disabled={!editingScriptureValue.trim()}
                                        className="bg-green-600 text-white px-1 py-0.5 rounded text-xs hover:bg-green-700 transition-colors disabled:opacity-50"
                                        title="Save changes"
                                      >
                                        ✓
                                      </button>
                                      <button
                                        onClick={cancelEditingScripture}
                                        className="bg-gray-600 text-white px-1 py-0.5 rounded text-xs hover:bg-gray-700 transition-colors"
                                        title="Cancel editing"
                                      >
                                        ✗
                                      </button>
                                    </div>
                                  ) : (
                                    <>
                                      <div className="flex items-center">
                                        <div 
                                          className="drag-handle cursor-move p-0.5 opacity-0 group-hover:opacity-100 transition-opacity mr-1"
                                          title="Drag to reorder"
                                        >
                                          <svg width="6" height="10" viewBox="0 0 6 10" fill="none" className="text-gray-400">
                                            <circle cx="1.5" cy="1.5" r="0.8" fill="currentColor"/>
                                            <circle cx="4.5" cy="1.5" r="0.8" fill="currentColor"/>
                                            <circle cx="1.5" cy="5" r="0.8" fill="currentColor"/>
                                            <circle cx="4.5" cy="5" r="0.8" fill="currentColor"/>
                                            <circle cx="1.5" cy="8.5" r="0.8" fill="currentColor"/>
                                            <circle cx="4.5" cy="8.5" r="0.8" fill="currentColor"/>
                                          </svg>
                                        </div>
                                        <ScriptureHoverModal reference={scripture.reference} hoverDelayMs={500}>
                                          <button
                                            onClick={() => toggleNestedScriptureFavorite(sectionIndex, subsectionIndex, nestedIndex, scriptureIndex)}
                                            className={`inline-block px-2 py-1 text-xs rounded transition-colors cursor-pointer ${
                                              scripture.favorite
                                                ? 'bg-blue-200 hover:bg-blue-300 text-blue-900 border border-blue-400 font-medium'
                                                : 'bg-blue-100 hover:bg-blue-200 text-blue-800 border border-blue-200'
                                            }`}
                                            title={scripture.favorite ? 'Click to unfavorite' : 'Click to favorite'}
                                          >
                                            {scripture.favorite ? '⭐' : '☆'} {scripture.reference}
                                          </button>
                                        </ScriptureHoverModal>
                                      </div>
                                      <button
                                        onClick={() => removeNestedScriptureReference(sectionIndex, subsectionIndex, nestedIndex, scriptureIndex)}
                                        className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-4 h-4 text-xs opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                                        title="Remove scripture"
                                      >
                                        ×
                                      </button>
                                      <button
                                        onClick={() => startEditingScripture(sectionIndex, subsectionIndex, scriptureIndex, nestedIndex)}
                                        className="absolute -bottom-1 -right-1 bg-orange-500 text-white rounded-full w-4 h-4 text-xs opacity-0 group-hover:opacity-100 transition-opacity hover:bg-orange-600"
                                        title="Edit scripture reference"
                                      >
                                        ✏️
                                      </button>
                                    </>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        ) : (
                          <p className="text-slate-400 text-xs italic">No scripture references yet.</p>
                        )}
                      </div>

                      <ExternalLinksEditorBlock
                        locationId={`${sectionIndex}-${subsectionIndex}-${nestedIndex}`}
                        links={nested.externalResourceLinks ?? []}
                        compact
                        onLinksChange={(links: ExternalResourceLink[]) => {
                          updateNestedSubsection(
                            sectionIndex,
                            subsectionIndex,
                            nestedIndex,
                            'externalResourceLinks',
                            links.length > 0 ? links : undefined
                          )
                        }}
                      />

                      <div className="mt-4">
                        <div className="flex items-center justify-between mb-2 pr-2 flex-wrap gap-2">
                          <h5 className="text-xs font-medium text-slate-600">Questions & Answers:</h5>
                          <div className="flex gap-1">
                            <button
                              onClick={() => applyComaQuestions(sectionIndex, subsectionIndex, nestedIndex)}
                              className="text-blue-600 hover:text-blue-800 text-xs font-medium border border-blue-200 hover:border-blue-300 px-1.5 py-0.5 rounded bg-blue-50 hover:bg-blue-100 transition-colors"
                              title="Apply COMA questions template"
                            >
                              <span className="hidden sm:inline">Apply COMA</span>
                              <span className="sm:hidden">COMA</span>
                            </button>
                            <button
                              onClick={() => {
                                const nestedQuestionKey = `${sectionIndex}-${subsectionIndex}-${nestedIndex}`
                                setAddingQuestionToSection(addingQuestionToSection === nestedQuestionKey ? null : nestedQuestionKey)
                                setNewQuestion('')
                              }}
                              className="text-green-600 hover:text-green-800 text-xs font-medium border border-green-200 hover:border-green-300 px-1.5 py-0.5 rounded bg-green-50 hover:bg-green-100 transition-colors"
                            >
                              {addingQuestionToSection === `${sectionIndex}-${subsectionIndex}-${nestedIndex}` ? 'Cancel' : (
                                <>
                                  <span className="hidden sm:inline">+ Add Question</span>
                                  <span className="sm:hidden">+ Q</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        {addingQuestionToSection === `${sectionIndex}-${subsectionIndex}-${nestedIndex}` && (
                          <div className="bg-slate-50 border border-slate-200 rounded p-2 mb-2">
                            <div className="flex flex-col gap-2">
                              <RichTextEditor
                                value={newQuestion}
                                onChange={(newValue) => setNewQuestion(newValue)}
                                placeholder="Enter your question (max 500 characters)"
                                multiline
                                as="div"
                                className="w-full text-xs"
                              />
                              <div className="flex items-center justify-between">
                                <span className="text-xs text-slate-500">{newQuestion.length}/500</span>
                                <button
                                  onClick={() => addQuestion(sectionIndex, subsectionIndex, nestedIndex)}
                                  disabled={!newQuestion.trim()}
                                  className="bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-700 border border-slate-200 hover:border-slate-300 px-2 py-1 rounded text-xs transition-colors disabled:opacity-50"
                                >
                                  Add
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {nested.questions && nested.questions.length > 0 ? (
                          <div className="space-y-2 pr-2">
                            {nested.questions.map((question, questionIndex) => {
                              const editId = `${sectionIndex}-${subsectionIndex}-${nestedIndex}-${questionIndex}`
                              const isEditing = editingQuestionId === editId
                              
                              return (
                                <div 
                                  key={question.id} 
                                  className="bg-white border border-slate-200 rounded p-2 hover:border-slate-300 transition-colors"
                                >
                                  <div className="flex items-start justify-between gap-2 mb-1">
                                    <div className="flex-1">
                                      {isEditing ? (
                                        <div className="space-y-2">
                                          <RichTextEditor
                                            value={editingQuestionValue}
                                            onChange={(newValue) => setEditingQuestionValue(newValue)}
                                            multiline
                                            as="div"
                                            className="w-full text-xs"
                                          />
                                          <div className="flex gap-1">
                                            <button
                                              onClick={() => saveEditedQuestion(sectionIndex, subsectionIndex, questionIndex, nestedIndex)}
                                              disabled={!editingQuestionValue.trim()}
                                              className="bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-700 border border-slate-200 hover:border-slate-300 px-2 py-0.5 rounded text-xs transition-colors disabled:opacity-50"
                                            >
                                              Save
                                            </button>
                                            <button
                                              onClick={cancelEditingQuestion}
                                              className="bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-700 border border-slate-200 hover:border-slate-300 px-2 py-0.5 rounded text-xs transition-colors"
                                            >
                                              Cancel
                                            </button>
                                          </div>
                                        </div>
                                      ) : (
                                        <div className="text-slate-700 font-medium text-xs" dangerouslySetInnerHTML={{ __html: stripParagraphTags(question.question) || 'Q: ' }} />
                                      )}
                                    </div>
                                    {!isEditing && (
                                      <div className="flex gap-1">
                                        <button
                                          onClick={() => startEditingQuestion(sectionIndex, subsectionIndex, questionIndex, nestedIndex)}
                                          className="text-slate-600 hover:text-slate-800 text-xs px-1 py-0.5 rounded hover:bg-slate-100 transition-colors"
                                          title="Edit question"
                                        >
                                          ✏️
                                        </button>
                                        <button
                                          onClick={() => removeQuestion(sectionIndex, subsectionIndex, questionIndex, nestedIndex)}
                                          className="text-slate-600 hover:text-slate-800 text-sm px-1 py-0.5 rounded hover:bg-slate-100 transition-colors"
                                          title="Remove question"
                                        >
                                          ×
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                  {!isEditing && (
                                    <p className="text-xs text-slate-400 mt-0.5">
                                      Answer field (max {question.maxLength || 2000} chars)
                                    </p>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        ) : (
                          <p className="text-slate-400 text-xs italic">No questions yet.</p>
                        )}
                      </div>
                    </div>
                  ))}

                  <div className="ml-6 mt-4 mb-2 mr-4">
                    <button
                      onClick={() => createNewNestedSubsection(sectionIndex, subsectionIndex)}
                      className="text-green-600 hover:text-green-800 text-xs font-medium border border-green-200 hover:border-green-300 px-2 py-1 rounded bg-green-50 hover:bg-green-100 transition-colors"
                    >
                      + Add Sub-subsection
                    </button>
                  </div>
                </div>
              ))}
              
              <div className="mt-6 mb-4 text-center px-4">
                <button
                  onClick={() => createNewSubsection(sectionIndex)}
                  className="text-green-600 hover:text-green-800 text-sm font-medium border border-green-200 hover:border-green-300 px-3 py-1.5 rounded bg-green-50 hover:bg-green-100 transition-colors"
                >
                  + Add Subsection
                </button>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-200 text-center">
                <button
                  onClick={handleSaveContent}
                  disabled={isSaving || !hasChanges}
                  className="bg-green-600 text-white px-4 sm:px-6 py-2 rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSaving ? (
                    <>
                      <span className="hidden sm:inline">Saving...</span>
                      <span className="sm:hidden">Saving</span>
                    </>
                  ) : hasChanges ? (
                    <>
                      <span className="hidden sm:inline">Save Changes</span>
                      <span className="sm:hidden">Save</span>
                    </>
                  ) : (
                    <>
                      <span className="hidden sm:inline">No Changes</span>
                      <span className="sm:hidden">✓</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
              <div className="text-center mt-2 mb-2 px-4">
                <button
                  type="button"
                  onClick={() => createNewSectionAfter(sectionIndex)}
                  className="text-green-600 hover:text-green-800 text-sm font-medium border border-green-200 hover:border-green-300 px-3 py-1.5 rounded bg-green-50 hover:bg-green-100 transition-colors"
                  aria-label="Add section below"
                >
                  + Add Section
                </button>
              </div>
            </Fragment>
  )
}
