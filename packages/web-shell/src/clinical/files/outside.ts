// What the browser shows of a patient's file in a tab of its own, because it draws no PDF inside a page.
// The tab holds no word of ours, so it is closed from here when the device goes to a patient (the audit
// of B-02; spec B-02c criterion 6). Imports nothing.

const opened = new Set<Window>();

/** `url`: of bytes this page holds. */
export function openOutside(url: string): void {
  const tab = window.open(url, '_blank');
  // Null: the browser opened none, or keeps it to itself.
  if (tab === null) return;
  // A link inside the file is not to lead this page anywhere (`noopener`, which would hide the tab).
  tab.opener = null;
  opened.add(tab);
}

/** Every one that this page opened and that still stands. */
export function closeOutside(): void {
  for (const tab of opened) tab.close();
  opened.clear();
}
