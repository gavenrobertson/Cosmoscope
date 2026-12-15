/** v0 only: marks a region whose real content comes in a later step. */
export function Placeholder({ name, note, className = "" }: { name: string; note?: string; className?: string }) {
  return (
    <div className={`placeholder ${className}`}>
      <span className="ph-name">[ {name} ]</span>
      {note && <span className="ph-note">{note}</span>}
    </div>
  );
}
