/**
 * Cloudinary client for uploading voice recordings
 */

export interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

export interface UploadResult {
  publicId: string;
  secureUrl: string;
  duration?: number;
  format: string;
  bytes: number;
}

/**
 * Get Cloudinary configuration from environment variables
 */
export function getCloudinaryConfig(): CloudinaryConfig | null {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return null;
  }

  return { cloudName, apiKey, apiSecret };
}

/**
 * Check if Cloudinary is configured
 */
export function isCloudinaryConfigured(): boolean {
  return getCloudinaryConfig() !== null;
}

/**
 * Upload audio file to Cloudinary
 */
export async function uploadAudio(
  audioBuffer: Buffer,
  options: {
    folder?: string;
    publicId?: string;
    resourceType?: "video" | "raw";
  } = {}
): Promise<UploadResult> {
  const config = getCloudinaryConfig();
  if (!config) {
    throw new Error("Cloudinary is not configured");
  }

  const { cloudName, apiKey, apiSecret } = config;
  const folder = options.folder ?? "voila-recordings";
  const publicId = options.publicId ?? `recording-${Date.now()}`;
  const resourceType = options.resourceType ?? "video"; // "video" handles audio files

  // Create signature for upload
  const timestamp = Math.floor(Date.now() / 1000);
  const crypto = await import("crypto");

  const paramsToSign = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}`;
  const signature = crypto
    .createHash("sha256")
    .update(paramsToSign + apiSecret)
    .digest("hex");

  // Create form data
  const formData = new FormData();
  formData.append("file", new Blob([new Uint8Array(audioBuffer)]), `${publicId}.wav`);
  formData.append("api_key", apiKey);
  formData.append("timestamp", timestamp.toString());
  formData.append("signature", signature);
  formData.append("folder", folder);
  formData.append("public_id", publicId);

  // Upload to Cloudinary
  const uploadUrl = `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`;

  const response = await fetch(uploadUrl, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Cloudinary upload failed: ${error}`);
  }

  const result = await response.json();

  return {
    publicId: result.public_id,
    secureUrl: result.secure_url,
    duration: result.duration,
    format: result.format,
    bytes: result.bytes,
  };
}

/**
 * Upload audio from URL to Cloudinary
 */
export async function uploadAudioFromUrl(
  audioUrl: string,
  options: {
    folder?: string;
    publicId?: string;
  } = {}
): Promise<UploadResult> {
  const config = getCloudinaryConfig();
  if (!config) {
    throw new Error("Cloudinary is not configured");
  }

  const { cloudName, apiKey, apiSecret } = config;
  const folder = options.folder ?? "voila-recordings";
  const publicId = options.publicId ?? `recording-${Date.now()}`;

  // Create signature for upload
  const timestamp = Math.floor(Date.now() / 1000);
  const crypto = await import("crypto");

  const paramsToSign = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}`;
  const signature = crypto
    .createHash("sha256")
    .update(paramsToSign + apiSecret)
    .digest("hex");

  // Upload from URL
  const uploadUrl = `https://api.cloudinary.com/v1_1/${cloudName}/video/upload`;

  const response = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      file: audioUrl,
      api_key: apiKey,
      timestamp,
      signature,
      folder,
      public_id: publicId,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Cloudinary upload failed: ${error}`);
  }

  const result = await response.json();

  return {
    publicId: result.public_id,
    secureUrl: result.secure_url,
    duration: result.duration,
    format: result.format,
    bytes: result.bytes,
  };
}
