/** The last part whose heading is near the top of the window. The next heading is always further down than that. */
export function currentPart<Part extends { id: string }>(parts: Part[]): Part | undefined {
  const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
  if (atEnd && window.scrollY > 0) return parts.at(-1);
  return parts
    .filter(({ id }) => {
      const top = document.getElementById(id)?.getBoundingClientRect().top;
      return top !== undefined && top < 240;
    })
    .at(-1);
}
