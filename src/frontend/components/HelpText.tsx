/** @jsxImportSource react */

import React, { useState } from "react";
import { Card } from "./Card.tsx";
import { Link } from "./Link.tsx";

const ListItem = ({ children }: { children: React.ReactNode }) => (
  <li className="pl-1">{children}</li>
);

const HELP_SEEN_KEY = "thirdtimer_help_seen";

export const HelpText = React.memo(function HelpText() {
  const [open, setOpen] = useState(() => !localStorage.getItem(HELP_SEEN_KEY));

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next === false) {
      localStorage.setItem(HELP_SEEN_KEY, "1");
    }
  };

  return (
    <Card>
      <h3
        className="text-lg font-semibold cursor-pointer select-none flex items-center gap-1"
        onClick={toggle}
      >
        <span className="text-sm">{open ? "â–¼" : "â–¶"}</span> How it works
      </h3>
      {open && (
        <>
          <ul className="mt-3 space-y-1 text-sm list(disc inside) sm:text-base">
            <ListItem>Work for any duration you choose</ListItem>
            <ListItem>Earn break time equal to work time / fraction</ListItem>
            <ListItem>Unused break time is saved for later</ListItem>
            <ListItem>Use "Away" for necessary interruptions; it preserves saved break time</ListItem>
            <ListItem>Use "Take Break" for discretionary rest; it consumes saved time</ListItem>
            <ListItem>
              See{" "}
              <Link href="https://www.lesswrong.com/posts/RWu8eZqbwgB9zaerh/third-time-a-better-way-to-work">
                this LessWrong article
              </Link>{" "}
              for more info!
            </ListItem>
          </ul>
        </>
      )}
    </Card>
  );
});


