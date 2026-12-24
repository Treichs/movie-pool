import { Badge } from "@/components/ui/badge";
import type { WeekState } from "@/lib/game/week";

const BADGE = {
  upcoming: { label: "Upcoming", variant: "outline" },
  open: { label: "Open", variant: "default" },
  closed: { label: "Closed", variant: "secondary" },
} as const;

export function WeekBadge({ state }: { state: WeekState }) {
  const { label, variant } = BADGE[state];
  return <Badge variant={variant}>{label}</Badge>;
}
