import React from 'react';

export interface RemoteUser {
  id: string;
  name: string;
  color: string;
  cursor?: { x: number; y: number };
  selectedNodeIds?: string[];
}

interface PresenceOverlayProps {
  remoteUsers: RemoteUser[];
  viewportTransform: {
    zoom: number;
    panX: number;
    panY: number;
  };
}

export const PresenceOverlay: React.FC<PresenceOverlayProps> = ({
  remoteUsers,
  viewportTransform,
}) => {
  const { zoom, panX, panY } = viewportTransform;

  return (
    <svg
      className="absolute inset-0 pointer-events-none"
      style={{ zIndex: 1000 }}
    >
      <g transform={`translate(${panX}, ${panY}) scale(${zoom})`}>
        {remoteUsers.map((user) => {
          if (!user.cursor) return null;

          const { x, y } = user.cursor;

          return (
            <g key={user.id} transform={`translate(${x}, ${y})`}>
              {/* Cursor */}
              <path
                d="M0,0 L0,16 L4,12 L7,18 L9,17 L6,11 L12,11 Z"
                fill={user.color}
                stroke="white"
                strokeWidth="1"
                style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.3))' }}
              />
              {/* User name label */}
              <g transform="translate(14, 0)">
                <rect
                  x="0"
                  y="0"
                  rx="4"
                  ry="4"
                  width={user.name.length * 7 + 12}
                  height="20"
                  fill={user.color}
                  style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.2))' }}
                />
                <text
                  x="6"
                  y="14"
                  fill="white"
                  fontSize="11"
                  fontWeight="500"
                  fontFamily="system-ui, -apple-system, sans-serif"
                >
                  {user.name}
                </text>
              </g>
            </g>
          );
        })}
      </g>
    </svg>
  );
};

