import './index.css';

const VideoPlayerSkeleton = () => {
  return (
    <div className="video-player-skeleton-container">
      {/* Main video placeholder */}
      <div className="skeleton-shimmer-video-container">
        <div className="skeleton-shimmer-video" />
      </div>

      {/* Playback controls placeholder */}
      <div className="skeleton-shimmer-controls">
        <div className="skeleton-shimmer-button-timestamp-container">
          <div className="skeleton-shimmer-btn" />
          <div className="skeleton-shimmer-timestamp" />
        </div>
        <div className="skeleton-shimmer-timeline" />
      </div>
    </div>
  );
};

export default VideoPlayerSkeleton;
