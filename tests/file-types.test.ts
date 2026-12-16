import { describe, expect, it } from "vitest";
import { detectFileType, fileExt } from "@/lib/files/file-types";

const pad = (head: number[] | string) => {
  const bytes = typeof head === "string" ? [...head].map((c) => c.charCodeAt(0)) : head;
  return new Uint8Array([...bytes, ...new Array(16).fill(0)]);
};

describe("detectFileType", () => {
  it("nhận diện theo nội dung, không theo tên file", () => {
    expect(detectFileType(pad([0xff, 0xd8, 0xff]), "anh.png")?.mime).toBe("image/jpeg");
    expect(detectFileType(pad("%PDF-1.7"), "x.jpg")?.mime).toBe("application/pdf");
    expect(detectFileType(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "a")?.ext).toBe("png");
  });

  it("file Office (zip) theo đuôi; zip khác → application/zip", () => {
    const zip = pad([0x50, 0x4b, 0x03, 0x04]);
    expect(detectFileType(zip, "bao-cao.docx")?.ext).toBe("docx");
    expect(detectFileType(zip, "data.xlsx")?.ext).toBe("xlsx");
    expect(detectFileType(zip, "archive.zip")?.mime).toBe("application/zip");
  });

  it("video MP4 / MOV", () => {
    const mp4 = new Uint8Array([0, 0, 0, 0x20, ...[..."ftypisom"].map((c) => c.charCodeAt(0)), 0, 0, 0, 0]);
    expect(detectFileType(mp4, "v.mp4")?.mime).toBe("video/mp4");
    const mov = new Uint8Array([0, 0, 0, 0x14, ...[..."ftypqt  "].map((c) => c.charCodeAt(0)), 0, 0, 0, 0]);
    expect(detectFileType(mov, "v.mov")?.mime).toBe("video/quicktime");
  });

  it("từ chối file lạ (vd .exe) và file quá ngắn", () => {
    expect(detectFileType(pad("MZ"), "setup.exe")).toBeNull();
    expect(detectFileType(new Uint8Array([0xff, 0xd8, 0xff]), "a.jpg")).toBeNull();
  });

  it("fileExt", () => {
    expect(fileExt("HP check (2).JPG")).toBe("jpg");
    expect(fileExt("README")).toBe("");
  });
});
