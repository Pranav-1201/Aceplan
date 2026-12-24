/** Saves text as a file on the student's device. */
export function downloadText(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // The browser has taken over the file by then.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
