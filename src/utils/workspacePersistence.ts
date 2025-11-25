import type { BatchImage, Project } from '../types';
import { kvGet, kvSet, saveImageToIDB, getManyImagesFromIDB, deleteImageFromIDB } from './idb';

/**
 * Save workspace state to IndexedDB
 * Strips non-serializable data and stores projects metadata + images separately
 */
export async function saveWorkspaceToIDB(
  projects: Project[],
  activeProjectId: string | null,
  selectedImageId: string | null
): Promise<void> {
  try {
    // Collect all images from all projects for saving
    const allImages: BatchImage[] = [];

    // Process projects and strip non-serializable fields
    const projectsMetadata = projects.map(project => {
      const batchMetadata = project.batch.map(img => {
        allImages.push(img); // Collect for image saving

        return {
          id: img.id,
          status: img.status,
          feedback: img.feedback,
          metadata: img.metadata,
          editorialInfo: img.editorialInfo,
          history: img.history,
          historyIndex: img.historyIndex,
          enhancementPrompt: img.enhancementPrompt,
          error: img.error,
          createdAt: img.createdAt,
          // Store minimal file info (we'll reconstruct File objects on load)
          file: {
            fileName: img.file.file.name,
            fileType: img.file.file.type,
            fileSize: img.file.file.size,
            base64: img.file.base64,
            mimeType: img.file.mimeType
          }
        };
      });

      return {
        id: project.id,
        name: project.name,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
        color: project.color,
        batch: batchMetadata
      };
    });

    // Save metadata to KV store
    await kvSet('workspace-projects', projectsMetadata);
    await kvSet('workspace-active-project-id', activeProjectId);
    await kvSet('workspace-selected-id', selectedImageId);

    // Save all base64 images to image store (in parallel)
    const savePromises = allImages.map(img =>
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
  projects: Project[];
  activeProjectId: string | null;
  selectedImageId: string | null;
}> {
  try {
    // Try loading new projects structure first
    let projectsMetadata = await kvGet<any[]>('workspace-projects');
    let activeProjectId = await kvGet<string | null>('workspace-active-project-id');
    const selectedImageId = await kvGet<string | null>('workspace-selected-id');

    // Backward compatibility: migrate from old single batch structure
    if (!projectsMetadata || !Array.isArray(projectsMetadata)) {
      const oldBatchMetadata = await kvGet<any[]>('workspace-batch');

      if (oldBatchMetadata && Array.isArray(oldBatchMetadata) && oldBatchMetadata.length > 0) {
        // Migrate old batch to new project structure
        projectsMetadata = [{
          id: crypto.randomUUID(),
          name: 'My Project',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          batch: oldBatchMetadata
        }];
        activeProjectId = projectsMetadata[0].id;
      } else {
        // No saved workspace or corrupted data
        return { projects: [], activeProjectId: null, selectedImageId: null };
      }
    }

    if (projectsMetadata.length === 0) {
      return { projects: [], activeProjectId: null, selectedImageId: null };
    }

    // Collect all image IDs from all projects
    const allImageIds: string[] = [];
    projectsMetadata.forEach(project => {
      if (project.batch && Array.isArray(project.batch)) {
        project.batch.forEach((img: any) => {
          if (img && img.id) {
            allImageIds.push(img.id);
          }
        });
      }
    });

    // Load all base64 images in parallel
    const imagesMap = await getManyImagesFromIDB(allImageIds);

    // Helper function to reconstruct a BatchImage from metadata
    const reconstructBatchImage = (metadata: any): BatchImage | null => {
      // Check if we have valid image data
      const imageRecord = imagesMap[metadata.id];
      const base64 = imageRecord?.base64 || metadata.file?.base64;
      if (!base64) {
        console.warn(`Skipping image ${metadata.id}: no base64 data found`);
        return null;
      }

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
        error: metadata.error || null,
        createdAt: metadata.createdAt ? new Date(metadata.createdAt) : new Date()
      };
    };

    // Reconstruct all projects with their batches
    const projects: Project[] = projectsMetadata
      .map(projectMeta => {
        const batchImages: BatchImage[] = (projectMeta.batch || [])
          .filter((imgMeta: any) => imgMeta && imgMeta.id)
          .map(reconstructBatchImage)
          .filter((img: BatchImage | null) => img !== null) as BatchImage[];

        return {
          id: projectMeta.id,
          name: projectMeta.name,
          createdAt: new Date(projectMeta.createdAt),
          updatedAt: new Date(projectMeta.updatedAt),
          color: projectMeta.color,
          batch: batchImages
        };
      })
      .filter(project => project !== null);

    return { projects, activeProjectId, selectedImageId };
  } catch (err) {
    console.error('Failed to load workspace from IndexedDB:', err);
    // On error, try to clear corrupted data and start fresh
    try {
      await clearWorkspaceFromIDB();
    } catch (clearErr) {
      console.error('Failed to clear corrupted workspace data:', clearErr);
    }
    return { projects: [], activeProjectId: null, selectedImageId: null };
  }
}

/**
 * Clear all workspace data from IndexedDB
 */
export async function clearWorkspaceFromIDB(): Promise<void> {
  try {
    // Collect all image IDs from all projects for cleanup
    const allImageIds: string[] = [];

    // Try loading from new structure
    const projectsMetadata = await kvGet<any[]>('workspace-projects');
    if (projectsMetadata && Array.isArray(projectsMetadata)) {
      projectsMetadata.forEach(project => {
        if (project.batch && Array.isArray(project.batch)) {
          project.batch.forEach((img: any) => {
            if (img && img.id) {
              allImageIds.push(img.id);
            }
          });
        }
      });
    } else {
      // Fallback to old structure for backward compatibility
      const batchMetadata = await kvGet<any[]>('workspace-batch');
      if (batchMetadata && Array.isArray(batchMetadata)) {
        batchMetadata.forEach((img: any) => {
          if (img && img.id) {
            allImageIds.push(img.id);
          }
        });
      }
    }

    // Delete metadata (both old and new keys)
    await kvSet('workspace-projects', null);
    await kvSet('workspace-active-project-id', null);
    await kvSet('workspace-batch', null); // Keep for backward compatibility
    await kvSet('workspace-selected-id', null);

    // Delete all images
    if (allImageIds.length > 0) {
      const deletePromises = allImageIds.map(id =>
        deleteImageFromIDB(id).catch((err) => {
          // Ignore errors for individual image deletions
          console.warn(`Failed to delete image ${id}:`, err);
        })
      );
      await Promise.all(deletePromises);
    }
  } catch (err) {
    console.error('Failed to clear workspace from IndexedDB:', err);
    throw err;
  }
}
