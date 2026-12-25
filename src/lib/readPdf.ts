// The build for older browsers; the other one needs functions that many phones do not have yet.
import { GlobalWorkerOptions, getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import worker from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = worker;

/** The text of each page. Loaded by readFile.ts. */
export async function readPdf(data: ArrayBuffer): Promise<string[]> {
  const task = getDocument({ data });
  try {
    const document = await task.promise;
    const pages: string[] = [];
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number);
      const { items } = await page.getTextContent();
      pages.push(items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")).join("").trim());
      page.cleanup();
    }
    return pages;
  } finally {
    await task.destroy();
  }
}
