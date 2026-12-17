import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AreaGuard } from "@/components/auth/AreaGuard";

// Signed-in areas only: keep them out of search indexes. Individual pages
// receive this robots value unless they define their own metadata robots.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function PrivateLayout({ children }: { children: ReactNode }) {
  return <AreaGuard role="SUPERADMIN">{children}</AreaGuard>;
}
