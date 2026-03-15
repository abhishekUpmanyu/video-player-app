import type { Word } from '../types';

let cachedWords: Word[] = [];

self.onmessage = (e: MessageEvent) => {
  const { type, payload } = e.data;

  if (type === 'SET_WORDS') {
    cachedWords = payload;
  } else if (type === 'FIND_ACTIVE_INDEX') {
    const time = payload as number;
    let low = 0;
    let high = cachedWords.length - 1;
    let foundIndex = -1;
    
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const w = cachedWords[mid];
      
      // If time falls within this word
      if (time >= w.start && time <= w.end) {
        foundIndex = mid;
        break;
      }
      
      if (time < w.start) {
        high = mid - 1;
      } else {
        low = mid + 1;
      }
    }
    
    self.postMessage({ type: 'ACTIVE_INDEX_RESULT', payload: foundIndex });
  }
};
