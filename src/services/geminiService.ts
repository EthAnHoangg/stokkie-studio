
import { GoogleGenAI, Type, Modality } from "@google/genai";
import { retrieveRelevantContext } from './rag';
import type { ImageMetadata, EnhancedImageData, EditorialInfo, ChatMessage, GenerationParams } from '../types';

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
    throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

const fileToGenerativePart = (base64: string, mimeType: string) => {
  return {
    inlineData: {
      data: base64,
      mimeType,
    },
  };
};
 
// Utility function to log only critical response issues
const logCriticalResponseInfo = (response: any, operation: string) => {
  // Only log if there are blocking or error conditions
  if (response.promptFeedback?.blockReason) {
    console.log(`🚫 ${operation} - BLOCKED: ${response.promptFeedback.blockReason}`);
  }
  
  if (response.candidates?.length === 0) {
    console.log(`⚠️ ${operation} - No candidates in response`);
  }
};

export const analyzeImage = async (base64Image: string, mimeType: string): Promise<string> => {
  const imagePart = fileToGenerativePart(base64Image, mimeType);
  const prompt = `You are a senior stock-photo reviewer. Produce a concise, high-signal scorecard in markdown for contributors.

Output format in this exact order:

## Summary
One sentence (\u226425 words) stating commercial potential and the main issue.

## Scores
- Composition: N/5
- Lighting: N/5
- Focus: N/5
- Color: N/5
- Commercial Potential: N/5

## Strengths
- 3 bullets, each \u226412 words, image-specific

## Weaknesses
- 3 bullets, each \u226412 words, concrete and observable

## Suggestions for Improvement
- 3-5 bullets, each \u226412 words, directly actionable with improvement verbs

Rules:
- Entire response \u2264150 words
- No repetition across sections
- Use plain markdown; bullets start with "- "
- Neutral, professional tone; no emojis

Safety:
- If safety/policy concern exists, prepend a single line: "Safety Note: <15 words>"`;

  try {
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: { parts: [imagePart, { text: prompt }] },
  });
  
    // Log only critical response issues
    logCriticalResponseInfo(response, 'Image Analysis');
    
    // Check for prompt-level blocking first  
    if (response.promptFeedback && response.promptFeedback.blockReason) {
      console.error('🚫 ANALYSIS PROMPT BLOCKED:', response.promptFeedback.blockReason);
      throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
    }

    // Check for safety filtering
    if (response.candidates && response.candidates.length > 0) {
      const candidate = response.candidates[0];
      

      if (candidate.finishReason === 'SAFETY') {
        console.warn('⚠️ Image analysis blocked by safety filters');
        throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
      }
    }
    
  return response.text;
    
  } catch (error) {
    console.error('Image analysis failed:', error);
    
    if (error instanceof Error && (error.message.includes('safety') || error.message.includes('SAFETY'))) {
      throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
    }
    
    throw error;
  }
};

export const generateMetadata = async (base64Image: string, mimeType: string): Promise<ImageMetadata> => {
  const imagePart = fileToGenerativePart(base64Image, mimeType);
  const prompt = `You are an expert in SEO for stock photography. Based on the provided image, generate a compelling title, a detailed description, and a list of 20 relevant keywords. The title should be descriptive and catchy. The description should detail the scene, mood, and potential uses. The keywords should be a mix of specific and conceptual terms.`;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: { parts: [imagePart, { text: prompt }] },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          keywords: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ["title", "description", "keywords"],
      },
    },
  });

  // Safety handling
  logCriticalResponseInfo(response, 'Generate Metadata');
  if (response.promptFeedback?.blockReason) {
    throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
  }
  if (response.candidates?.[0]?.finishReason === 'SAFETY') {
    throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
  }

  const jsonText = response.text.trim();
  return JSON.parse(jsonText) as ImageMetadata;
};

export const analyzeComplianceAndEditorialInfo = async (base64Image: string, mimeType: string): Promise<EditorialInfo> => {

  const imagePart = fileToGenerativePart(base64Image, mimeType);
  const prompt = `You are a legal and editorial expert for a stock photo agency. Use the policy baseline below to analyze this image and provide a JSON response strictly matching the schema. Be decisive and concise in each field.

POLICY BASELINE (from contributor guide):
- No visible trademarks/logos; no copyrighted art; avoid identifiable products as primary subjects.
- Model release required for any recognizable person; property release for recognizable private property/unique architecture/logos.
- Prohibit celebrity names, public figures, artist names, and fictional characters; such cases are editorial-only.
- Restricted subjects: currency, credit cards, IDs, passports, license plates as subject, government documents/symbols, restricted facilities.
- AI content: disclose; photorealistic → Photo, stylized/fantasy → Illustration.
- Technical rejects: focus/exposure/composition issues, artifacts/noise, color profile problems.

1.  **categories**: Suggest 3-5 suitable categories from this list: People, Business, Technology, Health, Nature, Food, Travel, Lifestyle, Abstract, Education, Animals.

2.  **modelReleaseRequired**: Determine if a model release is likely required (true/false). A release is needed for any recognizable person's face.

3.  **modelReleaseReason**: Briefly explain your decision for the model release.

4.  **propertyReleaseRequired**: Determine if a property release is likely required (true/false). A release is needed for recognizable private property, logos, trademarks, or unique architecture.

5.  **propertyReleaseReason**: Briefly explain your decision for the property release.

6.  **contentSafety**: Analyze the image for commercial viability regarding content safety:
   - **contentConcerns**: Array of specific concerns (e.g., "nudity", "suggestive pose", "inappropriate gesture", "graphic content", "violence")
   - **riskLevel**: "low", "medium", or "high" - Risk level for commercial use
   - **explanation**: Detailed explanation of content safety assessment
   
   IMPORTANT GUIDELINES for content safety:
   - Nudity in medical/educational context is acceptable if clearly educational
   - Artistic nudity may be acceptable with proper context
   - Suggestive poses, partial nudity, or sexually suggestive content should be flagged as high risk
   - Violence, graphic content, or inappropriate gestures are not suitable
   - Consider cultural sensitivity and mainstream commercial acceptability
   - Family-friendly content is preferred for commercial stock photography

7. **commercialSuitability**:
   - **isCommerciallySuitable**: boolean
   - **recommendedSubmissionType**: "commercial" | "editorial"
   - **reasons**: array of short strings

8. **namesAndCharacters**:
   - **realPersonNamesDetected**: string[]
   - **celebrityOrPublicFigureReferences**: string[]
   - **fictionalCharacterReferences**: string[]
   - **artistNamesOrStyles**: string[]
   - **requiresEditorialOnly**: boolean

9. **aiDisclosure**:
   - **likelyAIGenerated**: boolean
   - **disclosureRecommended**: boolean
   - **suggestedCategory**: "Photo" | "Illustration"

10. **technicalFlags**:
   - **focusIssues**: boolean
   - **exposureIssues**: boolean
   - **compositionIssues**: boolean
   - **artifactsOrNoise**: boolean
   - **colorProfileIssues**: boolean
   - **explanation**: short string

11. **recommendations**:
   - **mustFixBeforeSubmission**: string[]
   - **niceToImprove**: string[]
   - **suggestedCategories**: string[]
   - **keywordHints**: string[]`;

  try {
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: { parts: [imagePart, { text: prompt }] },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          categories: { type: Type.ARRAY, items: { type: Type.STRING } },
          modelReleaseRequired: { type: Type.BOOLEAN },
          modelReleaseReason: { type: Type.STRING },
          propertyReleaseRequired: { type: Type.BOOLEAN },
          propertyReleaseReason: { type: Type.STRING },
          contentSafety: {
            type: Type.OBJECT,
            properties: {
              contentConcerns: { type: Type.ARRAY, items: { type: Type.STRING } },
              riskLevel: { type: Type.STRING },
              explanation: { type: Type.STRING },
            },
            required: ["contentConcerns", "riskLevel", "explanation"],
          },
          commercialSuitability: {
            type: Type.OBJECT,
            properties: {
              isCommerciallySuitable: { type: Type.BOOLEAN },
              recommendedSubmissionType: { type: Type.STRING },
              reasons: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
          },
          namesAndCharacters: {
            type: Type.OBJECT,
            properties: {
              realPersonNamesDetected: { type: Type.ARRAY, items: { type: Type.STRING } },
              celebrityOrPublicFigureReferences: { type: Type.ARRAY, items: { type: Type.STRING } },
              fictionalCharacterReferences: { type: Type.ARRAY, items: { type: Type.STRING } },
              artistNamesOrStyles: { type: Type.ARRAY, items: { type: Type.STRING } },
              requiresEditorialOnly: { type: Type.BOOLEAN },
            },
          },
          aiDisclosure: {
            type: Type.OBJECT,
            properties: {
              likelyAIGenerated: { type: Type.BOOLEAN },
              disclosureRecommended: { type: Type.BOOLEAN },
              suggestedCategory: { type: Type.STRING },
            },
          },
          technicalFlags: {
            type: Type.OBJECT,
            properties: {
              focusIssues: { type: Type.BOOLEAN },
              exposureIssues: { type: Type.BOOLEAN },
              compositionIssues: { type: Type.BOOLEAN },
              artifactsOrNoise: { type: Type.BOOLEAN },
              colorProfileIssues: { type: Type.BOOLEAN },
              explanation: { type: Type.STRING },
            },
          },
          recommendations: {
            type: Type.OBJECT,
            properties: {
              mustFixBeforeSubmission: { type: Type.ARRAY, items: { type: Type.STRING } },
              niceToImprove: { type: Type.ARRAY, items: { type: Type.STRING } },
              suggestedCategories: { type: Type.ARRAY, items: { type: Type.STRING } },
              keywordHints: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
          },
        },
        required: [
          "categories",
          "modelReleaseRequired",
          "modelReleaseReason",
          "propertyReleaseRequired",
          "propertyReleaseReason",
          "contentSafety"
        ],
      },
    },
    });

    // Log only critical response issues
    logCriticalResponseInfo(response, 'Editorial Info Analysis');
    
    // Check for prompt-level blocking first
    if (response.promptFeedback?.blockReason) {
        console.error('Editorial info prompt blocked:', response.promptFeedback.blockReason);
        
        // Handle different block reasons
        const blockReason = response.promptFeedback.blockReason;
        let explanation = '';
        
        switch (blockReason) {
          case 'SAFETY':
            explanation = 'Content blocked due to safety concerns (inappropriate, harmful, or sensitive content detected)';
            break;
          case 'OTHER':
            explanation = 'Content blocked for policy reasons (may include copyright, privacy, or content guidelines violations)';
            break;
          case 'BLOCKLIST':
            explanation = 'Content blocked due to prohibited terms or concepts';
            break;
          case 'PROHIBITED_CONTENT':
            explanation = 'Content contains prohibited material that cannot be processed';
            break;
          default:
            explanation = `Content blocked for reason: ${blockReason}`;
        }
        
        // For prompt-level blocking, throw an error to be caught by the UI
        throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
    }

    // Check for safety filtering or content blocking
    if (response.candidates && response.candidates.length > 0) {
      const candidate = response.candidates[0];
      

      // Check if content was blocked
      if (candidate.finishReason && candidate.finishReason !== 'STOP') {
        if (candidate.finishReason === 'SAFETY') {
          console.error('Content blocked by safety filters');
          
          // Fallback: Return basic editorial info with safety concern noted
          return {
            categories: ['General'],
            modelReleaseRequired: true,
            modelReleaseReason: 'Unable to analyze due to content safety filters - manual review recommended',
            propertyReleaseRequired: false,
            propertyReleaseReason: 'No property concerns detected',
            contentSafety: {
              contentConcerns: ['Content blocked by safety filters'],
              riskLevel: 'high',
              explanation: 'This image was blocked by Gemini\'s safety filters, indicating potential sensitive content. Manual review is required to determine commercial viability.'
            },
            commercialSuitability: {
              isCommerciallySuitable: false,
              recommendedSubmissionType: 'editorial',
              reasons: ['Blocked by AI safety filters']
            },
            namesAndCharacters: {
              realPersonNamesDetected: [],
              celebrityOrPublicFigureReferences: [],
              fictionalCharacterReferences: [],
              artistNamesOrStyles: [],
              requiresEditorialOnly: true
            },
            aiDisclosure: {
              likelyAIGenerated: false,
              disclosureRecommended: false,
              suggestedCategory: 'Photo'
            },
            technicalFlags: {
              focusIssues: false,
              exposureIssues: false,
              compositionIssues: false,
              artifactsOrNoise: false,
              colorProfileIssues: false,
              explanation: 'Technical assessment unavailable due to safety block'
            },
            recommendations: {
              mustFixBeforeSubmission: ['Manual review required due to safety block'],
              niceToImprove: [],
              suggestedCategories: ['Editorial'],
              keywordHints: []
            }
          };
        }
      }
    }

    // Check response structure
    if (!response.candidates || response.candidates.length === 0) {
      console.error('No candidates in editorial info response');
      throw new Error('No response candidates received from Gemini API');
    }

    if (!response.candidates[0].content || !response.candidates[0].content.parts || response.candidates[0].content.parts.length === 0) {
      console.error('No content in editorial info response candidate');
      throw new Error('No content received in response');
    }

  const jsonText = response.text.trim();

    try {
      const result = JSON.parse(jsonText) as EditorialInfo;

      // Cross-field consistency: force editorial when any blocking condition exists
      const requiresEditorialOnly = Boolean(
        result.namesAndCharacters && result.namesAndCharacters.requiresEditorialOnly
      );
      const highRiskContent = result.contentSafety && result.contentSafety.riskLevel === 'high';
      const releaseRequired = Boolean(result.modelReleaseRequired || result.propertyReleaseRequired);

      if (requiresEditorialOnly || highRiskContent || releaseRequired) {
        const reasons: string[] = [];
        if (result.modelReleaseRequired) {
          reasons.push('Recognizable person present (model release required)');
        }
        if (result.propertyReleaseRequired) {
          reasons.push('Recognizable private property/unique architecture present (property release required)');
        }
        if (requiresEditorialOnly) {
          reasons.push('Names/characters detected require editorial-only submission');
        }
        if (highRiskContent) {
          reasons.push('High content risk for commercial use');
        }

        const mergedReasons = Array.from(new Set([...(result.commercialSuitability?.reasons || []), ...reasons]));
        result.commercialSuitability = {
          isCommerciallySuitable: false,
          recommendedSubmissionType: 'editorial',
          reasons: mergedReasons,
        };
      }

      return result;
    } catch (parseError) {
      console.error('Editorial info JSON parsing failed:', parseError);
      console.log('Raw response text:', jsonText);
      throw new Error(`Failed to parse response as JSON: ${parseError instanceof Error ? parseError.message : 'Unknown error'}`);
    }

  } catch (error) {
    console.error('Editorial info analysis failed:', error);
    
    // Check if it's a safety-related error
    if (error instanceof Error) {
      if (error.message.includes('safety') || error.message.includes('SAFETY') || error.message.includes('blocked')) {
        
        // Return a safety-blocked response
        return {
          categories: ['Restricted'],
          modelReleaseRequired: true,
          modelReleaseReason: 'Content blocked by safety filters - manual review required',
          propertyReleaseRequired: false,
          propertyReleaseReason: 'Unable to analyze due to content restrictions',
          contentSafety: {
            contentConcerns: ['Blocked by AI safety filters'],
            riskLevel: 'high',
            explanation: 'This image was automatically flagged and blocked by AI safety systems, indicating it likely contains sensitive or inappropriate content that is not suitable for commercial stock photography.'
          },
          commercialSuitability: {
            isCommerciallySuitable: false,
            recommendedSubmissionType: 'editorial',
            reasons: ['Blocked by AI safety filters']
          },
          namesAndCharacters: {
            realPersonNamesDetected: [],
            celebrityOrPublicFigureReferences: [],
            fictionalCharacterReferences: [],
            artistNamesOrStyles: [],
            requiresEditorialOnly: true
          },
          aiDisclosure: {
            likelyAIGenerated: false,
            disclosureRecommended: false,
            suggestedCategory: 'Photo'
          },
          technicalFlags: {
            focusIssues: false,
            exposureIssues: false,
            compositionIssues: false,
            artifactsOrNoise: false,
            colorProfileIssues: false,
            explanation: 'Technical assessment unavailable due to safety block'
          },
          recommendations: {
            mustFixBeforeSubmission: ['Manual review required due to safety block'],
            niceToImprove: [],
            suggestedCategories: ['Editorial'],
            keywordHints: []
          }
        };
      }
    }
    
    throw error;
  }
};


export const enhanceImage = async (base64Image: string, mimeType: string, userPrompt: string): Promise<EnhancedImageData> => {
    
    const imagePart = fileToGenerativePart(base64Image, mimeType);
    const prompt = userPrompt || `Professionally enhance this image for a stock photo website. Improve lighting, color balance, sharpness, and overall impact to maximize its commercial appeal. Make it look vibrant and high-quality.`;
    
    try {
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
            parts: [
                imagePart,
                { text: prompt },
            ],
        },
        config: {
            responseModalities: [Modality.IMAGE, Modality.TEXT],
        },
    });

        // Log only critical response issues
        logCriticalResponseInfo(response, 'Image Enhancement');
        
        // Check for prompt-level blocking first
        if (response.promptFeedback && response.promptFeedback.blockReason) {
            console.error('Enhancement prompt blocked:', response.promptFeedback.blockReason);
            throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
        }

        // Check for safety filtering in enhancement
        if (response.candidates && response.candidates.length > 0) {
            const candidate = response.candidates[0];

            if (candidate.finishReason === 'SAFETY') {
                console.error('Image enhancement blocked by safety filters');
                throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
            }
        }

    let enhancedBase64 = '';
    let enhancedText = 'Enhancement complete.';

    for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
            enhancedBase64 = part.inlineData.data;
        } else if (part.text) {
            enhancedText = part.text;
        }
    }

    if (!enhancedBase64) {
        throw new Error('Image enhancement failed to return an image.');
    }

    return { base64: enhancedBase64, text: enhancedText };
        
    } catch (error) {
        console.error('Image enhancement failed:', error);
        
        if (error instanceof Error && (error.message.includes('safety') || error.message.includes('SAFETY'))) {
            throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
        }
        
        throw error;
    }
};

export const inpaintImage = async (base64Image: string, mimeType: string, maskBase64: string, userPrompt: string): Promise<EnhancedImageData> => {
    
    // Validate that we have a proper mask
    if (!maskBase64 || maskBase64.length < 100) {
        throw new Error('Invalid or empty mask provided');
    }

    // First, try the specialized inpainting approach
    try {
    const originalImagePart = fileToGenerativePart(base64Image, mimeType);
    // Support both raw base64 and data URLs for mask, detect mime type
    let maskData = maskBase64;
    let maskMimeType = 'image/png';
    const dataUrlMatch = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.*)$/i.exec(maskBase64);
    if (dataUrlMatch) {
        maskMimeType = dataUrlMatch[1];
        maskData = dataUrlMatch[2];
    }
    const maskImagePart = {
        inlineData: {
            data: maskData,
            mimeType: maskMimeType,
        },
    };
        
        // Enhanced prompt for better inpainting results with strong mask emphasis
        const enhancedPrompt = `CRITICAL: You are given an image and a mask. The mask shows white areas that should be edited and black areas that must remain completely unchanged. 

INSTRUCTIONS:
1. Only modify the WHITE areas in the mask
2. Keep ALL BLACK areas in the mask exactly the same as the original
3. Apply this change to the white areas: ${userPrompt}
4. Maintain the same style, lighting, and quality
5. The edited areas should blend seamlessly with the preserved areas

IMPORTANT: Do not change anything outside the white masked areas. The black areas must be pixel-perfect identical to the original.`;
        const textPart = { text: enhancedPrompt };

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
            parts: [
                originalImagePart,
                maskImagePart,
                textPart,
            ],
        },
        config: {
            responseModalities: [Modality.IMAGE, Modality.TEXT],
        },
    });

        // Safety checks similar to other image ops
        logCriticalResponseInfo(response, 'Mask Inpainting');
        if (response.promptFeedback && response.promptFeedback.blockReason) {
            throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
        }
        if (response.candidates && response.candidates[0] && response.candidates[0].finishReason === 'SAFETY') {
            throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
        }

    let inpaintedBase64 = '';
    let responseText = 'Inpainting complete.';

        // Search all candidates/parts; prefer the last/biggest inline image
        if (response.candidates && response.candidates.length > 0) {
            let bestImageData: string = '';
            for (const cand of response.candidates) {
                if (!cand?.content?.parts) continue;
                for (const part of cand.content.parts) {
                    if (part.inlineData && part.inlineData.data) {
                        const data = part.inlineData.data as string;
                        if (!bestImageData || data.length > bestImageData.length) {
                            bestImageData = data;
                        }
                    } else if (part.text && typeof part.text === 'string') {
                        responseText = part.text;
                    }
                }
            }
            inpaintedBase64 = bestImageData || '';
        } else {
            console.log('Unexpected inpainting response structure:', JSON.stringify(response, null, 2));
        }

    if (!inpaintedBase64) {
            throw new Error('Inpainting did not return an image, trying fallback approach');
    }

    return { base64: inpaintedBase64, text: responseText };
        
    } catch (error) {
        console.error('Inpainting failed:', error);
        
        // Only use fallback for specific types of errors, not for API/processing issues
        const errorMessage = error instanceof Error ? error.message : '';
        
        if (errorMessage.includes('CONTENT_BLOCKED') || errorMessage.includes('SAFETY')) {
            // Don't use fallback for content safety issues
            throw error;
        }
        
        if (errorMessage.includes('Invalid or empty mask')) {
            throw new Error('Please draw on the image to create a mask before applying edits.');
        }
        
        console.log('Attempting fallback enhancement method');
        
        // Fallback: Use regular enhancement with a descriptive prompt, but warn user
        const fallbackPrompt = `Edit this image with the following changes: ${userPrompt}. Focus on making targeted improvements while maintaining the overall image quality and style.`;
        
        try {
            const enhancementResult = await enhanceImage(base64Image, mimeType, fallbackPrompt);
            return {
                ...enhancementResult,
                text: `⚠️ Note: Mask-based editing failed, so the entire image was enhanced instead. Result: ${userPrompt}`
            };
        } catch (fallbackError) {
            console.error('Inpainting and fallback failed:', fallbackError);
            throw new Error(`Mask-based editing failed: ${errorMessage}. Alternative enhancement also failed: ${fallbackError instanceof Error ? fallbackError.message : 'Unknown error'}`);
        }
    }
};

// Extract "Suggestions for Improvement" section from analysis feedback using rule-based parsing
export const extractSuggestionsFromFeedback = (feedback: string): string => {
  if (!feedback) return '';
  
  // Try to find "Suggestions for Improvement" section
  const suggestionsPatterns = [
    /## Suggestions for Improvement\s*\n([\s\S]*?)(?=\n##|$)/i,
    /### Suggestions for Improvement\s*\n([\s\S]*?)(?=\n###|$)/i,
    /\*\*Suggestions for Improvement\*\*\s*\n([\s\S]*?)(?=\n\*\*|$)/i,
    /Suggestions for Improvement:?\s*\n([\s\S]*?)(?=\n[A-Z][^:]*:|$)/i,
    /suggestions?\s*for\s*improvement:?\s*\n([\s\S]*?)(?=\n[A-Z][^:]*:|$)/i
  ];
  
  for (const pattern of suggestionsPatterns) {
    const match = feedback.match(pattern);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  
  // Fallback: Look for improvement-related content in bullet points or numbered lists
  const improvementKeywords = ['improve', 'enhance', 'better', 'adjust', 'increase', 'decrease', 'add', 'remove', 'consider', 'try'];
  const lines = feedback.split('\n');
  const suggestionLines: string[] = [];
  
  for (const line of lines) {
    const cleanLine = line.trim().toLowerCase();
    if ((cleanLine.startsWith('- ') || cleanLine.startsWith('* ') || /^\d+\./.test(cleanLine)) &&
        improvementKeywords.some(keyword => cleanLine.includes(keyword))) {
      suggestionLines.push(line.trim());
    }
  }
  
  if (suggestionLines.length > 0) {
    return suggestionLines.join('\n');
  }
  
  // Last fallback: return last paragraph if it contains improvement keywords
  const paragraphs = feedback.split('\n\n').filter(p => p.trim());
  const lastParagraph = paragraphs[paragraphs.length - 1];
  if (lastParagraph && improvementKeywords.some(keyword => lastParagraph.toLowerCase().includes(keyword))) {
    return lastParagraph.trim();
  }
  
  // If no suggestions found, return empty string to use fallback prompt
  return '';
};

export const generateEnhancementPromptFromFeedback = async (suggestionsOnly: string): Promise<string> => {
  if (!suggestionsOnly.trim()) {
    // Fallback for when no suggestions are extracted
    return 'Enhance this image for professional stock photography use with improved lighting, color balance, and visual appeal.';
  }
  
  const prompt = `Based on the following specific improvement suggestions, create a single, concise, actionable instruction for an AI image editor. Combine all suggestions into one clear command. Do not add conversational text or introductions.

  Improvement Suggestions:
  ---
  ${suggestionsOnly}
  ---

  AI Editor Instruction:`;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
  });
  logCriticalResponseInfo(response, 'Generate Enhancement Prompt');
  if (response.promptFeedback?.blockReason) {
    throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
  }
  if (response.candidates?.[0]?.finishReason === 'SAFETY') {
    throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
  }

  return response.text.trim();
};

// Enhance a user-authored generation prompt to be more vivid and specific
export const enhancePrompt = async (userPrompt: string): Promise<string> => {
  const trimmed = (userPrompt || '').trim();
  if (!trimmed) return '';

  const system = `You enhance image generation prompts.
Rules:
- Keep the user's core idea intact.
- Add concise, concrete visual details (subject, setting, lighting, mood, lens/style, composition, color, time/weather) when missing.
- Respect neutrality: avoid copyrighted characters, logos, or brand names.
- Keep under 120 words. No lists. Output only the enhanced prompt text.`;

  const prompt = `${system}\n\nUser prompt:\n${trimmed}\n\nEnhanced prompt:`;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
  });
  logCriticalResponseInfo(response, 'Enhance Prompt');
  if (response.promptFeedback?.blockReason) {
    throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
  }
  if (response.candidates?.[0]?.finishReason === 'SAFETY') {
    throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
  }
  return response.text.trim();
};

export const generateImageFromText = async (params: GenerationParams): Promise<string[]> => {
  const { prompt, style, aspectRatio, quality, numberOfImages } = params;

  const fullPrompt = `A ${quality || 'high quality'}, ${style || 'professional'} stock photography image of: ${prompt}.`;
  
  try {
    const response = await ai.models.generateImages({
        model: 'imagen-4.0-generate-001',
        prompt: fullPrompt,
        config: {
          numberOfImages: numberOfImages || 1,
          outputMimeType: 'image/png',
          aspectRatio: aspectRatio === '16:9' ? '16:9' : 
                       aspectRatio === '9:16' ? '9:16' : 
                       aspectRatio === '4:3' ? '4:3' : 
                       '1:1',
        },
    });

    if (response.generatedImages && response.generatedImages.length > 0) {
      return response.generatedImages.map(img => img.image.imageBytes);
    }

    throw new Error('Image generation failed to return an image.');
    
  } catch (error) {
    console.error('Image generation failed:', error);
    
    if (error instanceof Error && (error.message.includes('safety') || error.message.includes('SAFETY'))) {
      throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
    }
    
    throw error;
  }
};

export const generateImageVariation = async (base64Image: string, mimeType: string, userPrompt: string, numberOfImages: number = 1): Promise<(string | Error)[]> => {
    const imagePart = fileToGenerativePart(base64Image, mimeType);
    const prompt = `You are an expert AI image editor. Re-imagine and completely transform the provided source image based *only* on the following instructions, creating a new visual. Preserve the core composition and subjects if possible, but apply a new style, theme, and details as described. Instructions: "${userPrompt}"`;

    const generateSingleVariation = async (): Promise<string> => {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: {
                parts: [
                    imagePart,
                    { text: prompt },
                ],
            },
            config: {
                responseModalities: [Modality.IMAGE, Modality.TEXT],
            },
        });

        logCriticalResponseInfo(response, 'Image Variation');

        if (response.promptFeedback?.blockReason) {
            console.error('Image variation prompt blocked:', response.promptFeedback.blockReason);
            throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
        }
        if (response.candidates?.[0]?.finishReason === 'SAFETY') {
            console.error('Image variation blocked by safety filters');
            throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
        }

        let newImageBase64 = '';
        if (response.candidates && response.candidates[0] && response.candidates[0].content && response.candidates[0].content.parts) {
            for (const part of response.candidates[0].content.parts) {
                if (part.inlineData) {
                    newImageBase64 = part.inlineData.data;
                }
            }
        }

        if (!newImageBase64) {
            throw new Error('Image variation failed to return an image.');
        }

        return newImageBase64;
    };
    
    const promises = Array(numberOfImages).fill(null).map(() => generateSingleVariation());
    const results = await Promise.allSettled(promises);
    
    return results.map(result => {
        if (result.status === 'fulfilled') {
            return result.value;
        }
        console.error('A single image variation failed:', result.reason);
        const error = result.reason instanceof Error ? result.reason : new Error(String(result.reason));
        if (error.message.includes('safety') || error.message.includes('SAFETY')) {
            return new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
        }
        return error;
    });
};

/**
 * Generate a new image by blending/combining multiple input images
 * @param images - Array of 2 images with base64 data and mimeType
 * @param userPrompt - User's custom prompt for how to combine the images
 * @param templateType - Optional preset template ('blend' | 'style-transfer' | 'combine')
 * @returns Promise with generated image base64
 */
export const generateMultiImageVariation = async (
    images: Array<{ base64: string; mimeType: string }>,
    userPrompt: string,
    templateType?: 'blend' | 'style-transfer' | 'combine'
): Promise<EnhancedImageData> => {
    if (images.length !== 2) {
        throw new Error('Multi-image variation requires exactly 2 input images');
    }

    // Build template-based prompt prefix
    let promptPrefix = '';
    switch (templateType) {
        case 'blend':
            promptPrefix = 'Create a seamless blend of these two images, combining their visual elements, colors, and composition into a unified artistic result. ';
            break;
        case 'style-transfer':
            promptPrefix = 'Apply the artistic style, color palette, and aesthetic from Image 2 to the content and composition of Image 1. ';
            break;
        case 'combine':
            promptPrefix = 'Combine key elements, subjects, and interesting features from both images into a single cohesive new image. ';
            break;
        default:
            promptPrefix = 'Using both reference images as inspiration, ';
    }

    const fullPrompt = `You are an expert AI image compositor. You have been provided with exactly 2 reference images BEFORE this text prompt.

IMAGE ORDER:
- IMAGE 1: The FIRST image you received (provided in position 1)
- IMAGE 2: The SECOND image you received (provided in position 2)

${promptPrefix}

User Instructions: "${userPrompt}"

IMPORTANT REQUIREMENTS:
- Create a completely new, unified image that incorporates elements from both sources
- Maintain high visual quality and photorealistic appearance
- Ensure all elements blend naturally without obvious seams or artifacts
- Preserve the resolution and clarity of the source images
- Output should be a single, cohesive image
- CRITICAL: Respect the image numbering - Image 1 = first input, Image 2 = second input`;

    // Create image parts for both inputs
    // IMPORTANT: Order matters! images[0] = Image 1, images[1] = Image 2
    const imagePart1 = fileToGenerativePart(images[0].base64, images[0].mimeType);
    const imagePart2 = fileToGenerativePart(images[1].base64, images[1].mimeType);

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: {
                parts: [
                    imagePart1,
                    imagePart2,
                    { text: fullPrompt },
                ],
            },
            config: {
                responseModalities: [Modality.IMAGE, Modality.TEXT],
            },
        });

        logCriticalResponseInfo(response, 'Multi-Image Variation');

        // Safety checks
        if (response.promptFeedback?.blockReason) {
            console.error('Multi-image variation prompt blocked:', response.promptFeedback.blockReason);
            throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
        }
        if (response.candidates?.[0]?.finishReason === 'SAFETY') {
            console.error('Multi-image variation blocked by safety filters');
            throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
        }

        // Extract generated image and text
        let generatedBase64 = '';
        let responseText = 'Multi-image variation complete.';

        if (response.candidates && response.candidates.length > 0) {
            let bestImageData = '';
            for (const cand of response.candidates) {
                if (!cand?.content?.parts) continue;
                for (const part of cand.content.parts) {
                    if (part.inlineData && part.inlineData.data) {
                        const data = part.inlineData.data as string;
                        if (!bestImageData || data.length > bestImageData.length) {
                            bestImageData = data;
                        }
                    } else if (part.text && typeof part.text === 'string') {
                        responseText = part.text;
                    }
                }
            }
            generatedBase64 = bestImageData;
        }

        if (!generatedBase64) {
            throw new Error('Multi-image variation failed to return an image.');
        }

        return {
            base64: generatedBase64,
            text: responseText,
        };
    } catch (error) {
        console.error('Multi-image variation failed:', error);
        if (error instanceof Error && (error.message.includes('safety') || error.message.includes('SAFETY'))) {
            throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
        }
        throw error;
    }
};

// Q&A Chat Functions
export const answerQuestion = async (
  question: string, 
  chatHistory: ChatMessage[] = [],
  imageContext?: { base64: string; mimeType: string; fileName: string }
): Promise<string> => {
  try {
    // Retrieve guide context (RAG)
    const topContext = await retrieveRelevantContext(question, 5);
    const ragContext = topContext && topContext.length > 0
      ? `\nKnowledge Base Context (use for reference; do not quote verbatim):\n---\n${topContext.join('\n---\n')}\n---\n`
      : '';
    // Build conversation context from chat history
    let conversationContext = '';
    if (chatHistory.length > 0) {
      conversationContext = chatHistory
        .slice(-10) // Keep last 10 messages for context
        .map(msg => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`)
        .join('\n');
    }

    // Create the system prompt based on context
    const systemPrompt = `You are Stokkie Assistant, an expert consultant for stock photography contributors. You specialize in helping photographers and content creators succeed on platforms like Adobe Stock, Shutterstock, Getty Images, and Unsplash.

Your expertise includes:
- Image composition, lighting, and technical quality assessment
- SEO optimization for stock photography (titles, descriptions, keywords)
- Legal requirements (model releases, property releases, licensing)
- Market trends and commercial viability
- Technical photography guidance (camera settings, editing techniques)
- Platform-specific submission guidelines and best practices
- Monetization strategies for stock photography
- AI-assisted content creation and enhancement

${conversationContext ? `\nConversation Context:\n${conversationContext}\n` : ''}
${ragContext}

IMPORTANT RESPONSE GUIDELINES:
1. **Be Direct and Concise**: Answer the user's specific question directly without unnecessary elaboration
2. **Match the Request**: If they ask for a simple caption, give 2-3 caption options, not a full analysis
3. **Only Provide Extended Advice When Asked**: Don't give unsolicited SEO tips, keyword lists, or submission guidelines unless specifically requested
4. **Ask Before Expanding**: If you think additional advice would be helpful, ask "Would you like me to provide more detailed SEO and submission advice for this image?"
5. **Keep It Natural**: Respond conversationally, not like a manual or tutorial

Examples:
- Question: "Give me a caption for this image" → Answer: 2-3 caption options, then stop
- Question: "How should I optimize this for stock sites?" → Answer: Full SEO and optimization advice
- Question: "What's wrong with my composition?" → Answer: Specific composition feedback

Please provide helpful, accurate responses that match the user's request level.`;

    const parts: any[] = [{ text: systemPrompt }];

    // Add image context if provided
    if (imageContext) {
      parts.unshift(fileToGenerativePart(imageContext.base64, imageContext.mimeType));
      parts.push({ 
        text: `User has shared an image (${imageContext.fileName}) and asks: ${question}` 
      });
    } else {
      parts.push({ text: `User question: ${question}` });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: { parts },
    });

    // Log only critical response issues
    logCriticalResponseInfo(response, 'Q&A Response');
    
    // Check for prompt-level blocking
    if (response.promptFeedback?.blockReason) {
      console.error('Q&A prompt blocked:', response.promptFeedback.blockReason);
      throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
    }

    // Check for safety filtering
    if (response.candidates && response.candidates.length > 0) {
      const candidate = response.candidates[0];
      
      if (candidate.finishReason === 'SAFETY') {
        console.warn('Q&A response blocked by safety filters');
        throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
      }
    }
    
    return response.text;
    
  } catch (error) {
    console.error('Q&A response failed:', error);
    
    if (error instanceof Error && (error.message.includes('safety') || error.message.includes('SAFETY'))) {
      throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
    }
    
    throw error;
  }
};

// RAG-enabled answering that returns both answer and retrieved context
export const answerQuestionWithContext = async (
  question: string,
  chatHistory: ChatMessage[] = [],
  imageContext?: { base64: string; mimeType: string; fileName: string }
): Promise<{ answer: string; retrievedContext: string[] }> => {
  const topContext = await retrieveRelevantContext(question, 5);
  const ragContext = topContext && topContext.length > 0
    ? `\nKnowledge Base Context (use for reference; do not quote verbatim):\n---\n${topContext.join('\n---\n')}\n---\n`
    : '';

  const parts: any[] = [];
  let conversationContext = '';
  if (chatHistory.length > 0) {
    conversationContext = chatHistory
      .slice(-10)
      .map(msg => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`)
      .join('\n');
  }

  const systemPrompt = `You are Stokkie Assistant, an expert consultant for stock photography contributors. Be direct and concise.\n${conversationContext ? `\nConversation Context:\n${conversationContext}\n` : ''}${ragContext}`;

  if (imageContext) {
    parts.push(fileToGenerativePart(imageContext.base64, imageContext.mimeType));
    parts.push({ text: systemPrompt });
    parts.push({ text: `User has shared an image (${imageContext.fileName}) and asks: ${question}` });
  } else {
    parts.push({ text: systemPrompt });
    parts.push({ text: `User question: ${question}` });
  }

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: { parts },
  });
  logCriticalResponseInfo(response, 'Q&A With Context');
  if (response.promptFeedback?.blockReason) {
    throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
  }
  if (response.candidates?.[0]?.finishReason === 'SAFETY') {
    throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
  }
  return { answer: response.text, retrievedContext: topContext };
};

export const generateSessionTitle = async (firstQuestion: string): Promise<string> => {
  try {
    const prompt = `Based on this first question from a stock photography contributor, generate a short, descriptive title (max 6 words) for their chat session. Focus on the main topic or need.

Question: "${firstQuestion}"

Generate only the title, no additional text.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    logCriticalResponseInfo(response, 'Generate Session Title');
    if (response.promptFeedback?.blockReason) {
      throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
    }
    if (response.candidates?.[0]?.finishReason === 'SAFETY') {
      throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
    }

    return response.text.trim().replace(/['"]/g, '');
    
  } catch (error) {
    console.error('Session title generation failed:', error);
    // Fallback to a generic title
    return 'Stock Photography Help';
  }
};

// --- Asset Generator Functions ---
export const analyzeImageStyle = async (base64Image: string, mimeType: string): Promise<string> => {
  const imagePart = fileToGenerativePart(base64Image, mimeType);
  const prompt = `You are a senior art director and style expert. Analyze the provided image and describe its artistic style in meticulous detail. Your analysis will be used to generate new assets in the same style. Cover the following aspects:

- **Artistic Medium**: (e.g., digital painting, 3D render, pixel art, watercolor, vector illustration)
- **Genre/Theme**: (e.g., sci-fi, fantasy, cute, corporate, minimalist, retro)
- **Color Palette**: Describe the dominant colors, their saturation, and the overall color harmony (e.g., pastel, vibrant, monochromatic).
- **Lighting**: (e.g., soft and diffused, dramatic high-contrast, backlit, ambient occlusion)
- **Mood/Aesthetic**: (e.g., whimsical, serious, futuristic, nostalgic, clean)
- **Texture/Materials**: Describe the surface qualities (e.g., glossy, matte, painterly brushstrokes, metallic).
- **Line Work**: If applicable, describe the lines (e.g., clean and sharp, sketchy, no outlines).
- **Key Identifiers**: What makes this style unique? Mention any specific artistic influences if you can identify them.

Provide a comprehensive but concise paragraph summarizing the style.`;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: { parts: [imagePart, { text: prompt }] },
  });
  logCriticalResponseInfo(response, 'Analyze Image Style');
  if (response.promptFeedback?.blockReason) {
    throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
  }
  if (response.candidates?.[0]?.finishReason === 'SAFETY') {
    throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
  }

  return response.text.trim();
};

export const createMasterPromptForAssetGeneration = async (styleDescription: string): Promise<string> => {
  const prompt = `Based on the following detailed style description, create a single, powerful, and effective prompt for an AI image generator. This prompt will be used to create new assets that perfectly match this style.

The prompt must:
1. Be a single, coherent paragraph.
2. Incorporate all key details from the style description.
3. Include a placeholder, exactly as written: \`[OBJECT]\`, which will be replaced by the name of the asset to be generated.
4. Explicitly instruct the AI to generate the asset isolated on a clean, simple, neutral, or transparent background, suitable for use in a game or design project.

**Style Description:**
---
${styleDescription}
---

Now, generate the master prompt.`;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
  });
  logCriticalResponseInfo(response, 'Create Master Prompt');
  if (response.promptFeedback?.blockReason) {
    throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
  }
  if (response.candidates?.[0]?.finishReason === 'SAFETY') {
    throw new Error('CONTENT_BLOCKED_BY_SAFETY_FILTERS');
  }

  return response.text.trim();
};

export const suggestRelatedObjects = async (base64Image: string, mimeType: string): Promise<string[]> => {
  const imagePart = fileToGenerativePart(base64Image, mimeType);
  const prompt = `Analyze the main subject in this image. Based on that subject, suggest a list of 5-7 other related objects or items that would exist in the same environment or context. For example, if the image contains a 'sword', suggest 'shield', 'helmet', 'armor', 'castle'. If it's a 'teacup', suggest 'saucer', 'teapot', 'spoon', 'biscuit'. Respond with a JSON object containing a single key "suggestions" which is an array of strings.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: { parts: [imagePart, { text: prompt }] },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ["suggestions"],
        },
      },
    });

    const jsonText = response.text.trim();
    const result = JSON.parse(jsonText);
    return result.suggestions || [];
  } catch (error) {
    console.error('Failed to suggest related objects:', error);
    return []; // Return empty array on failure
  }
};