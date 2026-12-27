import type { SubmitEvent } from "react";

/**
 * Reads the form without `action`: React clears the fields after an action, so a wrong password
 * would also throw away everything else the cashier typed.
 */
export const onSubmit =
  (handle: (data: FormData) => void) => (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    handle(new FormData(event.currentTarget));
  };
