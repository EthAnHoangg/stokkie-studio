import type { BatchImage } from '../types';
import { analyzeImage, generateMetadata, analyzeComplianceAndEditorialInfo, generateEnhancementPromptFromFeedback, extractSuggestionsFromFeedback } from './geminiService';

export const runStreamingAnalysisForImage = async (
  image: BatchImage,
  updateCallback: (updates: Partial<BatchImage>) => void
): Promise<void> => {
  const { base64, mimeType } = image.file;

  updateCallback({ status: 'processing' });

  let contentBlockingDetected = false;

  const analysisPromise = analyzeImage(base64, mimeType)
    .then(result => {
      updateCallback({ feedback: result });
      return result;
    })
    .catch(err => {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';

      if (errorMessage.includes('Unsupported MIME type')) {
        const mimeMatch = errorMessage.match(/Unsupported MIME type: (.+?)["']/);
        const mt = mimeMatch ? mimeMatch[1] : 'this format';
        updateCallback({ status: 'error', error: `🚫 Unsupported Image Format: ${mt} is not supported. Please use JPEG, PNG, GIF, or WebP formats.`, feedback: null });
      } else if (errorMessage.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS') || errorMessage.includes('blocked') || errorMessage.includes('BLOCKED') || errorMessage.includes('safety') || errorMessage.includes('SAFETY')) {
        contentBlockingDetected = true;
        updateCallback({ status: 'error', error: '🚫 Content Analysis Restricted: This image contains content that cannot be automatically analyzed due to platform safety policies. This may include sensitive, copyrighted, or inappropriate material.', feedback: null });
      } else if (errorMessage.includes('File too large') || errorMessage.includes('exceed')) {
        updateCallback({ status: 'error', error: '🚫 File Too Large: Please reduce the image size and try again. Maximum supported size is 20MB.', feedback: null });
      } else {
        updateCallback({ status: 'error', error: `🚫 Analysis Failed: ${errorMessage.includes('ApiError') ? 'Unable to process this image. Please try a different image or format.' : errorMessage}`, feedback: null });
      }
      return null;
    });

  const metadataPromise = generateMetadata(base64, mimeType)
    .then(result => {
      updateCallback({ metadata: result });
      return result;
    })
    .catch(err => {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      if (errorMessage.includes('Unsupported MIME type')) {
        const mimeMatch = errorMessage.match(/Unsupported MIME type: (.+?)["']/);
        const mt = mimeMatch ? mimeMatch[1] : 'this format';
        updateCallback({ status: 'error', error: `🚫 Unsupported Image Format: ${mt} is not supported for metadata generation. Please use JPEG, PNG, GIF, or WebP formats.`, metadata: null });
      } else if (errorMessage.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS') || errorMessage.includes('blocked') || errorMessage.includes('BLOCKED') || errorMessage.includes('safety') || errorMessage.includes('SAFETY')) {
        contentBlockingDetected = true;
        updateCallback({ status: 'error', error: '🚫 Metadata Generation Blocked: This image contains content that violates platform safety policies.', metadata: null });
      } else {
        console.warn('Metadata generation failed:', err);
        updateCallback({ metadata: null });
      }
      return null;
    });

  const editorialPromise = analyzeComplianceAndEditorialInfo(base64, mimeType)
    .then(result => {
      updateCallback({ editorialInfo: result });
      return result;
    })
    .catch(err => {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      if (errorMessage.includes('Unsupported MIME type')) {
        const mimeMatch = errorMessage.match(/Unsupported MIME type: (.+?)["']/);
        const mt = mimeMatch ? mimeMatch[1] : 'this format';
        updateCallback({ status: 'error', error: `🚫 Unsupported Image Format: ${mt} is not supported for editorial analysis. Please use JPEG, PNG, GIF, or WebP formats.`, editorialInfo: null });
      } else if (errorMessage.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS') || errorMessage.includes('blocked') || errorMessage.includes('BLOCKED') || errorMessage.includes('safety') || errorMessage.includes('SAFETY')) {
        contentBlockingDetected = true;
        updateCallback({ status: 'error', error: '🚫 Editorial Analysis Blocked: This image contains content that cannot be processed due to platform safety policies. This may include sensitive, copyrighted, or inappropriate material that violates content guidelines.', editorialInfo: null });
      } else {
        console.warn('Editorial info generation failed:', err);
        updateCallback({ editorialInfo: null });
      }
      return null;
    });

  const enhancementPromptPromise = analysisPromise.then(analysisResult => {
    if (analysisResult && !contentBlockingDetected) {
      const suggestionsOnly = extractSuggestionsFromFeedback(analysisResult);
      return generateEnhancementPromptFromFeedback(suggestionsOnly)
        .then(prompt => {
          updateCallback({ enhancementPrompt: prompt });
          return prompt;
        })
        .catch(err => {
          console.warn('Enhancement prompt generation failed:', err);
          const fallbackPrompt = 'Enhance this image for professional stock photography use.';
          updateCallback({ enhancementPrompt: fallbackPrompt });
          return fallbackPrompt;
        });
    } else {
      updateCallback({ enhancementPrompt: null });
      return null;
    }
  });

  await Promise.allSettled([analysisPromise, metadataPromise, editorialPromise, enhancementPromptPromise]);

  if (contentBlockingDetected) {
    return;
  }

  updateCallback({ status: 'complete', error: null });
};


export const runMetadataOnlyForImage = async (
  image: BatchImage,
  updateCallback: (updates: Partial<BatchImage>) => void
): Promise<void> => {
  const { base64, mimeType } = image.file;

  updateCallback({ status: 'processing' });

  try {
    const result = await generateMetadata(base64, mimeType);
    updateCallback({ metadata: result });
    updateCallback({ status: 'complete', error: null });
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown error';
    if (errorMessage.includes('Unsupported MIME type')) {
      const mimeMatch = errorMessage.match(/Unsupported MIME type: (.+?)["']/);
      const mt = mimeMatch ? mimeMatch[1] : 'this format';
      updateCallback({ status: 'error', error: `🚫 Unsupported Image Format: ${mt} is not supported for metadata generation. Please use JPEG, PNG, GIF, or WebP formats.`, metadata: null });
    } else if (
      errorMessage.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS') ||
      errorMessage.toLowerCase().includes('blocked') ||
      errorMessage.toLowerCase().includes('safety')
    ) {
      updateCallback({ status: 'error', error: '🚫 Metadata Generation Blocked: This image contains content that violates platform safety policies.', metadata: null });
    } else {
      updateCallback({ status: 'error', error: `🚫 Metadata Generation Failed: ${errorMessage}`, metadata: null });
    }
  }
};

