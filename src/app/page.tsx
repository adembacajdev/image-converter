"use client";
import { ImageConverter } from "@/components/image-converter";
import { ThemeToggle } from "@/components/theme-toggle";
import { useTheme } from "@/hooks/use-theme";
import Image from "next/image";

export default function Home() {
  /** Hooks */
  const theme = useTheme();

  /** Constants */
  const image = theme === "dark"
    ? require("@/assets/white-transparent-logo.png")
    : require("@/assets/transparent-logo.png");

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Image
            src={image}
            alt="Logo"
            className="w-[150px] h-[60px] object-fit"
          />
          <ThemeToggle />
        </div>
      </header>
      <main className="flex-grow container mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <ImageConverter />
      </main>
      <footer className="text-center py-6 text-sm text-muted-foreground">
        <p>All conversions happen in your browser. No data is uploaded.</p>
      </footer>
    </div>
  );
}
