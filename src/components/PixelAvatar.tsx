import React from 'react';
import { AVATARS } from '../lib/letters';

export type AvatarAnimation = 'none' | 'idle' | 'bounce' | 'celebrate';

interface PixelAvatarProps {
  avatarId: string;
  size?: number;
  className?: string;
  animate?: AvatarAnimation;
  showCrown?: boolean;
}

/**
 * Handcrafted 12x12 pixel-art SVG sprites with crisp edges and subtle 8-bit animations.
 */
export const PixelAvatar: React.FC<PixelAvatarProps> = ({
  avatarId,
  size = 56,
  className = '',
  animate = 'idle',
  showCrown = false,
}) => {
  const meta = AVATARS.find((a) => a.id === avatarId) ?? AVATARS[0];

  const renderSprite = () => {
    switch (meta.id) {
      case 'persian-cat':
        return (
          <>
            <rect x="2" y="2" width="2" height="3" fill="#FFF8E7" />
            <rect x="8" y="2" width="2" height="3" fill="#FFF8E7" />
            <rect x="3" y="3" width="1" height="1" fill="#F28482" />
            <rect x="8" y="3" width="1" height="1" fill="#F28482" />
            <rect x="2" y="4" width="8" height="6" fill="#FFF8E7" />
            <rect x="1" y="6" width="10" height="3" fill="#FFF8E7" />
            <g className="sprite-blink">
              <rect x="3" y="6" width="2" height="2" fill="#141926" />
              <rect x="7" y="6" width="2" height="2" fill="#141926" />
              <rect x="3" y="6" width="1" height="1" fill="#2A9D8F" />
              <rect x="7" y="6" width="1" height="1" fill="#2A9D8F" />
            </g>
            <rect x="5" y="8" width="2" height="1" fill="#F28482" />
            <rect x="4" y="9" width="4" height="1" fill="#E6CCB2" />
          </>
        );
      case 'pomegranate':
        return (
          <>
            <rect x="4" y="1" width="1" height="2" fill="#9E1B24" />
            <rect x="6" y="1" width="1" height="2" fill="#9E1B24" />
            <rect x="7" y="1" width="1" height="2" fill="#9E1B24" />
            <rect x="4" y="2" width="4" height="2" fill="#C1121F" />
            <rect x="3" y="4" width="6" height="6" fill="#C1121F" />
            <rect x="2" y="5" width="8" height="4" fill="#C1121F" />
            <rect x="4" y="5" width="2" height="2" fill="#FFCCD5" />
            <g className="sprite-blink">
              <rect x="4" y="6" width="1" height="1" fill="#141926" />
              <rect x="7" y="6" width="1" height="1" fill="#141926" />
            </g>
            <rect x="5" y="8" width="2" height="1" fill="#FFF8E7" />
          </>
        );
      case 'tea-glass':
        return (
          <>
            <g className="sprite-steam">
              <rect x="4" y="1" width="1" height="2" fill="#FFF8E7" />
              <rect x="7" y="0" width="1" height="2" fill="#FFF8E7" />
            </g>
            <rect x="3" y="3" width="6" height="7" fill="#E0F2FE" />
            <rect x="4" y="4" width="4" height="5" fill="#B45309" />
            <rect x="4" y="5" width="4" height="2" fill="#D97706" />
            <rect x="2" y="10" width="8" height="1" fill="#F4B41B" />
            <g className="sprite-blink">
              <rect x="5" y="6" width="1" height="1" fill="#141926" />
              <rect x="7" y="6" width="1" height="1" fill="#141926" />
            </g>
          </>
        );
      case 'saffron-king':
        return (
          <>
            <rect x="2" y="2" width="1" height="3" fill="#F4B41B" />
            <rect x="5" y="1" width="2" height="4" fill="#F4B41B" />
            <rect x="9" y="2" width="1" height="3" fill="#F4B41B" />
            <rect x="2" y="4" width="8" height="2" fill="#F4B41B" />
            <rect className="sprite-glint" x="5" y="4" width="2" height="1" fill="#E63946" />
            <rect x="3" y="6" width="6" height="4" fill="#FDE6C4" />
            <g className="sprite-blink">
              <rect x="4" y="7" width="1" height="1" fill="#141926" />
              <rect x="7" y="7" width="1" height="1" fill="#141926" />
            </g>
            <rect x="3" y="9" width="6" height="2" fill="#141926" />
            <rect x="5" y="9" width="2" height="1" fill="#FFF8E7" />
          </>
        );
      case 'arcade-bot':
        return (
          <>
            <rect className="sprite-glint" x="5" y="1" width="2" height="1" fill="#F4B41B" />
            <rect x="5" y="2" width="2" height="2" fill="#94A3B8" />
            <rect x="2" y="4" width="8" height="6" fill="#CBD5E1" />
            <rect x="1" y="6" width="1" height="2" fill="#475569" />
            <rect x="10" y="6" width="1" height="2" fill="#475569" />
            <rect x="3" y="5" width="6" height="3" fill="#141926" />
            <g className="sprite-blink">
              <rect x="4" y="6" width="1" height="1" fill="#38BDF8" />
              <rect x="7" y="6" width="1" height="1" fill="#38BDF8" />
            </g>
            <rect x="4" y="9" width="4" height="1" fill="#475569" />
          </>
        );
      case 'pixel-knight':
        return (
          <>
            <rect x="5" y="1" width="2" height="2" fill="#E63946" />
            <rect x="3" y="3" width="6" height="7" fill="#94A3B8" />
            <rect x="2" y="4" width="8" height="4" fill="#CBD5E1" />
            <rect x="3" y="6" width="6" height="2" fill="#141926" />
            <g className="sprite-blink">
              <rect x="4" y="6" width="1" height="1" fill="#F4B41B" />
              <rect x="7" y="6" width="1" height="1" fill="#F4B41B" />
            </g>
            <rect x="4" y="9" width="4" height="1" fill="#64748B" />
          </>
        );
      case 'desert-fox':
        return (
          <>
            <rect x="2" y="2" width="2" height="3" fill="#EA580C" />
            <rect x="8" y="2" width="2" height="3" fill="#EA580C" />
            <rect x="2" y="4" width="8" height="5" fill="#F97316" />
            <rect x="3" y="7" width="6" height="3" fill="#FFF8E7" />
            <g className="sprite-blink">
              <rect x="4" y="6" width="1" height="1" fill="#141926" />
              <rect x="7" y="6" width="1" height="1" fill="#141926" />
            </g>
            <rect x="5" y="8" width="2" height="1" fill="#141926" />
          </>
        );
      case 'astro-kid':
      default:
        return (
          <>
            <rect x="3" y="2" width="6" height="8" fill="#F8FAFC" />
            <rect x="2" y="3" width="8" height="6" fill="#F8FAFC" />
            <rect x="3" y="4" width="6" height="4" fill="#1E3A8A" />
            <rect className="sprite-glint" x="4" y="5" width="2" height="1" fill="#93C5FD" />
            <rect x="4" y="7" width="4" height="1" fill="#F4B41B" />
            <rect x="4" y="9" width="4" height="1" fill="#E63946" />
          </>
        );
    }
  };

  const animClass =
    animate === 'celebrate'
      ? 'avatar-anim-celebrate'
      : animate === 'bounce'
        ? 'avatar-anim-bounce'
        : animate === 'idle'
          ? 'avatar-anim-idle'
          : '';

  return (
    <div
      className={`pixel-avatar-frame ${animClass} ${className}`}
      style={{
        width: size,
        height: size,
        background: meta.bg,
      }}
      title={meta.label}
    >
      {showCrown && (
        <span className="avatar-crown-float" aria-hidden="true">
          <PixelCrownIcon size={Math.max(20, Math.round(size * 0.48))} />
        </span>
      )}
      <svg
        width={Math.round(size * 0.82)}
        height={Math.round(size * 0.82)}
        viewBox="0 0 12 12"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {renderSprite()}
      </svg>
    </div>
  );
};

/**
 * Handcrafted 12x12 pixel-art icons for every game category.
 */
export const PixelCategoryIcon: React.FC<{ icon: string; size?: number }> = ({
  icon,
  size = 20,
}) => {
  const renderIcon = () => {
    switch (icon.toUpperCase()) {
      case 'USER':
        return (
          <>
            <rect x="4" y="1" width="4" height="4" fill="#F4B41B" />
            <rect x="5" y="2" width="1" height="1" fill="#141926" />
            <rect x="7" y="2" width="1" height="1" fill="#141926" />
            <rect x="2" y="6" width="8" height="5" fill="#2B59C3" />
            <rect x="4" y="6" width="4" height="2" fill="#FDF6E3" />
          </>
        );
      case 'BADGE':
        return (
          <>
            <rect x="1" y="2" width="10" height="8" fill="#FDF6E3" />
            <rect x="1" y="2" width="10" height="2" fill="#E63946" />
            <rect x="2" y="5" width="3" height="3" fill="#2B59C3" />
            <rect x="6" y="5" width="4" height="1" fill="#141926" />
            <rect x="6" y="7" width="3" height="1" fill="#4B556D" />
          </>
        );
      case 'CITY':
        return (
          <>
            <rect x="1" y="5" width="3" height="6" fill="#475569" />
            <rect x="4" y="2" width="4" height="9" fill="#1E293B" />
            <rect x="8" y="4" width="3" height="7" fill="#334155" />
            <rect x="5" y="3" width="1" height="1" fill="#F4B41B" />
            <rect x="6" y="5" width="1" height="1" fill="#F4B41B" />
            <rect x="5" y="7" width="1" height="1" fill="#F4B41B" />
            <rect x="2" y="6" width="1" height="1" fill="#F4B41B" />
            <rect x="9" y="6" width="1" height="1" fill="#F4B41B" />
          </>
        );
      case 'GLOBE':
        return (
          <>
            <rect x="3" y="1" width="6" height="10" fill="#2B59C3" />
            <rect x="1" y="3" width="10" height="6" fill="#2B59C3" />
            <rect x="3" y="3" width="3" height="3" fill="#2A9D8F" />
            <rect x="6" y="6" width="3" height="3" fill="#2A9D8F" />
            <rect x="7" y="2" width="2" height="2" fill="#57C7B9" />
          </>
        );
      case 'FOOD':
        return (
          <>
            <rect x="3" y="2" width="6" height="2" fill="#E76F51" />
            <rect x="2" y="4" width="8" height="2" fill="#F4B41B" />
            <rect x="2" y="6" width="8" height="1" fill="#2A9D8F" />
            <rect x="2" y="7" width="8" height="2" fill="#9A3412" />
            <rect x="3" y="9" width="6" height="2" fill="#E76F51" />
          </>
        );
      case 'PAW':
        return (
          <>
            <rect x="2" y="3" width="2" height="2" fill="#B45309" />
            <rect x="5" y="2" width="2" height="2" fill="#B45309" />
            <rect x="8" y="3" width="2" height="2" fill="#B45309" />
            <rect x="3" y="6" width="6" height="4" fill="#D97706" />
            <rect x="4" y="5" width="4" height="2" fill="#D97706" />
          </>
        );
      case 'BOX':
        return (
          <>
            <rect x="2" y="2" width="8" height="8" fill="#D97706" />
            <rect x="2" y="2" width="8" height="2" fill="#F4B41B" />
            <rect x="5" y="2" width="2" height="8" fill="#92400E" />
            <rect x="2" y="5" width="8" height="1" fill="#141926" />
            <rect x="5" y="5" width="2" height="2" fill="#FDF6E3" />
          </>
        );
      case 'PALETTE':
        return (
          <>
            <rect x="2" y="2" width="8" height="8" fill="#F3E8CE" />
            <rect x="3" y="3" width="2" height="2" fill="#E63946" />
            <rect x="7" y="3" width="2" height="2" fill="#2B59C3" />
            <rect x="3" y="7" width="2" height="2" fill="#F4B41B" />
            <rect x="7" y="7" width="2" height="2" fill="#2A9D8F" />
          </>
        );
      case 'APPLE':
        return (
          <>
            <rect x="6" y="1" width="1" height="2" fill="#92400E" />
            <rect x="7" y="1" width="2" height="2" fill="#2A9D8F" />
            <rect x="3" y="3" width="6" height="7" fill="#E63946" />
            <rect x="2" y="4" width="8" height="5" fill="#E63946" />
            <rect x="4" y="4" width="1" height="2" fill="#FFCCD5" />
          </>
        );
      case 'FLOWER':
        return (
          <>
            <rect x="5" y="1" width="2" height="2" fill="#E63946" />
            <rect x="3" y="3" width="2" height="2" fill="#E63946" />
            <rect x="7" y="3" width="2" height="2" fill="#E63946" />
            <rect x="5" y="5" width="2" height="2" fill="#E63946" />
            <rect x="5" y="3" width="2" height="2" fill="#F4B41B" />
            <rect x="5" y="7" width="2" height="4" fill="#2A9D8F" />
            <rect x="3" y="8" width="2" height="1" fill="#2A9D8F" />
          </>
        );
      case 'CAR':
        return (
          <>
            <rect x="3" y="3" width="6" height="3" fill="#E63946" />
            <rect x="4" y="4" width="4" height="2" fill="#93C5FD" />
            <rect x="1" y="6" width="10" height="3" fill="#E63946" />
            <rect x="2" y="9" width="2" height="2" fill="#141926" />
            <rect x="8" y="9" width="2" height="2" fill="#141926" />
            <rect x="10" y="7" width="1" height="1" fill="#F4B41B" />
          </>
        );
      case 'TOOL':
        return (
          <>
            <rect x="2" y="2" width="4" height="3" fill="#94A3B8" />
            <rect x="3" y="2" width="2" height="1" fill="#141926" />
            <rect x="4" y="5" width="2" height="3" fill="#CBD5E1" />
            <rect x="6" y="7" width="4" height="3" fill="#E76F51" />
          </>
        );
      case 'FILM':
        return (
          <>
            <rect x="1" y="2" width="10" height="2" fill="#141926" />
            <rect x="2" y="2" width="2" height="2" fill="#FDF6E3" />
            <rect x="6" y="2" width="2" height="2" fill="#FDF6E3" />
            <rect x="1" y="4" width="10" height="6" fill="#334155" />
            <rect x="3" y="6" width="6" height="2" fill="#F4B41B" />
          </>
        );
      case 'STAR':
      default:
        return (
          <>
            <rect x="5" y="1" width="2" height="2" fill="#F4B41B" />
            <rect x="4" y="3" width="4" height="2" fill="#F4B41B" />
            <rect x="1" y="4" width="10" height="2" fill="#F4B41B" />
            <rect x="3" y="6" width="6" height="2" fill="#F4B41B" />
            <rect x="2" y="8" width="3" height="2" fill="#D97706" />
            <rect x="7" y="8" width="3" height="2" fill="#D97706" />
            <rect x="5" y="4" width="2" height="2" fill="#FEF08A" />
          </>
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      shapeRendering="crispEdges"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      {renderIcon()}
    </svg>
  );
};

export const PixelGavelIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 12 12"
    shapeRendering="crispEdges"
    aria-hidden="true"
  >
    <rect x="2" y="2" width="5" height="3" fill="#F4B41B" />
    <rect x="1" y="2" width="1" height="3" fill="#141926" />
    <rect x="7" y="2" width="1" height="3" fill="#141926" />
    <rect x="4" y="5" width="2" height="5" fill="#B45309" />
    <rect x="2" y="10" width="8" height="2" fill="#141926" />
  </svg>
);

export const PixelTrophyIcon: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 12 12"
    shapeRendering="crispEdges"
    aria-hidden="true"
  >
    <rect x="3" y="1" width="6" height="5" fill="#F4B41B" />
    <rect x="1" y="2" width="2" height="3" fill="#D97706" />
    <rect x="9" y="2" width="2" height="3" fill="#D97706" />
    <rect x="4" y="6" width="4" height="2" fill="#F4B41B" />
    <rect x="5" y="8" width="2" height="2" fill="#D97706" />
    <rect x="3" y="10" width="6" height="2" fill="#141926" />
    <rect x="4" y="2" width="2" height="2" fill="#FEF08A" />
  </svg>
);

export const PixelCrownIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 12 10"
    shapeRendering="crispEdges"
    aria-hidden="true"
  >
    <rect x="1" y="2" width="2" height="5" fill="#F4B41B" />
    <rect x="5" y="1" width="2" height="6" fill="#F4B41B" />
    <rect x="9" y="2" width="2" height="5" fill="#F4B41B" />
    <rect x="1" y="5" width="10" height="3" fill="#F4B41B" />
    <rect x="1" y="8" width="10" height="1" fill="#141926" />
    <rect x="5" y="5" width="2" height="2" fill="#E63946" />
    <rect x="2" y="5" width="1" height="1" fill="#2A9D8F" />
    <rect x="9" y="5" width="1" height="1" fill="#2A9D8F" />
  </svg>
);

export const PixelSirenIcon: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 12 12"
    shapeRendering="crispEdges"
    aria-hidden="true"
    className="siren-blink"
  >
    <rect x="5" y="0" width="2" height="2" fill="#FEF08A" />
    <rect x="1" y="2" width="2" height="1" fill="#FEF08A" />
    <rect x="9" y="2" width="2" height="1" fill="#FEF08A" />
    <rect x="4" y="3" width="4" height="6" fill="#E63946" />
    <rect x="3" y="4" width="6" height="5" fill="#E63946" />
    <rect x="4" y="4" width="2" height="3" fill="#FF9FA7" />
    <rect x="2" y="9" width="8" height="2" fill="#141926" />
  </svg>
);

export const PixelTvIcon: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 12 12"
    shapeRendering="crispEdges"
    aria-hidden="true"
  >
    <rect x="3" y="1" width="1" height="2" fill="#141926" />
    <rect x="8" y="1" width="1" height="2" fill="#141926" />
    <rect x="1" y="3" width="10" height="7" fill="#141926" />
    <rect x="2" y="4" width="6" height="5" fill="#2A9D8F" />
    <rect x="3" y="5" width="2" height="1" fill="#99F6E4" />
    <rect x="9" y="4" width="1" height="1" fill="#F4B41B" />
    <rect x="9" y="6" width="1" height="1" fill="#E63946" />
    <rect x="3" y="10" width="2" height="1" fill="#141926" />
    <rect x="7" y="10" width="2" height="1" fill="#141926" />
  </svg>
);

export const PixelPhoneIcon: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 12 12"
    shapeRendering="crispEdges"
    aria-hidden="true"
  >
    <rect x="3" y="1" width="6" height="10" fill="#141926" />
    <rect x="4" y="2" width="4" height="7" fill="#2B59C3" />
    <rect x="5" y="3" width="2" height="2" fill="#F4B41B" />
    <rect x="5" y="6" width="2" height="1" fill="#FDF6E3" />
    <rect x="5" y="9" width="2" height="1" fill="#94A3B8" />
  </svg>
);
