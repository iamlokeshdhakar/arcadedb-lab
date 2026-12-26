/** The last part whose heading has reached the top of the window. */
export function currentPart<Part extends { id: string }>(parts: Part[]): Part | undefined {
  const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
  if (atEnd && window.scrollY > 0) return parts.at(-1);
  return parts
    .filter(({ id }) => {
      const top = document.getElementById(id)?.getBoundingClientRect().top;
      return top !== undefined && top < 140;
    })
    .at(-1);
}
