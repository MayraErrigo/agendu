import { ImageResponse } from "next/og";

// Ícono para cuando alguien agrega Agendu a la pantalla de inicio del iPhone (180 × 180).
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#F7F6F2",
        }}
      >
        <svg width="150" height="150" viewBox="0 0 120 120" fill="none">
          <rect x="24" y="22" width="72" height="84" rx="14" fill="#3E6B62" />
          <g stroke="#1F2A2E" strokeWidth="7" strokeLinecap="round">
            <path d="M44 12 V30" />
            <path d="M60 12 V30" />
            <path d="M76 12 V30" />
          </g>
          <g stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M40 56 L60 44 L80 56" />
            <path d="M47 63 V84" />
            <path d="M60 63 V84" />
            <path d="M73 63 V84" />
            <path d="M42 92 H78" />
          </g>
        </svg>
      </div>
    ),
    size
  );
}