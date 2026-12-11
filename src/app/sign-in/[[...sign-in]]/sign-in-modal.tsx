"use client";

import { useClerk } from "@clerk/nextjs";
import { useEffect } from "react";

// auth.protect()가 붙인 redirect_url이 같은 출처일 때만 그 경로로 돌아간다.
function getRedirectPath(): string {
  const value = new URLSearchParams(window.location.search).get("redirect_url");
  if (!value) return "/";
  try {
    const url = new URL(value, window.location.origin);
    if (url.origin !== window.location.origin) return "/";
    if (url.pathname.startsWith("/sign-in")) return "/";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/";
  }
}

export function SignInModal() {
  const clerk = useClerk();

  // 접속하자마자 로그인 모달을 연다. 모달을 닫으면 아래 버튼으로 다시 연다.
  useEffect(() => {
    clerk.openSignIn({ forceRedirectUrl: getRedirectPath() });
  }, [clerk]);

  return (
    <button
      type="button"
      onClick={() => clerk.openSignIn({ forceRedirectUrl: getRedirectPath() })}
      className="rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background transition-opacity hover:opacity-80"
    >
      로그인
    </button>
  );
}
