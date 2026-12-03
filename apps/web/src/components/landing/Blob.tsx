import type { CSSProperties } from "react";

type BlobProps = {
  className?: string;
  color: string;
  speed: number;
  style: CSSProperties;
};

export function Blob({ className, color, speed, style }: BlobProps) {
  return (
    <span
      aria-hidden="true"
      className={className ? `blob ${className}` : "blob"}
      data-speed={speed}
      style={{ background: color, ...style }}
    />
  );
}
