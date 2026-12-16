// Loại file được nhận diện bằng "magic bytes" chứ không tin đuôi file/MIME trình duyệt gửi.
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

type Detected = { mime: string; ext: string; inline: boolean };

const ascii = (b: Uint8Array, start: number, end: number) => String.fromCharCode(...b.slice(start, end));

const OFFICE: Record<string, string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

/**
 * Nhận: ảnh (JPG/PNG/WEBP/GIF), PDF, video MP4/MOV, Word/Excel/PowerPoint (docx/xlsx/pptx), ZIP.
 * `inline` = trình duyệt mở xem trực tiếp được; còn lại luôn tải về.
 */
export function detectFileType(bytes: Uint8Array, fileName: string): Detected | null {
  if (bytes.length < 12) return null;
  const b = bytes;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg", inline: true };
  if ([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)) return { mime: "image/png", ext: "png", inline: true };
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP") return { mime: "image/webp", ext: "webp", inline: true };
  if (ascii(b, 0, 6) === "GIF87a" || ascii(b, 0, 6) === "GIF89a") return { mime: "image/gif", ext: "gif", inline: true };
  if (ascii(b, 0, 5) === "%PDF-") return { mime: "application/pdf", ext: "pdf", inline: true };
  if (ascii(b, 4, 8) === "ftyp") {
    const brand = ascii(b, 8, 12);
    return brand.startsWith("qt") ? { mime: "video/quicktime", ext: "mov", inline: false } : { mime: "video/mp4", ext: "mp4", inline: true };
  }
  if (b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04) {
    const ext = fileName.toLowerCase().split(".").pop() ?? "";
    if (ext in OFFICE) return { mime: OFFICE[ext], ext, inline: false };
    return { mime: "application/zip", ext: "zip", inline: false };
  }
  return null;
}

export function isInlineMime(mime: string): boolean {
  return mime.startsWith("image/") || mime === "application/pdf" || mime === "video/mp4";
}

/** Đuôi file hiển thị ở cột "Loại file". */
export function fileExt(fileName: string): string {
  const i = fileName.lastIndexOf(".");
  return i >= 0 ? fileName.slice(i + 1).toLowerCase() : "";
}
