/**
 * The subject a name from a timetable photo means, for example "CN" or "Comp. Networks" for "Computer
 * Networks". Tries the safest match first and answers undefined when nothing is close.
 */
export function matchSubject<S extends { name: string }>(name: string, subjects: S[]): S | undefined {
  const wanted = name.toLowerCase().trim();
  if (!wanted) return undefined;
  const words = (text: string) => text.toLowerCase().split(/\s+/).filter(Boolean);
  const initials = (text: string) => words(text).map((word) => word[0]).join("");
  // Share of words that begin alike, so that "Data Struct" finds "Data Structures".
  const alike = (text: string) => {
    const [a, b] = [words(text), words(wanted)];
    const same = a.filter((word) => b.some((other) =>
      word === other || (Math.min(word.length, other.length) > 2 && (word.startsWith(other) || other.startsWith(word)))));
    return same.length / Math.max(a.length, b.length);
  };
  return subjects.find((subject) => subject.name.toLowerCase().trim() === wanted)
    ?? subjects.find((subject) => words(subject.name).length > 1 && initials(subject.name) === wanted)
    ?? subjects.find((subject) => wanted.length > 2 && subject.name.toLowerCase().startsWith(wanted))
    ?? subjects.find((subject) => alike(subject.name) > 0.7);
}
