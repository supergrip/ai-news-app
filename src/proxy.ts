import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isPublicRoute = createRouteMatcher(["/sign-in(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  if (isPublicRoute(req)) {
    // 이미 로그인했으면 로그인 화면 대신 홈으로 보낸다.
    const { userId } = await auth();
    if (userId) return NextResponse.redirect(new URL("/", req.url));
    return;
  }
  await auth.protect();
});

export const config = {
  matcher: [
    // Next.js 내부 경로와 정적 파일은 건너뛴다(검색 파라미터에 있으면 제외하지 않음).
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // API 경로는 항상 실행한다.
    "/(api|trpc)(.*)",
  ],
};
