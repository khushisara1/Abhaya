import React from "react";

interface SkeletonProps {
  className?: string;
  label?: string;
}

/**
 * Accessible skeleton loader primitive following docs/design.md Section 6.
 */
export function Skeleton({ className = "h-4 w-full", label = "Loading content" }: SkeletonProps) {
  return (
    <div
      role="status"
      aria-label={label}
      className={`abhaya-skeleton ${className}`}
    />
  );
}
