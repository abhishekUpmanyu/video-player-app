import React from 'react';
import { usePlayer } from '@/store/PlayerContext';
import './index.css';

export const SidebarControls: React.FC<{ disabled?: boolean; }> = ({
  disabled = false,
}) => {
  const { padding, setPadding, rounding, setRounding } = usePlayer();

  return (
    <div className="sidebar-controls">
      <div className="control-group">
        <span className="control-label">Padding</span>
        <div className="slider-container">
          <input
            type="range"
            min="0"
            max="100"
            value={padding}
            onChange={(e) => setPadding(Number(e.target.value))}
            disabled={disabled}
          />
          <span className="slider-value">{padding}</span>
        </div>
      </div>
      <div className="control-group">
        <span className="control-label">Rounding</span>
        <div className="slider-container">
          <input
            type="range"
            min="0"
            max="100"
            value={rounding}
            onChange={(e) => setRounding(Number(e.target.value))}
            disabled={disabled}
          />
          <span className="slider-value">{rounding}</span>
        </div>
      </div>
    </div>
  );
};
