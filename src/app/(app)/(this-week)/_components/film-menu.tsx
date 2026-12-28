"use client";

import { CalendarArrowUpIcon, EllipsisIcon, Trash2Icon } from "lucide-react";

import { MENU_ITEM } from "../../_components/name-menu";
import { useWeekControls } from "./week-controls";
import { type Film, filmMenuId } from "./week-dialogs";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/**
 * What the commissioner can do with one film, on the line of its title. It sits
 * inside the bid form, so an item only asks: the dialogs are WeekControls'.
 */
export function FilmMenu({ film }: { film: Film }) {
  const { week, controls, ask } = useWeekControls();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        id={filmMenuId(film)}
        aria-label={`Options for ${film.title}`}
        render={
          // Takes up one line of the title, and its dots end where the row does. They
          // keep their colour when the bid beside them is wrong.
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="-my-3 -mr-3 w-12 px-0! text-foreground"
          />
        }
      >
        <EllipsisIcon aria-hidden className="size-5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-auto rounded-2xl">
        {week.state === "open" && controls.otherOpen.length > 0 && (
          <DropdownMenuItem className={MENU_ITEM} onClick={() => ask({ kind: "move", film })}>
            <CalendarArrowUpIcon aria-hidden />
            Move to another week
          </DropdownMenuItem>
        )}
        <DropdownMenuItem className={MENU_ITEM} onClick={() => ask({ kind: "remove", film })}>
          <Trash2Icon aria-hidden />
          Remove
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
