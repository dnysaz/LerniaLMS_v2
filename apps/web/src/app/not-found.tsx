import Link from "next/link";

import { Icon } from "@/components/ui/Icon";

export default function NotFound() {
  return (
    <main className="band b-hero flex min-h-dvh items-center justify-center px-6">
      <div className="wrap max-w-md text-center">
        <span className="ico mx-auto">
          <Icon name="file" />
        </span>
        <p className="f mt-6 text-6xl font-extrabold">404</p>
        <h1 className="f mt-2 text-2xl font-bold">Page not found</h1>
        <p className="mt-3 text-mute">
          The link may be wrong or the page has moved.
        </p>
        <Link href="/" className="btn btn-p mt-6">
          Back to home <Icon name="arrow" className="h-5 w-5" />
        </Link>
      </div>
    </main>
  );
}
