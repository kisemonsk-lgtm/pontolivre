import type { DataAdapter } from './types';

export const IS_DEMO = import.meta.env.MODE === 'demo' || import.meta.env.VITE_DEMO === 'true';

let adapterPromise: Promise<DataAdapter> | null = null;

export function getAdapter(): Promise<DataAdapter> {
  if (!adapterPromise) {
    adapterPromise = (async () => {
      if (IS_DEMO) {
        const { LocalAdapter } = await import('./local');
        const local = new LocalAdapter();
        await local.initialize();
        return local;
      }
      const { FirebaseAdapter } = await import('./firebase');
      return new FirebaseAdapter();
    })();
  }
  return adapterPromise;
}

export type { DataAdapter } from './types';
export * from './types';
