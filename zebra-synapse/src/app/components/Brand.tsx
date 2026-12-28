/** Shared wordmark. The enclosing control owns navigation and its accessible name. */
export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="zs-brand">
      <img src="/favicon.svg" width="38" height="38" alt="" />
      {!compact && <span>Zebra Synapse</span>}
    </span>
  );
}
