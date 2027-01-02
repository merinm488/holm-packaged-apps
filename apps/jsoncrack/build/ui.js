import { create } from 'zustand';

// Both aliased toolbar components share the state published by the editor wrapper.
export const emptyUI = { account: null, busy: true, documentOpen: false, indicator: null, openPanel: null, newLocalDraft: null, saveFromFile: null, signIn: null, signOut: null };
export const useHolmUI = create(() => emptyUI);
