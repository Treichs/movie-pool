export function EfficiencyNote({ pending }: { pending: boolean }) {
  return (
    <p className="measure text-sm text-muted-foreground">
      Efficiency is points per dollar spent on films that have a score.
      {pending &&
        " A pending film has no score yet: its cost is spent, and its points come later."}
    </p>
  );
}
