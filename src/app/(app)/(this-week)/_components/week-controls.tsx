"use client";

import {
  type ComponentProps,
  createContext,
  type ReactNode,
  useContext,
  useState,
} from "react";

import type { FilmScore } from "./score-input";
import {
  ChangeDialog,
  CloseDialog,
  type Film,
  MoveDialog,
  type OwnBids,
  RemoveDialog,
} from "./week-dialogs";
import { textLinkClass } from "@/components/text-link";
import type { WeekState } from "@/lib/game/week";
import type { Controls } from "@/lib/game/week-controls";
import { cn } from "@/lib/utils";
import type { Week } from "@/lib/week";

type Question =
  | { kind: "change" }
  | { kind: "close" }
  // The film as it was when asked about: it can leave the page before the dialog does.
  | { kind: "move" | "remove"; film: Film };

type Shown = {
  week: Week & { state: WeekState };
  controls: Controls;
  bids: OwnBids;
  scores: {
    /** Where the ones typed but not saved are kept. */
    draftKey: string;
    previewsCounted: boolean;
    /** The week's films that aren't removed, with what is saved for each. */
    films: FilmScore[];
  };
};

const WeekControlsContext = createContext<
  | (Shown & {
      ask: (question: Question | null) => void;
      /** Whether the week's panel, the one under its title, is open. */
      panelOpen: boolean;
      setPanelOpen: (open: boolean) => void;
    })
  | null
>(null);

/**
 * What the commissioner can do to the week on show. The dialogs sit here, outside
 * `children`: a form inside the bid form, even through a portal, would save the
 * bids along with its own answer.
 */
export function WeekControls({ children, ...shown }: Shown & { children: ReactNode }) {
  const { week, controls, bids } = shown;
  const [question, ask] = useState<Question | null>(null);
  // The browser's Back button can put another week under an open question.
  const [askedOn, setAskedOn] = useState(week.id);
  if (askedOn !== week.id) {
    setAskedOn(week.id);
    ask(null);
  }
  const onClosed = () => ask(null);

  // One choice per week and state: a closed week's panel isn't the one left open before.
  const panel = `${week.id} ${week.state}`;
  const [panels, setPanels] = useState<Record<string, boolean>>({});
  // Taken once, when the open week is first shown. Read from the films each time,
  // it would close the panel after the first "Add".
  if (week.state === "open" && !(panel in panels)) {
    setPanels({ ...panels, [panel]: bids.filmIds.length === 0 });
  }
  // A closed week's opens by itself once scores are due, until someone chooses.
  const panelOpen = panels[panel] ?? controls.scoresDue;
  const setPanelOpen = (open: boolean) => setPanels((now) => ({ ...now, [panel]: open }));

  return (
    <WeekControlsContext value={{ ...shown, ask, panelOpen, setPanelOpen }}>
      {children}
      {question?.kind === "change" && <ChangeDialog week={week} onClosed={onClosed} />}
      {question?.kind === "close" && (
        <CloseDialog week={week} bids={bids} onClosed={onClosed} />
      )}
      {question?.kind === "move" && (
        <MoveDialog
          week={week}
          film={question.film}
          weeks={controls.otherOpen}
          onClosed={onClosed}
        />
      )}
      {question?.kind === "remove" && (
        <RemoveDialog week={week} film={question.film} onClosed={onClosed} />
      )}
    </WeekControlsContext>
  );
}

export function useWeekControls() {
  const value = useContext(WeekControlsContext);
  if (!value) throw new Error("useWeekControls needs WeekControls above it.");
  return value;
}

/** What can be done about the week on show: when it closes, then its scores. */
export function WeekLinks() {
  const { week, controls, scores, ask, panelOpen, setPanelOpen } = useWeekControls();
  if (week.state === "closed" && scores.films.length === 0) return null;

  return (
    <div className="flex gap-8 text-sm md:justify-end">
      {week.state === "closed" ? (
        <LinkButton
          id="score-link"
          aria-expanded={panelOpen}
          onClick={() => setPanelOpen(!panelOpen)}
        >
          {scores.films.every((film) => film.tomatometer !== null) ? "Edit" : "Enter"} scores
        </LinkButton>
      ) : (
        <LinkButton
          id="change-close"
          aria-haspopup="dialog"
          onClick={() => ask({ kind: "change" })}
        >
          Change<span className="sr-only"> when week {week.number} closes</span>
        </LinkButton>
      )}
      {controls.closesNext && (
        <LinkButton
          id="close-now"
          aria-haspopup="dialog"
          onClick={() => ask({ kind: "close" })}
        >
          Close now
        </LinkButton>
      )}
    </div>
  );
}

/** Looks like a text link. */
function LinkButton(props: ComponentProps<"button">) {
  return (
    <button type="button" className={cn(textLinkClass(), "cursor-pointer")} {...props} />
  );
}
