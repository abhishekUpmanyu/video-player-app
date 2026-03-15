import React, { createContext, useContext, useState, useRef, useEffect } from 'react';
import type { ReactNode } from 'react';

interface PlayerContextType {
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  currentTime: number;
  setCurrentTime: (time: number) => void;
  duration: number;
  setDuration: (duration: number) => void;
  padding: number;
  setPadding: (padding: number) => void;
  rounding: number;
  setRounding: (rounding: number) => void;
  skippedWords: Set<number>;
  toggleSkipWord: (index: number) => void;
  toggleSkipWords: (indices: number[], skip: boolean) => void;
  videoRef: React.RefObject<HTMLVideoElement | null>;
}

const PlayerContext = createContext<PlayerContextType | undefined>(undefined);

export const PlayerProvider = ({ children }: { children: ReactNode }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [padding, setPadding] = useState(30);
  const [rounding, setRounding] = useState(20);
  const [skippedWords, setSkippedWords] = useState<Set<number>>(new Set());

  const videoRef = useRef<HTMLVideoElement>(null);

  const toggleSkipWord = (index: number) => {
    setSkippedWords(prev => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const toggleSkipWords = (indices: number[], skip: boolean) => {
    setSkippedWords(prev => {
      const next = new Set(prev);
      indices.forEach(idx => {
        if (skip) next.add(idx);
        else next.delete(idx);
      });
      return next;
    });
  };

  useEffect(() => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.play().catch(console.error);
      } else {
        videoRef.current.pause();
      }
    }
  }, [isPlaying]);

  return (
    <PlayerContext.Provider value={{
      isPlaying, setIsPlaying,
      currentTime, setCurrentTime,
      duration, setDuration,
      padding, setPadding,
      rounding, setRounding,
      skippedWords, toggleSkipWord, toggleSkipWords,
      videoRef
    }}>
      {children}
    </PlayerContext.Provider>
  );
};

export const usePlayer = () => {
  const context = useContext(PlayerContext);
  if (!context) throw new Error("usePlayer must be used within PlayerProvider");
  return context;
};
