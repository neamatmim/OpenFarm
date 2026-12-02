import { useState } from "react";

import { useRefused } from "@/lib/refused";
import { wordOf } from "@/lib/saying";

/**
 * The Idempotency Key of one save from a form: sent with every press, and kept until the farm says it is saved — so a
 * press after an answer lost on a weak signal finds the record already made, rather than making another.
 *
 * Where the farm says it was saved already with other details, whoever pressed is told so and the key is let go: the
 * next press is another save, meant as one.
 */
export const useSaveKey = () => {
  const refused = useRefused();
  const [key, setKey] = useState(() => crypto.randomUUID());
  const letGo = () => setKey(crypto.randomUUID());
  return {
    key,
    saved: letGo,
    refused: (error: unknown) => {
      if (wordOf(error) === "saved_otherwise") {
        letGo();
      }
      refused(error);
    },
  };
};
