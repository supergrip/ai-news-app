This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## 로그인 (Clerk)

1. [Clerk 대시보드](https://dashboard.clerk.com)에서 애플리케이션을 만들고 키를 `.env.local`의 `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`에 넣는다. `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in`도 함께 둔다.
2. 1인용 앱이므로 Clerk 대시보드 → **Configure → Restrictions**에서 Sign-up을 비활성화하거나, Allowlist에 본인 이메일만 추가한다.

로그인하지 않은 상태로 접속하면 `/sign-in`으로 이동하고 로그인 모달이 바로 열린다. 로그인하면 원래 가려던 페이지로 돌아간다.
