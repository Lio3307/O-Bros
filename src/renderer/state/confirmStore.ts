import { create } from 'zustand'

export interface ConfirmOptions {
  title: string
  message: string
  confirmLabel: string
  cancelLabel?: string
  tone?: 'danger' | 'warning'
}

interface Question {
  id: number
  options: ConfirmOptions
  resolve: (isConfirmed: boolean) => void
}

interface ConfirmState {
  options: ConfirmOptions | null
  questionId: number
  waitingCount: number
  answer: (isConfirmed: boolean) => void
  ask: (options: ConfirmOptions) => Promise<boolean>
  withdraw: (options: ConfirmOptions) => void
}

let questions: Question[] = []
let lastQuestionId = 0

function shownState(): Pick<ConfirmState, 'options' | 'questionId' | 'waitingCount'> {
  return { options: questions[0]?.options ?? null, questionId: questions[0]?.id ?? 0, waitingCount: Math.max(questions.length - 1, 0) }
}

export const useConfirmStore = create<ConfirmState>()((set) => ({
  options: null,
  questionId: 0,
  waitingCount: 0,

  answer: (isConfirmed) => {
    const [current, ...rest] = questions
    questions = rest
    current?.resolve(isConfirmed)
    set(shownState())
  },

  ask: (options) =>
    new Promise<boolean>((resolve) => {
      lastQuestionId += 1
      questions = [...questions, { id: lastQuestionId, options, resolve }]
      set(shownState())
    }),

  withdraw: (options) => {
    const question = questions.find((candidate) => candidate.options === options)
    if (question === undefined) {
      return
    }
    questions = questions.filter((candidate) => candidate !== question)
    question.resolve(false)
    set(shownState())
  }
}))

export function askToConfirm(options: ConfirmOptions): Promise<boolean> {
  return useConfirmStore.getState().ask(options)
}
