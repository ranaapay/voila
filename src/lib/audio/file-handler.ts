import fs from "fs";
import path from "path";

const UPLOADS_DIR = path.join(process.cwd(), "uploads");

/**
 * Delete an uploaded file from the filesystem.
 * Logs errors but does not throw to avoid breaking deletion flows.
 */
export function deleteUploadedFile(filePath: string): void {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (error) {
    console.error(`Failed to delete file ${filePath}:`, error);
  }
}

function sanitizeFilename(filename: string): string {
  const ext = path.extname(filename);
  const base = path.basename(filename, ext);
  const sanitized = base.replace(/[^a-zA-Z0-9.\-]/g, "_");
  return `${Date.now()}_${sanitized}${ext}`;
}

export async function saveUploadedFile(
  file: File
): Promise<{ filePath: string; fileName: string; fileSize: number }> {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  const sanitizedName = sanitizeFilename(file.name);
  const filePath = path.join(UPLOADS_DIR, sanitizedName);

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  fs.writeFileSync(filePath, buffer);

  return {
    filePath,
    fileName: file.name,
    fileSize: file.size,
  };
}
