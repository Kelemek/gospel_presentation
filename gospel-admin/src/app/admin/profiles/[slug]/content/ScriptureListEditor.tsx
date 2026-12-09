'use client'

import { type Dispatch, type DragEvent, type SetStateAction } from 'react'
import type { ScriptureReference } from '@/lib/types'
import ScriptureHoverModal from '@/components/ScriptureHoverModal'

export type ScriptureDragItem = {
  sectionIndex: number
  subsectionIndex: number
  scriptureIndex: number
  nestedIndex?: number
}

type ScriptureListHandlers = {
  setEditingScriptureValue: Dispatch<SetStateAction<string>>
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
}

export interface SectionScriptureListProps extends ScriptureListHandlers {
  sectionIndex: number
  subsectionIndex: number
  scriptureReferences: ScriptureReference[] | undefined
  editingScriptureId: string | null
  editingScriptureValue: string
  draggedItem: ScriptureDragItem | null
  dragOverItem: ScriptureDragItem | null
  removeScriptureReference: (sectionIndex: number, subsectionIndex: number, scriptureIndex: number) => void
  toggleScriptureFavorite: (sectionIndex: number, subsectionIndex: number, scriptureIndex: number) => void
}

export interface NestedScriptureListProps extends ScriptureListHandlers {
  sectionIndex: number
  subsectionIndex: number
  nestedIndex: number
  scriptureReferences: ScriptureReference[] | undefined
  editingScriptureId: string | null
  editingScriptureValue: string
  draggedItem: ScriptureDragItem | null
  dragOverItem: ScriptureDragItem | null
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
}

export function SectionScriptureList({
  sectionIndex,
  subsectionIndex,
  scriptureReferences,
  editingScriptureId,
  editingScriptureValue,
  draggedItem,
  dragOverItem,
  setEditingScriptureValue,
  removeScriptureReference,
  toggleScriptureFavorite,
  startEditingScripture,
  cancelEditingScripture,
  saveEditedScripture,
  handleDragStart,
  handleDragOver,
  handleDragLeave,
  handleDrop,
  handleDragEnd,
}: SectionScriptureListProps) {
  return (
    <>
                    {scriptureReferences && scriptureReferences.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {scriptureReferences.map((scripture, scriptureIndex) => {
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
    </>
  )
}

export function NestedScriptureList({
  sectionIndex,
  subsectionIndex,
  nestedIndex,
  scriptureReferences,
  editingScriptureId,
  editingScriptureValue,
  draggedItem,
  dragOverItem,
  setEditingScriptureValue,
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
}: NestedScriptureListProps) {
  return (
    <>
                        {scriptureReferences && scriptureReferences.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {scriptureReferences.map((scripture, scriptureIndex) => {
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
    </>
  )
}
