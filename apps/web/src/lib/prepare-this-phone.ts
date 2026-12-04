import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";

import { installShell, keepStorage } from "./install";
import { keepThisBuild } from "./keep-the-build";

/**
 * Makes the phone one that opens with no signal: the worker that answers for the farm, the browser's word not to clear what
 * is kept here, and this build's shed screens. Asked once there is somebody to keep them for — a person signed in, or a Shed
 * Phone set up, which may be put on its shelf before anybody has entered a PIN on it.
 */
export const usePrepareThisPhone = (wanted: boolean) => {
  const router = useRouter();
  useEffect(() => {
    if (!wanted) {
      return;
    }
    const prepare = async () => {
      await installShell();
      await keepStorage();
      // The shed's screens kept on the phone for this build, and older builds' files let go.
      await keepThisBuild(router.ssr?.manifest, router);
    };
    void prepare();
  }, [router, wanted]);
};
