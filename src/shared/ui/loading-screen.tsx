import { Screen } from "./screen";

/** Shown the moment a link is tapped, until the server has the screen ready. */
export function LoadingScreen() {
  return (
    <Screen>
      <p role="status" className="flex min-h-9 items-center text-text-muted">
        Memuat...
      </p>
      <div aria-hidden className="flex flex-col gap-3 motion-safe:animate-pulse">
        <div className="h-12 rounded-md bg-border" />
        <div className="h-24 rounded-lg bg-border" />
        <div className="h-24 rounded-lg bg-border" />
        <div className="h-24 rounded-lg bg-border" />
      </div>
    </Screen>
  );
}
