import './index.css';

// 1. Create the skeleton component
const TranscriptSkeleton = () => {
  // Hardcoded widths create a ragged right edge, simulating natural text paragraphs
  const skeletonWidths = ['80%', '75%', '85%', '65%', '80%', '85%', '70%', '85%', '80%', '75%'];

  return (
    <div className="transcript-skeleton-container">
      {skeletonWidths.map((width, index) => (
        <div
          key={index}
          className="skeleton-shimmer-line"
          style={{ width }}
        />
      ))}
    </div>
  );
};

export default TranscriptSkeleton;
