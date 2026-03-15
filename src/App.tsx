import { useEffect, useState } from 'react';
import { PlayerProvider, usePlayer } from './store/PlayerContext';
import { Transcript } from '@/components/Transcript';
import { SidebarControls } from '@/components/SidebarControls';
import { ThreeVideoPlayer } from './components/ThreeVideoPlayer';
import { PlaybackControls } from './components/PlaybackControls';
import { fetchMediaAssetUrls, fetchTranscriptData } from './utils/api';
import type { Transcript as TranscriptType } from './types';
import './index.css';
import TranscriptSkeleton from '@/components/TranscriptSkeleton';
import VideoPlayerSkeleton from './components/VideoPlayerSkeleton';

function AppContent() {
  const [transcriptData, setTranscriptData] = useState<TranscriptType | null>(null);
  const [mediaUrls, setMediaUrls] = useState({ videoUrl: '', backgroundUrl: '' });

  const { skippedWords, videoRef } = usePlayer();

  useEffect(() => {
    // Fetch media URLs
    fetchMediaAssetUrls().then(urls => {
      setMediaUrls(urls);
    });

    // Fetch transcript data separately
    fetchTranscriptData().then(transcript => {
      setTranscriptData(transcript);
    });
  }, []);

  // Handle automatic skipping with eager lookahead
  useEffect(() => {
    if (!transcriptData || skippedWords.size === 0 || !videoRef.current) return;

    let animationFrameId: number;
    let isChecking = true;

    const checkSkip = () => {
      if (!isChecking) return;

      const video = videoRef.current;
      if (video && !video.paused) {
        const currentVideoTime = video.currentTime;

        // Find if we are currently inside any skipped word
        let isInsideSkipped = false;
        let startSkippingIdx = -1;

        for (const index of skippedWords) {
          const word = transcriptData.words[index];
          // We look slightly ahead to catch it right before it plays
          if (word && currentVideoTime >= word.start - 0.05 && currentVideoTime < word.end) {
            isInsideSkipped = true;
            startSkippingIdx = index;
            break;
          }
        }

        if (isInsideSkipped && startSkippingIdx !== -1) {
          // Find the start time of the NEXT unskipped word
          let nextUnskippedTime = transcriptData.words[startSkippingIdx].end; // Fallback to end of current word
          let nextIdx = startSkippingIdx + 1;

          while (nextIdx < transcriptData.words.length) {
            const nextWord = transcriptData.words[nextIdx];
            if (nextWord.type === 'spacing') {
              nextIdx++;
              continue;
            }
            if (!skippedWords.has(nextIdx)) {
              nextUnskippedTime = nextWord.start;
              break;
            }
            nextIdx++;
          }

          video.currentTime = nextUnskippedTime;
        }
      }

      animationFrameId = requestAnimationFrame(checkSkip);
    };

    animationFrameId = requestAnimationFrame(checkSkip);

    return () => {
      isChecking = false;
      cancelAnimationFrame(animationFrameId);
    };
  }, [transcriptData, skippedWords, videoRef]);

  return (
    <div className="app-container">
      <aside className="sidebar">
        {transcriptData ? (
          <Transcript words={transcriptData.words} />
        ) : (
          <TranscriptSkeleton />
        )}
        <SidebarControls disabled={mediaUrls.videoUrl === ''} />
      </aside>
      <main className="main-content">
        {mediaUrls.videoUrl ? (
          <>
            <ThreeVideoPlayer videoUrl={mediaUrls.videoUrl} backgroundUrl={mediaUrls.backgroundUrl} />
            <PlaybackControls />
          </>
        ) : (
          <VideoPlayerSkeleton />
        )}
      </main>
    </div>
  );
}

function App() {
  return (
    <PlayerProvider>
      <AppContent />
    </PlayerProvider>
  );
}

export default App;
