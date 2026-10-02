/** @jsxImportSource react */

import React from "react";

const ListItem = ({ children }: { children: React.ReactNode }) => (
  <li className="pl-1">{children}</li>
);

export const HelpText = React.memo(function HelpText() {
  // TODO: human review of the English help copy.
  return (
    <details className="getting-started">
      <summary>Getting Started</summary>
          <ul className="mt-3 space-y-1 text-sm list(disc inside) sm:text-base">
            <ListItem>Work for any duration you choose</ListItem>
            <ListItem>Earn break time equal to work time × break fraction</ListItem>
            <ListItem>Unused break time is saved for later</ListItem>
            <ListItem>Use "Away" for necessary interruptions; it preserves saved break time</ListItem>
            <ListItem>Use "Take Break" for discretionary rest; it consumes saved time</ListItem>
            <ListItem>Off Duty stops the active work period and preserves the Break Wallet, including debt. Returning starts Work within the same timer session.</ListItem>
            <ListItem>The Break Wallet is saved break time. A negative balance is debt; Work earns time toward repaying it.</ListItem>
            <ListItem>The Work:Break ratio sets the break fraction: 3:1 earns one minute of Break for every three minutes of Work.</ListItem>
            <ListItem>Reset Session saves the current session to history and clears its timer totals and Break Wallet. The next Work start establishes the next session. Lifetime totals remain in history.</ListItem>
          </ul>
    </details>
  );
});


