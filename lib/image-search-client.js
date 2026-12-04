/**
 * Browser helpers for live image search.
 *
 * Photos are downscaled in the browser and sent as a bounded data URL so the
 * search works even when the deployment has no writable filesystem or object
 * storage configured. Nothing is persisted on the server.
 */

const MAX_DIMENSION = 1280;
const MAX_DATA_URL_LENGTH = 2_800_000;
const MIN_QUALITY = 0.45;

function loadImageElement(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("That image could not be read. Try a JPG or PNG."));
    image.src = url;
  });
}

/**
 * @param {File|Blob} file
 * @returns {Promise<string>} a JPEG data URL safe for a serverless request body
 */
export async function fileToSearchDataUrl(file) {
  if (!file || !String(file.type || "").startsWith("image/")) {
    throw new Error("Please choose an image file.");
  }

  let source;
  let objectUrl = "";
  try {
    if (typeof createImageBitmap === "function") {
      source = await createImageBitmap(file);
    }
  } catch {
    source = null;
  }

  if (!source) {
    objectUrl = URL.createObjectURL(file);
    try {
      source = await loadImageElement(objectUrl);
    } catch (error) {
      URL.revokeObjectURL(objectUrl);
      throw error;
    }
  }

  try {
    const width = source.width || source.naturalWidth || 0;
    const height = source.height || source.naturalHeight || 0;
    if (!width || !height) throw new Error("That image could not be read. Try a JPG or PNG.");

    const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height));
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image processing is unavailable in this browser.");

    // Flatten transparency onto white so JPEG output stays consistent.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, targetWidth, targetHeight);
    context.drawImage(source, 0, 0, targetWidth, targetHeight);

    let quality = 0.82;
    let dataUrl = canvas.toDataURL("image/jpeg", quality);
    while (dataUrl.length > MAX_DATA_URL_LENGTH && quality > MIN_QUALITY) {
      quality = Math.max(MIN_QUALITY, quality - 0.12);
      dataUrl = canvas.toDataURL("image/jpeg", quality);
    }
    if (dataUrl.length > MAX_DATA_URL_LENGTH) {
      throw new Error("That image is too large. Try a smaller photo.");
    }
    return dataUrl;
  } finally {
    if (typeof source.close === "function") source.close();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}
