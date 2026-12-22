import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "School Nurse App",
  description: "Log visits, check back on people and print reports.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
