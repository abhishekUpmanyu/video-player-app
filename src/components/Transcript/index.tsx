import React, { useEffect, useState, useRef, useMemo } from 'react';
import type { Word } from '@/types';
import { usePlayer } from '@/store/PlayerContext';
import { useVirtualizer } from '@tanstack/react-virtual';
import './index.css';

interface TranscriptProps {
  words: Word[];
}

export const Transcript: React.FC<TranscriptProps> = ({ words }) => {
  const { skippedWords, toggleSkipWords, videoRef } = usePlayer();
  const [activeIndex, setActiveIndex] = useState(-1);
  const workerRef = useRef<Worker | null>(null);
  const activeWordRef = useRef<HTMLSpanElement | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const floatingBtnRef = useRef<HTMLButtonElement>(null);
  const [floatingBtn, setFloatingBtn] = useState<{
    top: number;
    left: number;
    startIdx: number;
    endIdx: number;
    allSkipped: boolean;
  } | null>(null);

  // Chunking configuration for virtualization
  const CHUNK_SIZE = 100;

  const chunks = useMemo(() => {
    const wordChunks: Word[][] = [];
    for (let i = 0; i < words.length; i += CHUNK_SIZE) {
      wordChunks.push(words.slice(i, i + CHUNK_SIZE));
    }
    return wordChunks;
  }, [words]);

  // Virtualizer for chunks
  const rowVirtualizer = useVirtualizer({
    count: chunks.length,
    getScrollElement: () => containerRef.current,
    estimateSize: () => 100, // Estimate 100px height per 100 words based on line-height
    overscan: 2,
  });

  // Initialize Web Worker for active word tracking
  useEffect(() => {
    workerRef.current = new Worker(new URL('@/workers/transcriptWorker.ts', import.meta.url), {
      type: 'module'
    });

    workerRef.current.onmessage = (e) => {
      if (e.data.type === 'ACTIVE_INDEX_RESULT') {
        setActiveIndex(e.data.payload);
      }
    };

    return () => {
      workerRef.current?.terminate();
    };
  }, []);

  // Sync words array with the Web Worker
  useEffect(() => {
    if (workerRef.current) {
      workerRef.current.postMessage({ type: 'SET_WORDS', payload: words });
    }
  }, [words]);

  // Scroll to active word chunk when it changes
  useEffect(() => {
    if (activeIndex >= 0) {
      const activeChunkIdx = Math.floor(activeIndex / CHUNK_SIZE);
      // Wait for React to render the new active index state before forcing scroll
      requestAnimationFrame(() => {
        rowVirtualizer.scrollToIndex(activeChunkIdx, { align: 'auto' });
      });
      // Scroll exactly to the word if needed after chunk is visible
      if (activeWordRef.current) {
        activeWordRef.current.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }
    }
  }, [activeIndex, rowVirtualizer]);

  // High-precision tracking loop using requestAnimationFrame
  useEffect(() => {
    let animationFrameId: number;
    let isActive = true;

    const requestUpdate = () => {
      if (!isActive) return;
      if (videoRef.current && workerRef.current) {
        workerRef.current.postMessage({
          type: 'FIND_ACTIVE_INDEX',
          payload: videoRef.current.currentTime
        });
      }
      animationFrameId = requestAnimationFrame(requestUpdate);
    };

    // Start tracking when component mounts
    requestUpdate();

    return () => {
      isActive = false;
      cancelAnimationFrame(animationFrameId);
    };
  }, [videoRef]);

  const handleMouseUp = () => {
    setTimeout(() => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed) {
        return;
      }

      const getIndexFromNode = (node: Node | null) => {
        let current = node instanceof HTMLElement ? node : node?.parentElement;
        while (current && current !== containerRef.current) {
          if (current.classList.contains('word')) {
            return parseInt(current.getAttribute('data-index') || '-1', 10);
          }
          current = current.parentElement;
        }
        return -1;
      };

      const anchorIdx = getIndexFromNode(selection.anchorNode);
      const focusIdx = getIndexFromNode(selection.focusNode);

      if (anchorIdx !== -1 && focusIdx !== -1) {
        const startIdx = Math.min(anchorIdx, focusIdx);
        const endIdx = Math.max(anchorIdx, focusIdx);

        try {
          const range = selection.getRangeAt(0);
          const rect = range.getBoundingClientRect();
          if (!containerRef.current) return;
          const containerRect = containerRef.current.getBoundingClientRect();

          let allSkipped = true;
          for (let i = startIdx; i <= endIdx; i++) {
            if (words[i] && words[i].type !== 'spacing' && !skippedWords.has(i)) {
              allSkipped = false;
              break;
            }
          }

          setFloatingBtn({
            top: rect.top - containerRect.top + containerRef.current.scrollTop - 48,
            left: rect.left - containerRect.left + (rect.width / 2),
            startIdx,
            endIdx,
            allSkipped
          });
        } catch (e) {
          setFloatingBtn(null);
        }
      } else {
        setFloatingBtn(null);
      }
    }, 10);
  };

  useEffect(() => {
    const handleMouseDown = (e: MouseEvent) => {
      if (floatingBtnRef.current && floatingBtnRef.current.contains(e.target as Node)) {
        return;
      }
      setFloatingBtn(null);
    };
    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, []);

  const handleSkipSelection = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (!floatingBtn) return;

    const indicesToToggle: number[] = [];
    for (let i = floatingBtn.startIdx; i <= floatingBtn.endIdx; i++) {
      if (words[i] && words[i].type !== 'spacing') {
        indicesToToggle.push(i);
      }
    }

    toggleSkipWords(indicesToToggle, !floatingBtn.allSkipped);
    setFloatingBtn(null);
    window.getSelection()?.removeAllRanges();
  };

  const handleWordClick = (word: Word) => {
    if (videoRef.current) {
      videoRef.current.currentTime = word.start;
    }
  };

  return (
    <div className="transcript-container" ref={containerRef} onMouseUp={handleMouseUp}>
      <h2 className="transcript-title">Transcript</h2>
      <div
        className="transcript-text"
        style={{
          height: `${rowVirtualizer.getTotalSize()}px`,
          width: '100%',
          position: 'relative',
        }}
      >
        {rowVirtualizer.getVirtualItems().map((virtualRow) => {
          const chunkIndex = virtualRow.index;
          const chunkWords = chunks[chunkIndex];
          const globalStartIndex = chunkIndex * CHUNK_SIZE;

          return (
            <div
              key={virtualRow.key}
              ref={rowVirtualizer.measureElement}
              data-index={virtualRow.index}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                transform: `translateY(${virtualRow.start}px)`,
                display: 'inline', // Attempt to keep spans flowing if they weren't in position absolute. 
                // But wait, React-Virtual expects position absolute to work correctly, which breaks inline flowing across chunks. 
                // However, since it's a full width div, words will just wrap inside this chunk. 
              }}
            >
              {chunkWords.map((word, localIndex) => {
                const globalIndex = globalStartIndex + localIndex;
                if (word.type === 'spacing') {
                  return <span key={globalIndex}>{word.text}</span>;
                }

                const isActive = globalIndex === activeIndex;
                const isSkipped = skippedWords.has(globalIndex);

                return (
                  <span
                    key={globalIndex}
                    data-index={globalIndex}
                    ref={isActive ? activeWordRef : null}
                    className={`word ${isActive ? 'active' : ''} ${isSkipped ? 'skipped' : ''}`}
                  >
                    <span className="word-text" onClick={() => handleWordClick(word)}>
                      {word.text}
                    </span>
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
      {floatingBtn && (
        <button
          ref={floatingBtnRef}
          className="floating-skip-btn"
          style={{
            top: floatingBtn.top,
            left: floatingBtn.left,
          }}
          onClick={handleSkipSelection}
        >
          {floatingBtn.allSkipped ? 'Undo Skip' : 'Skip'}
        </button>
      )}
    </div>
  );
};
