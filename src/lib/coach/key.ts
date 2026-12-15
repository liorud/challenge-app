import { create } from 'zustand';

/*
 * Der API-Schlüssel liegt nur auf diesem Gerät, getrennt von den übrigen Daten.
 * So landet er nicht im Backup und nicht in einer exportierten Datei.
 */
const KEY = 'challenge-coach-key';

const read = () => {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
};

export const looksLikeKey = (k: string) => /^sk-ant-[A-Za-z0-9_-]{20,}$/.test(k.trim());

export const useCoachKey = create<{ key: string; setKey: (k: string | null) => void }>((set) => ({
  key: read(),
  setKey: (k) => {
    if (k) localStorage.setItem(KEY, k.trim());
    else localStorage.removeItem(KEY);
    set({ key: k?.trim() ?? '' });
  }
}));
