import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function ErrorCard({ retry }: { retry: () => void }) {
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>
          <h1>Something went wrong</h1>
        </CardTitle>
        <CardDescription>
          We couldn&apos;t load this page. Try again in a minute.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button size="lg" className="w-full" onClick={() => retry()}>
          Try again
        </Button>
      </CardContent>
    </Card>
  );
}
