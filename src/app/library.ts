import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { ResumeDocument } from '../domain/resume'

export interface Entry {
  id: string
  label: string
  doc: ResumeDocument
  demo: boolean
}
type Library = { items: Entry[]; status: 'idle' | 'writing' | 'saved' | 'memory' }
export const library = createSlice({
  name: 'library',
  initialState: { items: [], status: 'idle' } as Library,
  reducers: {
    loadLibrary(state, { payload }: PayloadAction<Entry[]>) {
      state.items = payload
    },
    saveDocument(state, { payload }: PayloadAction<Entry>) {
      const previous = state.items.findIndex((item) => item.id === payload.id)
      if (previous === -1) state.items.push(payload)
      else state.items[previous] = payload
      state.status = 'writing'
    },
    removeDocument(state, { payload }: PayloadAction<string>) {
      state.items = state.items.filter((item) => item.id !== payload)
      state.status = 'writing'
    },
    writeFinished(state, { payload }: PayloadAction<boolean>) {
      state.status = payload ? 'saved' : 'memory'
    },
  },
})
export const { loadLibrary, saveDocument, removeDocument, writeFinished } = library.actions
