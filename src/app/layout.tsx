import type { Metadata } from "next";
import { Suspense } from "react";
import { ClerkProvider, Show, UserButton } from "@clerk/nextjs";
import { koKR } from "@clerk/localizations";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AI 뉴스 수집기",
  description: "AI 뉴스를 모아 한국어로 요약하고 노션에 저장합니다.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ClerkProvider localization={koKR}>
          {/* Show는 요청의 인증 정보를 읽으므로 Suspense 안에 둔다(cacheComponents). */}
          <Suspense fallback={null}>
            <Show when="signed-in">
              <header className="flex items-center justify-between border-b border-black/[.08] px-4 py-3 dark:border-white/[.145]">
                <span className="font-semibold">AI 뉴스 수집기</span>
                <UserButton />
              </header>
            </Show>
          </Suspense>
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
