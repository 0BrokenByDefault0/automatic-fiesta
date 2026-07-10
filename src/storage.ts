import { get, set } from 'idb-keyval';
import { Project } from './types';
import { useProjectStore } from './state/projectStore';

const KEY = 'gb-current-project';

export async function loadSavedProject(): Promise<Project | undefined> {
  try {
    return await get<Project>(KEY);
  } catch {
    return undefined;
  }
}

/** Debounced offline-first autosave of the current project to IndexedDB. */
export function startAutosave() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return useProjectStore.subscribe((s) => {
    clearTimeout(timer);
    timer = setTimeout(() => set(KEY, s.project).catch(() => {}), 400);
  });
}
