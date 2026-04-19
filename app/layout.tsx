import type { Metadata, Viewport } from "next";
import { AuthProvider } from "./AuthContext";
import "./globals.css";
import TopNav from "./TopNav";
import RateLimitToast from "./RateLimitToast";

export const metadata: Metadata = {
  title: "Afterwatch",
  description: "Afterwatch – react to what you watch",
  icons: { icon: "/favicon.ico" },
  openGraph: {
    title: "Afterwatch",
    description: "Afterwatch – react to what you watch",
    url: "https://www.afterwatch.net",
    siteName: "Afterwatch",
    images: [{ url: "https://www.afterwatch.net/og-image.png", width: 1200, height: 600 }],
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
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
          overflowX: "hidden",
        }}
      >
        <AuthProvider>
          <TopNav />
          <RateLimitToast />
          {children}
        </AuthProvider>
      </body>

    </html>
  );
}
