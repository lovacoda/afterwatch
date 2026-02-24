import type { Metadata } from "next";
import { AuthProvider } from "./AuthContext";
import "./globals.css";
import TopNav from "./TopNav";

export const metadata: Metadata = {
  title: "Afterwatch",
  description: "Afterwatch – react to what you watch",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          background:
            "radial-gradient(circle at top, #141927 0, #05060a 55%, #020308 100%)",
          color: "#E5E7EB",
          fontFamily: "Inter, system-ui, sans-serif",
        }}
      >
        <AuthProvider>
          <TopNav />
          {children}
        </AuthProvider>
      </body>

    </html>
  );
}
