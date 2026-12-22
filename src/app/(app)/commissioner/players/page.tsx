import type { Metadata } from "next";

import { AddPlayerForm, EditPlayerForm, HandOverForm } from "../_components/player-forms";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { signedInUserIds } from "@/lib/auth-users";
import { requireCommissioner } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Players | The Movie Pool" };

export default async function PlayersPage() {
  const { supabase, player: me } = await requireCommissioner();
  const { data: players, error } = await supabase
    .from("players")
    .select("id, user_id, email, display_name, is_commissioner")
    .order("display_name")
    .order("id");
  if (error) throw error;
  const signedIn = await signedInUserIds(createAdminClient());
  const hasSignedIn = (userId: string | null) => userId !== null && signedIn.has(userId);

  // A mistyped email never signs in, so the role can't go to one.
  const candidates = players.filter(({ id, user_id }) => id !== me.id && hasSignedIn(user_id));

  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Players</h1>
        <p className="text-sm text-muted-foreground">
          Everyone here can sign in and plays every season. Someone added mid-season
          starts with the full bankroll.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Add a player</h2>
          </CardTitle>
          <CardDescription>
            They can sign in with this email straight away. No email is sent.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AddPlayerForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Player list</h2>
          </CardTitle>
          <CardDescription>
            A new email is where they sign in from then on. Once someone has signed in,
            only the project owner can change their email.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="-my-4 divide-y">
            {players.map((player) => (
              <li key={player.id} className="flex flex-col gap-3 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-medium wrap-anywhere">{player.display_name}</h3>
                  {player.id === me.id && <Badge variant="outline">You</Badge>}
                  {player.is_commissioner && <Badge variant="secondary">Commissioner</Badge>}
                </div>
                <EditPlayerForm
                  // A fresh form once a save comes back, showing what was stored.
                  key={`${player.display_name}\n${player.email}`}
                  player={{ id: player.id, name: player.display_name, email: player.email }}
                  emailLocked={hasSignedIn(player.user_id)}
                />
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Hand over commissioner</h2>
          </CardTitle>
          <CardDescription>
            The league always has one commissioner, who also plays.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {candidates.length > 0 ? (
            <HandOverForm
              players={candidates.map(({ id, display_name }) => ({ id, name: display_name }))}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Nobody else has signed in yet. The role can go only to someone who has.
            </p>
          )}
        </CardContent>
      </Card>
    </>
  );
}
