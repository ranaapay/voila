/**
 * Cloudflare R2 client for downloading egress recordings.
 * R2 is S3-compatible, so we use the AWS S3 SDK.
 */

import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import os from "os";
import path from "path";
import fs from "fs";

function getR2Config() {
  const accessKeyId = process.env.EGRESS_S3_ACCESS_KEY;
  const secretAccessKey = process.env.EGRESS_S3_SECRET;
  const bucketName = process.env.EGRESS_S3_BUCKET;
  const region = process.env.EGRESS_S3_REGION ?? "auto";
  const endpoint = process.env.EGRESS_S3_ENDPOINT;
  const forcePathStyle = process.env.EGRESS_S3_FORCE_PATH_STYLE === "true";

  if (!accessKeyId || !secretAccessKey || !endpoint || !bucketName) {
    return null;
  }

  return { accessKeyId, secretAccessKey, bucketName, region, endpoint, forcePathStyle };
}

export function isR2Configured(): boolean {
  return getR2Config() !== null;
}

function getS3Client(): S3Client {
  const config = getR2Config();
  if (!config) {
    throw new Error(
      "R2 is not configured. Set EGRESS_S3_ACCESS_KEY, EGRESS_S3_SECRET, EGRESS_S3_ENDPOINT, EGRESS_S3_BUCKET in .env.local"
    );
  }

  return new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: config.forcePathStyle,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
}

/**
 * Parse an R2 URL into bucket and key.
 * URL format: https://{accountId}.r2.cloudflarestorage.com/{bucket}/{key}
 */
export function parseR2Url(url: string): { bucket: string; key: string } {
  const parsed = new URL(url);
  const pathParts = parsed.pathname.slice(1).split("/");
  const bucket = pathParts[0];
  const key = pathParts.slice(1).join("/");
  return { bucket, key };
}

/**
 * Download an egress recording from R2 to a temp file.
 * Returns the path to the temp file (caller is responsible for cleanup).
 */
export async function downloadEgressRecording(
  r2Key: string
): Promise<string> {
  const config = getR2Config();
  if (!config) {
    throw new Error("R2 is not configured");
  }

  const client = getS3Client();
  const command = new GetObjectCommand({
    Bucket: config.bucketName,
    Key: r2Key,
  });

  const response = await client.send(command);

  if (!response.Body) {
    throw new Error(`Empty response from R2 for key: ${r2Key}`);
  }

  // Write to temp file
  const tempDir = os.tmpdir();
  const ext = path.extname(r2Key) || ".ogg";
  const tempPath = path.join(tempDir, `voila-egress-${Date.now()}${ext}`);

  const bodyBytes = await response.Body.transformToByteArray();
  fs.writeFileSync(tempPath, Buffer.from(bodyBytes));

  return tempPath;
}

/**
 * Extract the R2 key from a recordingUrl value.
 * recordingUrl can be either:
 * - A full URL: "https://public.r2.dev/voila-recordings/path/file.ogg"
 * - A bare key: "voila-recordings/path/file.ogg"
 */
export function extractR2Key(recordingUrl: string): string {
  if (recordingUrl.startsWith("http://") || recordingUrl.startsWith("https://")) {
    const parsed = new URL(recordingUrl);
    // Remove leading slash from pathname
    return parsed.pathname.slice(1);
  }
  return recordingUrl;
}

/**
 * Download a file from a public URL to a temp file via HTTP fetch.
 */
async function downloadViaHttp(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP download failed (${response.status}): ${url}`);
  }

  const buffer = Buffer.from(await response.arrayBuffer());

  const tempDir = os.tmpdir();
  const parsedUrl = new URL(url);
  const ext = path.extname(parsedUrl.pathname) || ".ogg";
  const tempPath = path.join(tempDir, `voila-egress-${Date.now()}${ext}`);

  fs.writeFileSync(tempPath, buffer);
  return tempPath;
}

/**
 * Download an egress recording by its recordingUrl.
 * If it's a public URL (http/https), downloads via HTTP directly.
 * If it's a bare R2 key, downloads via the S3 API.
 */
export async function downloadEgressByUrl(recordingUrl: string): Promise<string> {
  if (recordingUrl.startsWith("http://") || recordingUrl.startsWith("https://")) {
    return downloadViaHttp(recordingUrl);
  }
  return downloadEgressRecording(recordingUrl);
}

/**
 * Generate a pre-signed URL for an R2 object (for streaming audio in browser).
 * Default expiry: 1 hour.
 */
export async function getPresignedUrl(
  r2Key: string,
  expiresIn = 3600
): Promise<string> {
  const config = getR2Config();
  if (!config) {
    throw new Error("R2 is not configured");
  }

  const client = getS3Client();
  const command = new GetObjectCommand({
    Bucket: config.bucketName,
    Key: r2Key,
  });

  return getSignedUrl(client, command, { expiresIn });
}

/**
 * Clean up a temp file created by downloadEgressRecording.
 */
export function cleanupTempFile(filePath: string): void {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Best-effort cleanup
  }
}
