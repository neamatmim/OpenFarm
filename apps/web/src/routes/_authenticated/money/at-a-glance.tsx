import { createFileRoute, redirect } from "@tanstack/react-router";

/** Money page's at-a-glance tab, at its own address. The page draws it with every other tab (`money/route.tsx`). The
 *  Owner's alone, as a Venture's money is: anybody else asking for it is sent to the money book. */
export const Route = createFileRoute("/_authenticated/money/at-a-glance")({
  beforeLoad: ({ context }) => {
    if (!context.me.roles.includes("owner")) {
      throw redirect({ to: "/money" });
    }
  },
});
