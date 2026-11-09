import { useRef, useState } from "react";

const CloudIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
    <path d="M12 16V4m0 0L8 8m4-4 4 4" /><path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
  </svg>
);

export default function Dropzone({
  accept,
  label,
  hint,
  loading,
  onFile,
  compact = false,
}: {
  accept: string;
  label: string;
  hint: string;
  loading: boolean;
  onFile: (f: File) => void;
  compact?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  return (
    <div
      className={`dropzone ${drag ? "dragging" : ""}`}
      style={compact ? { padding: "14px 12px", gap: 5 } : undefined}
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        const f = e.dataTransfer.files?.[0];
        if (f) onFile(f);
      }}
      onClick={() => ref.current?.click()}
    >
      <CloudIcon />
      <strong style={compact ? { fontSize: 10.5 } : undefined}>
        {loading ? "Importing…" : label}
      </strong>
      <span style={compact ? { fontSize: 8.5 } : undefined}>{hint}</span>
      <input
        ref={ref}
        type="file"
        accept={accept}
        style={{ display: "none" }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}
