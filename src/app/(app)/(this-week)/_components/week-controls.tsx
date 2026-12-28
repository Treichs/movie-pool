"use client";

import {
  type ComponentProps,
  createContext,
  type ReactNode,
  useContext,
  useState,
} from "react";

import { ChangeDialog, CloseDialog, type OwnBids } from "./week-dialogs";
import { textLinkClass } from "@/components/text-link";
import type { WeekState } from "@/lib/game/week";
import type { Controls } from "@/lib/game/week-controls";
import { cn } from "@/lib/utils";
import type { Week } from "@/lib/week";

type Question = { kind: "change" } | { kind: "close" };

type Shown = {
  week: Week & { state: WeekState };
  controls: Controls;
  bids: OwnBids;
};

const WeekControlsContext = createContext<
  (Shown & { ask: (question: Question | null) => void }) | null
>(null);

/**
 * What the commissioner can do to the week on show. The dialogs sit here, outside
 * `children`: a form inside the bid form, even through a portal, would save the
 * bids along with its own answer.
 */
export function WeekControls({ children, ...shown }: Shown & { children: ReactNode }) {
  const { week, bids } = shown;
  const [question, ask] = useState<Question | null>(null);
  // The browser's Back button can put another week under an open question.
  const [askedOn, setAskedOn] = useState(week.id);
  if (askedOn !== week.id) {
    setAskedOn(week.id);
    ask(null);
  }
  const onClosed = () => ask(null);

  return (
    <WeekControlsContext value={{ ...shown, ask }}>
      {children}
      {question?.kind === "change" && <ChangeDialog week={week} onClosed={onClosed} />}
      {question?.kind === "close" && (
        <CloseDialog week={week} bids={bids} onClosed={onClosed} />
      )}
    </WeekControlsContext>
  );
}

export function useWeekControls() {
  const value = useContext(WeekControlsContext);
  if (!value) throw new Error("useWeekControls needs WeekControls above it.");
  return value;
}

/** What can be done about the close of the week on show. */
export function WeekLinks() {
  const { week, controls, ask } = useWeekControls();
  if (week.state !== "open") return null;

  return (
    <div className="flex gap-8 text-sm md:justify-end">
      <LinkButton onClick={() => ask({ kind: "change" })}>
        Change<span className="sr-only"> when week {week.number} closes</span>
      </LinkButton>
      {controls.closesNext && (
        <LinkButton onClick={() => ask({ kind: "close" })}>Close now</LinkButton>
      )}
    </div>
  );
}

/** Opens a dialog, and looks like a text link. */
function LinkButton({ onClick, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      className={cn(textLinkClass(), "cursor-pointer")}
      onClick={(event) => {
        // Safari doesn't focus a button it clicks, and the dialog gives the focus
        // back to what had it.
        event.currentTarget.focus();
        onClick?.(event);
      }}
      {...props}
    />
  );
}
