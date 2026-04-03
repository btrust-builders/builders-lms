import type { CSSProperties } from "react";
import { NEXT_PUBLIC_API_PUBLIC_URL } from "@/lib/constants";

const buttonStyle: CSSProperties = {
  display: "block",
  padding: "8px 24px",
  textAlign: "center",
  textDecoration: "none",
  border: "1px solid #ccc",
  borderRadius: 4,
  color: "#333",
};

export function SocialLoginButtons() {
  return (
    <div style={{ marginBottom: 24 }}>
      <div
        style={{ display: "flex", flexDirection: "column", gap: 8 }}
      >
        <a href={`${NEXT_PUBLIC_API_PUBLIC_URL}/auth/oauth/google`} style={buttonStyle}>
          Continue with Google
        </a>
        <a href={`${NEXT_PUBLIC_API_PUBLIC_URL}/auth/oauth/github`} style={buttonStyle}>
          Continue with GitHub
        </a>
        <a href={`${NEXT_PUBLIC_API_PUBLIC_URL}/auth/oauth/discord`} style={buttonStyle}>
          Continue with Discord
        </a>
      </div>
      <p style={{ textAlign: "center", color: "#666", marginTop: 16 }}>
        Or with email
      </p>
    </div>
  );
}
