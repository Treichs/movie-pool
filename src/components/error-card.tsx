import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function ErrorCard({ retry }: { retry: () => void }) {
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>
          <h1>This page didn&apos;t load</h1>
        </CardTitle>
        <CardDescription>Try again in a minute.</CardDescription>
      </CardHeader>
      <CardContent>
        <Button className="w-full" onClick={() => retry()}>
          Try again
        </Button>
      </CardContent>
    </Card>
  );
}
