import { create } from 'zustand';
import { get, set } from 'idb-keyval';
import * as Tone from 'tone';
import { uid } from '../types';

export interface SampleMeta {
  id: string;
  name: string;
}
interface StoredSample extends SampleMeta {
  data: ArrayBuffer;
}

const KEY = 'gb-sample-library';
const buffers = new Map<string, AudioBuffer>();
export const getSampleBuffer = (id: string) => buffers.get(id);

async function decode(data: ArrayBuffer): Promise<AudioBuffer> {
  return Tone.getContext().rawContext.decodeAudioData(data.slice(0));
}

interface SampleState {
  samples: SampleMeta[];
  load: () => Promise<void>;
  importFiles: (files: FileList | File[]) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

export const useSampleStore = create<SampleState>((setState, getState) => ({
  samples: [],
  load: async () => {
    const stored = (await get<StoredSample[]>(KEY).catch(() => undefined)) ?? [];
    for (const s of stored) {
      if (!buffers.has(s.id)) {
        try {
          buffers.set(s.id, await decode(s.data));
        } catch {
          /* undecodable file — skip */
        }
      }
    }
    setState({ samples: stored.map(({ id, name }) => ({ id, name })) });
  },
  importFiles: async (files) => {
    const stored = (await get<StoredSample[]>(KEY).catch(() => undefined)) ?? [];
    for (const file of Array.from(files)) {
      const data = await file.arrayBuffer();
      try {
        const buf = await decode(data);
        const id = uid();
        buffers.set(id, buf);
        stored.push({ id, name: file.name.replace(/\.[^.]+$/, ''), data });
      } catch {
        /* not an audio file */
      }
    }
    await set(KEY, stored).catch(() => {});
    setState({ samples: stored.map(({ id, name }) => ({ id, name })) });
  },
  remove: async (id) => {
    const stored = ((await get<StoredSample[]>(KEY).catch(() => undefined)) ?? []).filter((s) => s.id !== id);
    buffers.delete(id);
    await set(KEY, stored).catch(() => {});
    setState({ samples: getState().samples.filter((s) => s.id !== id) });
  }
}));
