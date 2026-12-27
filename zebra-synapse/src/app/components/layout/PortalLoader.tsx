export function PortalLoader() {
  return (
    <div className="grid min-h-[70dvh] place-content-center justify-items-center gap-4 text-sm text-muted-foreground" role="status">
      <img src="/favicon.svg" width="42" height="42" alt="" className="motion-safe:animate-pulse" />
      Loading...
    </div>
  );
}
