
import { GoogleGenAI, Type, Modality } from "@google/genai";
import type { ImageMetadata, EnhancedImageData, EditorialInfo, ColorAdjustments } from '../types';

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

export const analyzeImage = async (base64Image: string, mimeType: string): Promise<string> => {
  const imagePart = fileToGenerativePart(base64Image, mimeType);
  const prompt = `You are a professional photo critic for a major stock photography platform like Getty Images or Adobe Stock. Analyze the following image. Provide constructive feedback on its strengths and weaknesses in terms of composition, lighting, subject, focus, color, and commercial viability. Offer specific, actionable suggestions for improvement to make it a best-seller. Format your response in markdown with sections for 'Strengths', 'Weaknesses', and 'Suggestions for Improvement'.`;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: { parts: [imagePart, { text: prompt }] },
  });
  
  return response.text;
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

  const jsonText = response.text.trim();
  return JSON.parse(jsonText) as ImageMetadata;
};

export const generateEditorialInfo = async (base64Image: string, mimeType: string): Promise<EditorialInfo> => {
  const imagePart = fileToGenerativePart(base64Image, mimeType);
  const prompt = `You are a legal and editorial expert for a stock photo agency. Analyze this image and provide the following information:
1.  **categories**: Suggest 3-5 suitable categories from this list: People, Business, Technology, Health, Nature, Food, Travel, Lifestyle, Abstract, Education, Animals.
2.  **modelReleaseRequired**: Determine if a model release is likely required (true/false). A release is needed for any recognizable person's face.
3.  **modelReleaseReason**: Briefly explain your decision for the model release.
4.  **propertyReleaseRequired**: Determine if a property release is likely required (true/false). A release is needed for recognizable private property, logos, trademarks, or unique architecture.
5.  **propertyReleaseReason**: Briefly explain your decision for the property release.`;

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
        },
        required: ["categories", "modelReleaseRequired", "modelReleaseReason", "propertyReleaseRequired", "propertyReleaseReason"],
      },
    },
  });

  const jsonText = response.text.trim();
  return JSON.parse(jsonText) as EditorialInfo;
};


export const enhanceImage = async (base64Image: string, mimeType: string, userPrompt: string): Promise<EnhancedImageData> => {
    const imagePart = fileToGenerativePart(base64Image, mimeType);
    const prompt = userPrompt || `Professionally enhance this image for a stock photo website. Improve lighting, color balance, sharpness, and overall impact to maximize its commercial appeal. Make it look vibrant and high-quality.`;
    
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image-preview',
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
    
    // FIX: Add missing 'adjustments' property to match EnhancedImageData type
    return { base64: enhancedBase64, text: enhancedText, adjustments: { brightness: 100, contrast: 100, saturation: 100, hue: 0 } };
};

export const inpaintImage = async (base64Image: string, mimeType: string, maskBase64: string, userPrompt: string): Promise<EnhancedImageData> => {
    console.log('Starting inpainting process...');
    console.log('User prompt:', userPrompt);
    console.log('Image type:', mimeType);
    console.log('Mask data length:', maskBase64.length);

    // First, try the specialized inpainting approach
    try {
        const originalImagePart = fileToGenerativePart(base64Image, mimeType);
        const maskImagePart = {
            inlineData: {
                data: maskBase64,
                mimeType: 'image/png',
            },
        };
        
        // Enhanced prompt for better inpainting results
        const enhancedPrompt = `Please edit this image by modifying only the masked areas. ${userPrompt}. Keep the rest of the image unchanged and maintain the same style, lighting, and quality.`;
        const textPart = { text: enhancedPrompt };

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image-preview',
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

        console.log('Response received, processing...');
        
        let inpaintedBase64 = '';
        let responseText = 'Inpainting complete.';

        if (response.candidates && response.candidates[0] && response.candidates[0].content && response.candidates[0].content.parts) {
            for (const part of response.candidates[0].content.parts) {
                if (part.inlineData) {
                    inpaintedBase64 = part.inlineData.data;
                    console.log('Found image in response');
                } else if (part.text) {
                    responseText = part.text;
                    console.log('Response text:', part.text);
                }
            }
        } else {
            console.log('Unexpected response structure:', JSON.stringify(response, null, 2));
        }

        if (!inpaintedBase64) {
            console.log('No image returned from inpainting, falling back to enhancement approach');
            throw new Error('Inpainting did not return an image, trying fallback approach');
        }

        return { base64: inpaintedBase64, text: responseText, adjustments: { brightness: 100, contrast: 100, saturation: 100, hue: 0 } };
        
    } catch (error) {
        console.log('Inpainting failed, attempting fallback enhancement approach:', error);
        
        // Fallback: Use regular enhancement with a descriptive prompt
        const fallbackPrompt = `Edit this image with the following changes: ${userPrompt}. Focus on making targeted improvements while maintaining the overall image quality and style.`;
        
        try {
            const enhancementResult = await enhanceImage(base64Image, mimeType, fallbackPrompt);
            return {
                ...enhancementResult,
                text: `Applied changes: ${userPrompt} (Note: Used enhancement method as fallback for inpainting)`
            };
        } catch (fallbackError) {
            console.error('Both inpainting and fallback enhancement failed:', fallbackError);
            throw new Error(`Inpainting failed: ${error instanceof Error ? error.message : 'Unknown error'}. Fallback enhancement also failed: ${fallbackError instanceof Error ? fallbackError.message : 'Unknown error'}`);
        }
    }
};

export const generateEnhancementPromptFromFeedback = async (feedback: string): Promise<string> => {
  const prompt = `Based on the following image analysis feedback, create a concise, actionable instruction for an AI image editor. The instruction should be a single command summarizing the "Suggestions for Improvement". Do not add any conversational text or introductions.

  Feedback:
  ---
  ${feedback}
  ---

  AI Editor Instruction:`;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
  });

  return response.text.trim();
};
