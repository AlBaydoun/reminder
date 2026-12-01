import { Flag, Flame, ListChecks, Repeat, Sunrise, Timer, Waves, Zap, type LucideIcon } from 'lucide-react';
import type { QuestId } from '../../lib/quests';

const ICONS: Record<QuestId, LucideIcon> = {
  morning: Sunrise,
  three: ListChecks,
  five: ListChecks,
  focus25: Timer,
  focus50: Timer,
  deep: Waves,
  important: Flag,
  habit: Repeat,
  combo: Zap,
  energy: Flame,
};

export function QuestIcon({ id, size = 18 }: { id: QuestId; size?: number }) {
  const Icon = ICONS[id];
  return <Icon size={size} />;
}
