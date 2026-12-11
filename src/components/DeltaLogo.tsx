import React from "react";

interface DeltaLogoProps {
  size?: number;
  variant?: "brand" | "dark";
}

export default function DeltaLogo({ size = 24, variant = "brand" }: DeltaLogoProps) {
  const stroke = variant === "dark" ? "#5FD3AE" : "#635BFF";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 34 34"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M17 4 L31 29 H3 Z"
        stroke={stroke}
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  );
}
