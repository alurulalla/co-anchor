import JSZip from "jszip";
import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";

export async function extractTextFromFile(file: File): Promise<string> {
  const buffer = Buffer.from(await file.arrayBuffer());
  const name = file.name.toLowerCase();

  if (file.type.startsWith("text/") || /\.(txt|md|csv|json|log)$/i.test(name)) {
    return buffer.toString("utf8");
  }

  if (name.endsWith(".pdf")) {
    const parser = new PDFParse({ data: buffer });
    try {
      const data = await parser.getText();
      return data.text;
    } finally {
      await parser.destroy();
    }
  }

  if (name.endsWith(".docx")) {
    const data = await mammoth.extractRawText({ buffer });
    return data.value;
  }

  if (name.endsWith(".pptx")) {
    return extractPptxText(buffer);
  }

  throw new Error("Unsupported file type. Upload .txt, .md, .csv, .json, .pdf, .docx, or .pptx.");
}

async function extractPptxText(buffer: Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);
  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => Number(a.match(/\d+/)?.[0] ?? 0) - Number(b.match(/\d+/)?.[0] ?? 0));

  const slides: string[] = [];
  for (const name of slideFiles) {
    const xml = await zip.files[name].async("text");
    const text = Array.from(xml.matchAll(/<a:t>(.*?)<\/a:t>/g))
      .map((match) => decodeXml(match[1]))
      .join(" ")
      .trim();
    if (text) slides.push(text);
  }

  return slides.join("\n\n");
}

function decodeXml(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}
