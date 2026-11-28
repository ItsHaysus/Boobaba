export const animals = [
  { name: 'Bear', icon: '🐻', greeting: "Hello! I'm Bear." },
  { name: 'Rabbit', icon: '🐰', greeting: "Hi there! I'm Rabbit." },
  { name: 'Fox', icon: '🦊', greeting: "Hello, friend! I'm Fox." },
  { name: 'Panda', icon: '🐼', greeting: "Hi! I'm Panda." },
  { name: 'Frog', icon: '🐸', greeting: "Hi there! I'm Frog." },
  { name: 'Cat', icon: '🐱', greeting: "Hello! I'm Cat." },
];

const storageKey = 'boobaba-animal-album';

export function createAlbum(getStorage = () => globalThis.localStorage) {
  const earned = new Set();
  const known = new Set(animals.map(animal => animal.name));

  function readSaved() {
    try {
      const saved = JSON.parse(getStorage()?.getItem(storageKey) ?? '[]');
      if (Array.isArray(saved)) {
        for (const name of saved) {
          if (known.has(name)) earned.add(name);
        }
      }
    } catch {
      // Keep the in-memory collection when storage is unavailable.
    }
  }

  function award(name) {
    if (!known.has(name) || earned.has(name)) return;
    earned.add(name);
    try {
      getStorage()?.setItem(storageKey, JSON.stringify([...earned]));
    } catch {
      // The postcard is still available during this visit.
    }
  }

  return {
    postcards() {
      readSaved();
      return animals.filter(animal => earned.has(animal.name));
    },
    awardMatch(expected, choice) {
      if (expected !== choice) return;
      readSaved();
      award(expected);
    },
    awardCompletion() {
      readSaved();
      const next = animals.find(animal => !earned.has(animal.name));
      if (next) award(next.name);
    },
  };
}
