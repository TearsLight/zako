/** A superseded animation is an expected cancellation during rapid navigation. */
export function prepareViewTransitions() {
  const start = document.startViewTransition;
  if (typeof start !== "function") return;
  document.startViewTransition = function (
    ...args: Parameters<Document["startViewTransition"]>
  ) {
    const transition = start.apply(this, args);
    void transition.ready.catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        console.error("Page transition could not start:", error);
    });
    return transition;
  };
}
