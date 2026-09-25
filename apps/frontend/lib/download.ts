/**
 * Hand text to the browser as a download. The format is the server's business;
 * this is the half that deletes cleanly once a real endpoint serves the file.
 */
export function downloadText(text: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
