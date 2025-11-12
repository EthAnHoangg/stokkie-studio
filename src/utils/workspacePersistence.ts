import type { BatchImage } from '../types';
import { kvGet, kvSet, saveImageToIDB, getManyImagesFromIDB, deleteImageFromIDB } from './idb';

/**
 * Save workspace state to IndexedDB
 * Strips non-serializable data and stores batch metadata + images separately
 */
export async function saveWorkspaceToIDB(
  batch: BatchImage[],
  selectedImageId: string | null
): Promise<void> {
  try {
    // Strip non-serializable fields (File objects, blob URLs)
    const batchMetadata = batch.map(img => ({
      id: img.id,
      status: img.status,
      feedback: img.feedback,
      metadata: img.metadata,
      editorialInfo: img.editorialInfo,
      history: img.history,
      historyIndex: img.historyIndex,
      enhancementPrompt: img.enhancementPrompt,
      error: img.error,
      // Store minimal file info (we'll reconstruct File objects on load)
      file: {
        fileName: img.file.file.name,
        fileType: img.file.file.type,
        fileSize: img.file.file.size,
        base64: img.file.base64,
        mimeType: img.file.mimeType
      }
    }));

    // Save metadata to KV store
    await kvSet('workspace-batch', batchMetadata);
    await kvSet('workspace-selected-id', selectedImageId);

    // Save all base64 images to image store (in parallel)
    const savePromises = batch.map(img =>
      saveImageToIDB(img.id, img.file.base64, img.file.mimeType)
    );

    await Promise.all(savePromises);
  } catch (err) {
    if ((err as any).name === 'QuotaExceededError') {
      console.error('Storage quota exceeded. Consider removing old images.');
      throw new Error('Storage full. Please remove some images and try again.');
    }
    console.error('Failed to save workspace to IndexedDB:', err);
    throw err;
  }
}

/**
 * Load workspace state from IndexedDB
 * Reconstructs File objects and blob URLs
 */
export async function loadWorkspaceFromIDB(): Promise<{
  batch: BatchImage[];
  selectedImageId: string | null;
}> {
  try {
    // Load metadata from KV store
    const batchMetadata = await kvGet<any[]>('workspace-batch');
    const selectedImageId = await kvGet<string | null>('workspace-selected-id');

    if (!batchMetadata || !Array.isArray(batchMetadata)) {
      // No saved workspace or corrupted data
      return { batch: [], selectedImageId: null };
    }

    if (batchMetadata.length === 0) {
      return { batch: [], selectedImageId: null };
    }

    // Load all base64 images in parallel
    const imageIds = batchMetadata
      .filter(img => img && img.id) // Filter out invalid entries before loading
      .map(img => img.id);
    const imagesMap = await getManyImagesFromIDB(imageIds);

    // Reconstruct BatchImage objects
    const batch: BatchImage[] = batchMetadata
      .filter(metadata => {
        // Filter out invalid entries
        if (!metadata || !metadata.id) {
          console.warn('Skipping invalid metadata entry (missing id):', metadata);
          return false;
        }

        // Check if we have valid image data
        const imageRecord = imagesMap[metadata.id];
        const base64 = imageRecord?.base64 || metadata.file?.base64;
        if (!base64) {
          console.warn(`Skipping image ${metadata.id}: no base64 data found`);
          return false;
        }

        return true;
      })
      .map(metadata => {
      const imageRecord = imagesMap[metadata.id];
      const base64 = imageRecord?.base64 || metadata.file.base64;
      const mimeType = imageRecord?.mimeType || metadata.file?.mimeType || 'image/png';

      // Create blob URL for preview
      let previewUrl: string;
      let blob: Blob;
      try {
        const binaryData = atob(base64);
        const bytes = new Uint8Array(binaryData.length);
        for (let i = 0; i < binaryData.length; i++) {
          bytes[i] = binaryData.charCodeAt(i);
        }
        blob = new Blob([bytes], { type: mimeType });
        previewUrl = URL.createObjectURL(blob);
      } catch (decodeError) {
        console.error(`Failed to decode base64 for image ${metadata.id}:`, decodeError);
        // Create a fallback empty blob
        blob = new Blob([], { type: mimeType });
        previewUrl = URL.createObjectURL(blob);
      }

      // Reconstruct File object
      const fileName = metadata.file?.fileName || `image-${metadata.id}.png`;
      const fileType = metadata.file?.fileType || mimeType;
      const file = new File([blob], fileName, {
        type: fileType
      });

      // Reset 'processing' status to 'idle' to prevent stale states
      const status = metadata.status === 'processing' ? 'idle' : metadata.status;

      return {
        id: metadata.id,
        file: {
          file,
          previewUrl,
          base64,
          mimeType
        },
        status,
        feedback: metadata.feedback,
        metadata: metadata.metadata,
        editorialInfo: metadata.editorialInfo,
        history: metadata.history || [],
        historyIndex: metadata.historyIndex ?? -1,
        enhancementPrompt: metadata.enhancementPrompt || '',
        error: metadata.error || null
      };
    });

    return { batch, selectedImageId };
  } catch (err) {
    console.error('Failed to load workspace from IndexedDB:', err);
    // On error, try to clear corrupted data and start fresh
    try {
      await clearWorkspaceFromIDB();
    } catch (clearErr) {
      console.error('Failed to clear corrupted workspace data:', clearErr);
    }
    return { batch: [], selectedImageId: null };
  }
}

/**
 * Clear all workspace data from IndexedDB
 */
export async function clearWorkspaceFromIDB(): Promise<void> {
  try {
    // Load batch to get image IDs for cleanup
    const batchMetadata = await kvGet<any[]>('workspace-batch');

    // Delete metadata
    await kvSet('workspace-batch', null);
    await kvSet('workspace-selected-id', null);

    // Delete all images
    if (batchMetadata && Array.isArray(batchMetadata)) {
      const deletePromises = batchMetadata
        .filter(img => img && img.id) // Only process entries with valid IDs
        .map(img =>
          deleteImageFromIDB(img.id).catch((err) => {
            // Ignore errors for individual image deletions
            console.warn(`Failed to delete image ${img.id}:`, err);
          })
        );
      await Promise.all(deletePromises);
    }
  } catch (err) {
    console.error('Failed to clear workspace from IndexedDB:', err);
    throw err;
  }
}
