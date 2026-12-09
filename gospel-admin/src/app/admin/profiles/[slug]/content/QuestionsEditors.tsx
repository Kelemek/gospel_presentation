'use client'

import { type Dispatch, type SetStateAction } from 'react'
import type { QuestionAnswer } from '@/lib/types'
import RichTextEditor from '@/components/RichTextEditor'
import { stripParagraphTags } from '@/components/InlineRichTextEditor'

type QuestionEditorHandlers = {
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
  setNewQuestion: Dispatch<SetStateAction<string>>
  setAddingQuestionToSection: Dispatch<SetStateAction<string | null>>
  setEditingQuestionValue: Dispatch<SetStateAction<string>>
}

export interface SectionQuestionsEditorProps extends QuestionEditorHandlers {
  sectionIndex: number
  subsectionIndex: number
  questions: QuestionAnswer[] | undefined
  newQuestion: string
  addingQuestionToSection: string | null
  editingQuestionId: string | null
  editingQuestionValue: string
}

export interface NestedQuestionsEditorProps extends QuestionEditorHandlers {
  sectionIndex: number
  subsectionIndex: number
  nestedIndex: number
  questions: QuestionAnswer[] | undefined
  newQuestion: string
  addingQuestionToSection: string | null
  editingQuestionId: string | null
  editingQuestionValue: string
}

export function SectionQuestionsEditor({
  sectionIndex,
  subsectionIndex,
  questions,
  newQuestion,
  addingQuestionToSection,
  editingQuestionId,
  editingQuestionValue,
  setNewQuestion,
  setAddingQuestionToSection,
  setEditingQuestionValue,
  addQuestion,
  removeQuestion,
  startEditingQuestion,
  cancelEditingQuestion,
  saveEditedQuestion,
  applyComaQuestions,
}: SectionQuestionsEditorProps) {
  return (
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

                    {questions && questions.length > 0 ? (
                      <div className="space-y-3 pr-2">
                        {questions.map((question, questionIndex) => {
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
  )
}

export function NestedQuestionsEditor({
  sectionIndex,
  subsectionIndex,
  nestedIndex,
  questions,
  newQuestion,
  addingQuestionToSection,
  editingQuestionId,
  editingQuestionValue,
  setNewQuestion,
  setAddingQuestionToSection,
  setEditingQuestionValue,
  addQuestion,
  removeQuestion,
  startEditingQuestion,
  cancelEditingQuestion,
  saveEditedQuestion,
  applyComaQuestions,
}: NestedQuestionsEditorProps) {
  return (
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

                        {questions && questions.length > 0 ? (
                          <div className="space-y-2 pr-2">
                            {questions.map((question, questionIndex) => {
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
  )
}
