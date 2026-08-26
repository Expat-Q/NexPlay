import React from 'react';

export type SpriteName =
  | 'trophy'
  | 'star'
  | 'gamepad'
  | 'settings'
  | 'check'
  | 'close'
  | 'home'
  | 'info'
  | 'refresh'
  | 'play'
  | 'pause'
  | 'mail'
  | 'cart'
  | 'help'
  | 'power'
  | 'backward'
  | 'forward'
  | 'undo'
  | 'volume'
  | 'speaker'
  | 'vibration';

export type SpriteColor = 'blue' | 'green' | 'yellow' | 'red' | 'purple';

interface GameSpriteProps {
  name: SpriteName;
  color?: SpriteColor;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | number;
  className?: string;
  alt?: string;
  glow?: boolean;
}

const SIZE_MAP: Record<string, number> = {
  xs: 16,
  sm: 22,
  md: 30,
  lg: 40,
  xl: 52,
};

export const GameSprite: React.FC<GameSpriteProps> = ({
  name,
  color = 'blue',
  size = 'md',
  className = '',
  alt,
  glow = false,
}) => {
  const pixelSize = typeof size === 'number' ? size : SIZE_MAP[size] || 30;
  const src = `/assets/cartoon_ui/${color}/${name}.png`;

  return (
    <img
      src={src}
      alt={alt || `${name} icon`}
      width={pixelSize}
      height={pixelSize}
      draggable={false}
      style={{ width: `${pixelSize}px`, height: `${pixelSize}px` }}
      className={`inline-block object-contain select-none flex-shrink-0 drop-shadow-md ${
        glow ? 'drop-shadow-[0_0_8px_rgba(56,189,248,0.6)]' : ''
      } ${className}`}
    />
  );
};

export default GameSprite;
