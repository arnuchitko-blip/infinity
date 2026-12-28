import React from "react";
import { Download, ExternalLink, Printer, X } from "lucide-react";

interface PdfPrintPreviewOverlayProps {
  preview: {
    url: string;
    filename: string;
    title: string;
  } | null;
  onClose: () => void;
}

/**
 * In-app PDF print preview modal used when direct window.print() is restricted
 * (e.g. inside AI Studio preview iframe or mobile in-app browsers).
 */
export const PdfPrintPreviewOverlay: React.FC<PdfPrintPreviewOverlayProps> = ({
  preview,
  onClose,
}) => {
  if (!preview) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-print-preview-title"
      className="no-print fixed inset-0 z-[70] flex items-center justify-center p-0 sm:p-4 md:p-6 bg-black/75 backdrop-blur-2xs"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="bg-white sm:border sm:border-[#CBD5E1] rounded-none sm:rounded-xl shadow-2xl w-full sm:max-w-5xl h-[100dvh] sm:h-[90dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-3.5 py-3 sm:px-5 sm:py-3.5 bg-[#172554] text-white flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Printer className="w-5 h-5 text-[#FCD34D] shrink-0" />
            <div className="min-w-0">
              <h3 id="pdf-print-preview-title" className="text-xs sm:text-base font-bold truncate">
                ตัวอย่างก่อนพิมพ์ / บันทึก PDF
              </h3>
              <p className="text-[11px] text-[#CBD5E1] truncate">{preview.title}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <a
              href={preview.url}
              download={preview.filename}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-md transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>ดาวน์โหลด PDF</span>
            </a>
            <a
              href={preview.url}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-bold text-[#172554] bg-[#FCD34D] hover:bg-[#FDE047] rounded-md transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              <span>เปิดหน้าเต็มเพื่อพิมพ์</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่างตัวอย่างพิมพ์"
              className="p-2 text-slate-200 hover:text-white hover:bg-white/15 rounded-lg transition-colors cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Helpful Tip */}
        <div className="px-3.5 sm:px-5 py-2 bg-[#EFF6FF] border-b border-[#BFDBFE] text-[11px] sm:text-xs text-[#1E3A8A] shrink-0">
          หากไม่เห็นปุ่มเลือกเครื่องพิมพ์ในกรอบด้านล่าง ให้กด{" "}
          <strong>เปิดหน้าเต็มเพื่อพิมพ์</strong> หรือ{" "}
          <strong>ดาวน์โหลด PDF</strong> แล้วสั่งพิมพ์จากโปรแกรมเปิดไฟล์ได้ทันทีครับ
        </div>

        {/* Mobile Action Bar */}
        <div className="sm:hidden px-3 py-2 bg-[#F8FAFC] border-b border-[#E2E8F0] grid grid-cols-2 gap-2 shrink-0">
          <a
            href={preview.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-bold text-[#172554] bg-[#FCD34D] active:bg-[#FDE047] rounded-md transition-colors whitespace-nowrap"
          >
            <ExternalLink className="w-4 h-4 shrink-0" />
            <span>เปิดหน้าเต็มเพื่อพิมพ์</span>
          </a>
          <a
            href={preview.url}
            download={preview.filename}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-bold text-white bg-[#1E3A8A] active:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>ดาวน์โหลด PDF</span>
          </a>
        </div>

        {/* Embedded Native PDF Viewer (with printer toolbar on supported browsers) */}
        <div className="flex-1 bg-[#E2E8F0] min-h-0">
          <iframe
            src={preview.url}
            title={preview.title}
            className="w-full h-full border-0 bg-white"
          />
        </div>
      </div>
    </div>
  );
};
