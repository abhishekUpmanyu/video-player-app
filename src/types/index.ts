export interface Word {
  text: string;
  start: number;
  end: number;
  type: "word" | "spacing";
  logprob?: number;
}

export interface Transcript {
  text: string;
  words: Word[];
}

export interface PlayerState {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  padding: number;
  rounding: number;
  skippedWords: Set<number>; // Indices of words that are skipped
}
