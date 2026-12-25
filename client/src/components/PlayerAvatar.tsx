import {
  Bird,
  Cat,
  Compass,
  Crown,
  Fish,
  Rabbit,
  Rocket,
  Sparkles,
  Squirrel,
  Swords,
  Turtle,
  User,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { AvatarConfig } from '../types';

interface AvatarMeta {
  icon: LucideIcon;
  label: string;
}

const AVATAR_META_MAP: Record<string, AvatarMeta> = {
  '🦊': { icon: Cat, label: 'Crimson Fox' },
  '🐼': { icon: Squirrel, label: 'Azure Bear' },
  '🐸': { icon: Rabbit, label: 'Emerald Hopper' },
  '🦁': { icon: Crown, label: 'Amber Monarch' },
  '🐙': { icon: Sparkles, label: 'Violet Kraken' },
  '🐧': { icon: Bird, label: 'Frost Wing' },
  '🦄': { icon: Rocket, label: 'Rose Comet' },
  '🐝': { icon: Zap, label: 'Volt Striker' },
  '🐢': { icon: Turtle, label: 'Jade Shell' },
  '🦉': { icon: Compass, label: 'Night Scout' },
  '🐳': { icon: Fish, label: 'Deep Tide' },
  '🦖': { icon: Swords, label: 'Apex Rex' },
};

const LIGHT_AVATAR_COLORS = new Set(['#FFCA28', '#9CCC65', '#26C6DA']);

export function getAvatarLabel(avatar: AvatarConfig): string {
  return AVATAR_META_MAP[avatar.emoji]?.label ?? 'Player Emblem';
}

interface PlayerAvatarProps {
  avatar: AvatarConfig;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const ICON_SIZE_MAP = {
  xs: 15,
  sm: 20,
  md: 26,
  lg: 40,
} as const;

export function PlayerAvatar({
  avatar,
  size = 'sm',
  className = '',
}: PlayerAvatarProps) {
  const meta = AVATAR_META_MAP[avatar.emoji];
  const IconComponent = meta?.icon ?? User;
  const isBrightBg = LIGHT_AVATAR_COLORS.has(avatar.color.toUpperCase());

  return (
    <span
      className={`player-avatar-badge size-${size} ${className}`.trim()}
      style={{
        backgroundColor: avatar.color,
        color: isBrightBg ? '#171923' : '#FFFFFF',
      }}
      aria-label={meta?.label ?? 'Player avatar'}
    >
      <IconComponent size={ICON_SIZE_MAP[size]} strokeWidth={2.1} aria-hidden="true" />
    </span>
  );
}
