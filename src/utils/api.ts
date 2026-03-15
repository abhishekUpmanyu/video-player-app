import type { Transcript } from '../types';

// These will be replaced by the actual assets provided by the user
export const ASSETS = {
  videoUrl: '/video.mp4',
  backgroundUrl: '/background.jpg',
};

// API to fetch just the media URLs
export const fetchMediaAssetUrls = async (): Promise<{ videoUrl: string; backgroundUrl: string }> => {
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 3000));

  return {
    videoUrl: ASSETS.videoUrl,
    backgroundUrl: ASSETS.backgroundUrl,
  };
};

// API to fetch the transcript from the public directory
export const fetchTranscriptData = async (): Promise<Transcript> => {
  await new Promise((resolve) => setTimeout(resolve, 3000));
  try {
    const response = await fetch('/transcript.json');
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }
    const data = await response.json();
    return data as Transcript;
  } catch (error) {
    console.warn('Failed to load transcript.json, falling back to mock data.', error);

    // Simulate network delay for fallback
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Fallback if the file doesn't exist yet
    return {
      text: "Hey, welcome to the video player demo.",
      words: [],
    };
  }
};
