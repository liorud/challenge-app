import { Icon, type IconName } from '../../components/Icon';
import type { CardioType } from '../../lib/types';

const ICON: Record<CardioType, IconName> = {
  run: 'running',
  walk: 'footprint',
  hike: 'mountain',
  bike: 'cycling',
  swim: 'swimmer',
  other: 'heartbeat'
};

export function CardioIcon({ type, size = 20 }: { type: CardioType; size?: number }) {
  return <Icon name={ICON[type]} size={size} />;
}
