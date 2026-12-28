import { flushSync } from "react-dom";

export interface GeneratedPdfResult {
  blob: Blob;
  url: string;
  filename: string;
}

/**
 * Detects whether the app is currently embedded in an iframe (e.g., AI Studio preview).
 */
export function isInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

/**
 * Formats a Thai Buddhist Era timestamp for printed/exported reports.
 */
export function formatThaiPrintTimestamp(date = new Date()): string {
  try {
    return date.toLocaleString("th-TH", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return date.toLocaleString();
  }
}

export function sanitizePdfFilename(raw: string): string {
  return raw
    .replace(/[\\/:*?"<>|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Triggers native browser Print dialog synchronously inside the user click gesture
 * so browsers do not drop transient user activation.
 */
export function triggerModalPrint(
  pdfTitle: string,
  onStart: () => void,
  onDone: () => void
): () => void {
  const originalTitle = document.title;
  const cleanTitle = sanitizePdfFilename(pdfTitle);
  let cleaned = false;
  let focusTimerId = 0;

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    document.body.classList.remove("printing-modal");
    document.title = originalTitle;
    window.removeEventListener("afterprint", cleanup);
    window.removeEventListener("focus", handleFocus);
    if (focusTimerId) window.clearTimeout(focusTimerId);
    onDone();
  };

  const handleFocus = () => {
    focusTimerId = window.setTimeout(() => {
      const isInPrintMode = window.matchMedia?.("print").matches ?? false;
      if (!cleaned && !isInPrintMode) {
        cleanup();
      }
    }, 500);
  };

  flushSync(() => {
    onStart();
  });
  document.body.classList.add("printing-modal");
  if (cleanTitle) {
    document.title = cleanTitle;
  }

  window.addEventListener("afterprint", cleanup, { once: true });
  window.addEventListener("focus", handleFocus, { once: true });

  try {
    window.print();
  } catch {
    cleanup();
    return cleanup;
  }

  focusTimerId = window.setTimeout(() => {
    const isInPrintMode = window.matchMedia?.("print").matches ?? false;
    if (!cleaned && !isInPrintMode) {
      cleanup();
    }
  }, 1500);

  return cleanup;
}

/**
 * Finds a clean horizontal blank gap between text lines near `targetY`.
 * Works on ANY background color (white, cream, pink, slate) and ignores side borders.
 */
function findSafeSliceY(
  ctx: CanvasRenderingContext2D,
  width: number,
  targetY: number,
  minY: number
): number {
  const searchTop = Math.max(minY, Math.floor(targetY - 180));
  const searchBottom = Math.floor(targetY);
  if (searchBottom <= searchTop) return Math.floor(targetY);

  const startX = Math.floor(width * 0.08);
  const endX = Math.floor(width * 0.92);
  const sampleWidth = Math.max(1, endX - startX);
  const height = searchBottom - searchTop;
  const imgData = ctx.getImageData(startX, searchTop, sampleWidth, height).data;

  // Walk upwards from targetY and score each row by pixel deviation from its own median/mode background color
  const stepX = Math.max(1, Math.floor(sampleWidth / 160));
  let bestRow = -1;
  let bestScore = Infinity;

  for (let row = height - 1; row >= 0; row--) {
    const rowOffset = row * sampleWidth * 4;
    // Use the leftmost sampled interior pixel (typically card background padding) as baseline
    const baseR = imgData[rowOffset];
    const baseG = imgData[rowOffset + 1];
    const baseB = imgData[rowOffset + 2];

    let maxDiff = 0;
    let diffCount = 0;
    for (let x = 0; x < sampleWidth; x += stepX) {
      const idx = rowOffset + x * 4;
      const diff =
        Math.abs(imgData[idx] - baseR) +
        Math.abs(imgData[idx + 1] - baseG) +
        Math.abs(imgData[idx + 2] - baseB);
      if (diff > maxDiff) maxDiff = diff;
      if (diff > 18) diffCount++;
    }

    // Found a completely clean uniform gap between lines of text!
    if (diffCount === 0 && maxDiff <= 18) {
      return searchTop + row;
    }

    // Track cleanest fallback row
    const score = diffCount * 100 + maxDiff;
    if (score < bestScore) {
      bestScore = score;
      bestRow = row;
    }
  }

  return bestRow >= 0 ? searchTop + bestRow : Math.floor(targetY);
}

/**
 * Generates a crisp multi-page A4 PDF Blob using atomic DOM blocks so Thai text is
 * never sliced across pages and section headers never orphan at the bottom of a page.
 */
export async function buildModalPdf(
  sourceCard: HTMLElement,
  pdfTitle: string
): Promise<GeneratedPdfResult> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas-pro"),
    import("jspdf"),
  ]);

  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const CAPTURE_WIDTH = 794; // exact A4 width at 96dpi
  const sandbox = document.createElement("div");
  sandbox.style.position = "fixed";
  sandbox.style.left = "-10000px";
  sandbox.style.top = "0";
  sandbox.style.width = `${CAPTURE_WIDTH}px`;
  sandbox.style.background = "#ffffff";
  sandbox.style.zIndex = "-1";
  sandbox.style.pointerEvents = "none";

  const clone = sourceCard.cloneNode(true) as HTMLElement;
  clone.style.width = `${CAPTURE_WIDTH}px`;
  clone.style.maxWidth = `${CAPTURE_WIDTH}px`;
  clone.style.maxHeight = "none";
  clone.style.height = "auto";
  clone.style.overflow = "visible";
  clone.style.borderRadius = "0";
  clone.style.boxShadow = "none";
  clone.style.border = "none";
  clone.style.display = "block";
  clone.style.background = "#ffffff";

  // Remove interactive/non-print controls inside clone
  clone.querySelectorAll(".no-print").forEach((el) => el.remove());

  // Reveal print-only official metadata banner
  clone.querySelectorAll("[data-pdf-banner]").forEach((el) => {
    const htmlEl = el as HTMLElement;
    htmlEl.classList.remove("hidden");
    htmlEl.style.display = "flex";
    htmlEl.style.alignItems = "center";
    htmlEl.style.justifyContent = "space-between";
  });

  // Expand scroll containers and prevent clipping on rounded cards
  clone.querySelectorAll(".modal-print-scroll").forEach((el) => {
    const htmlEl = el as HTMLElement;
    htmlEl.style.overflow = "visible";
    htmlEl.style.maxHeight = "none";
    htmlEl.style.height = "auto";
    htmlEl.style.padding = "12px 16px";
  });

  clone
    .querySelectorAll(".overflow-hidden, .overflow-x-auto, .overflow-y-auto")
    .forEach((el) => {
      const htmlEl = el as HTMLElement;
      htmlEl.style.overflow = "visible";
    });

  // Prevent truncation of Thai titles/subtitles in PDF output
  clone.querySelectorAll(".truncate, .line-clamp-2").forEach((el) => {
    const htmlEl = el as HTMLElement;
    htmlEl.classList.remove("truncate", "line-clamp-2");
    htmlEl.style.whiteSpace = "normal";
    htmlEl.style.overflow = "visible";
  });

  sandbox.appendChild(clone);
  document.body.appendChild(sandbox);

  try {
    // Allow layout and web fonts to settle before measuring & capturing
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    );

    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
      compress: true,
    });

    const pageWidth = pdf.internal.pageSize.getWidth(); // 210mm
    const pageHeight = pdf.internal.pageSize.getHeight(); // 297mm
    const marginX = 11;
    const marginTop = 10;
    const marginBottom = 14;
    const fullContentWidthMm = pageWidth - marginX * 2; // 188mm
    const maxContentHeightMm = pageHeight - marginTop - marginBottom; // 273mm
    const mmPerCssPx = fullContentWidthMm / CAPTURE_WIDTH;

    const cloneRect = clone.getBoundingClientRect();
    const blockNodes = Array.from(
      clone.querySelectorAll<HTMLElement>("[data-pdf-block]")
    );
    const targets: HTMLElement[] = blockNodes.length > 0 ? blockNodes : [clone];

    let cursorY = marginTop;

    for (let i = 0; i < targets.length; i++) {
      const block = targets[i];
      const rect = block.getBoundingClientRect();
      if (rect.height < 2 || rect.width < 2) continue;

      const blockType = block.dataset.pdfBlock || "";
      const gapBeforeMm = Number(block.dataset.pdfGapBefore || "0");
      const gapAfterMm =
        block.dataset.pdfGapAfter !== undefined
          ? Number(block.dataset.pdfGapAfter)
          : blockType === "header" || blockType === "banner"
            ? 0
            : blockType === "sub-head" || blockType === "coop-head"
              ? 1.5
              : 2.8;

      if (cursorY > marginTop && gapBeforeMm > 0) {
        cursorY += gapBeforeMm;
      }

      // Preserve exact horizontal indentation relative to the cloned modal card
      const relLeftPx = Math.max(0, rect.left - cloneRect.left);
      const xMm = marginX + relLeftPx * mmPerCssPx;
      const wMm = Math.min(
        fullContentWidthMm - relLeftPx * mmPerCssPx,
        rect.width * mmPerCssPx
      );

      const canvas = await html2canvas(block, {
        scale: 2,
        backgroundColor: "#ffffff",
        useCORS: true,
        logging: false,
        windowWidth: CAPTURE_WIDTH,
      });

      const pxPerMm = canvas.width / wMm;
      const blockHeightMm = canvas.height / pxPerMm;

      // Orphan protection: keep headers attached to their following content block
      const keepNext =
        block.dataset.pdfKeepNext === "true" ||
        blockType === "heading" ||
        blockType === "coop-head" ||
        blockType === "sub-head";
      if (keepNext && cursorY > marginTop) {
        const reserveMm = Number(
          block.dataset.pdfReserve ||
            (blockType === "coop-head"
              ? "42"
              : blockType === "heading"
                ? "34"
                : "28")
        );
        if (cursorY + blockHeightMm + reserveMm > pageHeight - marginBottom) {
          pdf.addPage();
          cursorY = marginTop;
        }
      }

      // Fits cleanly on a single A4 page — keep completely intact!
      if (blockHeightMm <= maxContentHeightMm) {
        if (
          cursorY > marginTop &&
          cursorY + blockHeightMm > pageHeight - marginBottom
        ) {
          pdf.addPage();
          cursorY = marginTop;
        }
        const imgData = canvas.toDataURL("image/jpeg", 0.93);
        pdf.addImage(imgData, "JPEG", xMm, cursorY, wMm, blockHeightMm);
        cursorY += blockHeightMm + gapAfterMm;
      } else {
        // Rare single block taller than an entire A4 page — split cleanly on uniform blank rows
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        let sourceY = 0;
        while (sourceY < canvas.height) {
          const remainingMm = pageHeight - marginBottom - cursorY;
          if (remainingMm < 30 && cursorY > marginTop) {
            pdf.addPage();
            cursorY = marginTop;
            continue;
          }
          const sliceMaxPx = Math.floor(
            (pageHeight - marginBottom - cursorY) * pxPerMm
          );
          let nextY = Math.min(canvas.height, sourceY + sliceMaxPx);
          if (nextY < canvas.height && ctx) {
            nextY = findSafeSliceY(
              ctx,
              canvas.width,
              nextY,
              sourceY + Math.floor(sliceMaxPx * 0.5)
            );
          }
          const sliceHeightPx = Math.max(1, nextY - sourceY);
          const sliceCanvas = document.createElement("canvas");
          sliceCanvas.width = canvas.width;
          sliceCanvas.height = sliceHeightPx;
          const sliceCtx = sliceCanvas.getContext("2d");
          if (sliceCtx) {
            sliceCtx.fillStyle = "#ffffff";
            sliceCtx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
            sliceCtx.drawImage(
              canvas,
              0,
              sourceY,
              canvas.width,
              sliceHeightPx,
              0,
              0,
              canvas.width,
              sliceHeightPx
            );
            const sliceHeightMm = sliceHeightPx / pxPerMm;
            const imgData = sliceCanvas.toDataURL("image/jpeg", 0.93);
            pdf.addImage(imgData, "JPEG", xMm, cursorY, wMm, sliceHeightMm);
            cursorY += sliceHeightMm;
          }
          sourceY = nextY;
          if (sourceY < canvas.height) {
            pdf.addPage();
            cursorY = marginTop;
          }
        }
        cursorY += gapAfterMm;
      }
    }

    // Stamp subtle footer rule and page numbers
    const totalPages = pdf.getNumberOfPages();
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.25);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8.5);
    pdf.setTextColor(100, 116, 139);
    for (let i = 1; i <= totalPages; i++) {
      pdf.setPage(i);
      pdf.line(marginX, pageHeight - 10.5, pageWidth - marginX, pageHeight - 10.5);
      pdf.text(`Page ${i} / ${totalPages}`, pageWidth - marginX, pageHeight - 6, {
        align: "right",
      });
    }

    const filename = `${sanitizePdfFilename(pdfTitle) || "report"}.pdf`;
    const blob = pdf.output("blob");
    const url = URL.createObjectURL(blob);
    return { blob, url, filename };
  } finally {
    sandbox.remove();
  }
}

/**
 * Builds and immediately downloads the generated A4 PDF file.
 */
export async function exportModalToPdf(
  sourceCard: HTMLElement,
  pdfTitle: string
): Promise<void> {
  const { url, filename } = await buildModalPdf(sourceCard, pdfTitle);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}
