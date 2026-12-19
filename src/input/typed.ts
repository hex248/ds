/**
 * Calls `action` when `word` is typed anywhere on the page, outside text
 * fields: its letters in a row, with nothing else typed between them.
 */
export function onTypedWord(word: string, action: () => void) {
  let typed = "";
  window.addEventListener("keydown", (event) => {
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    if ((event.target as HTMLElement | null)?.closest("input, textarea, select")) return;
    // shift and the like aren't typing
    if (event.key.length !== 1) return;
    typed = (typed + event.key.toLowerCase()).slice(-word.length);
    if (typed !== word) return;
    typed = "";
    action();
  });
}
