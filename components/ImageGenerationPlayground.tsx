import React, { useState, useRef } from 'react';
import { GeneratedImage, GenerationParams } from '../types';
import { generateImageFromText } from '../services/geminiService';
import { XMarkIcon } from './icons';

interface ImageGenerationPlaygroundProps {
  generatedImages: GeneratedImage[];
  onImageGenerated: (image: GeneratedImage) => void;
  onImageUpdate: (id: string, updates: Partial<GeneratedImage>) => void;
  onImageDelete: (id: string) => void;
  onEditWithAI: (image: GeneratedImage) => void;
  isGenerating: boolean;
  setIsGenerating: (value: boolean) => void;
  setError: (error: string | null) => void;
}

export const ImageGenerationPlayground: React.FC<ImageGenerationPlaygroundProps> = ({
  generatedImages,
  onImageGenerated,
  onImageUpdate,
  onImageDelete,
  onEditWithAI,
  isGenerating,
  setIsGenerating,
  setError
}) => {
  const [prompt, setPrompt] = useState('');
  const [generationParams, setGenerationParams] = useState<GenerationParams>({
    prompt: '',
    style: 'professional',
    aspectRatio: '1:1',
    quality: 'high'
  });
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleGenerateImage = async () => {
    if (!prompt.trim()) {
      setError('Please enter a prompt to generate an image.');
      return;
    }

    const newImageId = `generated-${Date.now()}`;
    const newImage: GeneratedImage = {
      id: newImageId,
      prompt: prompt.trim(),
      base64: '',
      timestamp: new Date(),
      status: 'processing',
      error: null
    };

    // Add the image to the list immediately to show it's being processed
    onImageGenerated(newImage);
    setIsGenerating(true);
    setError(null);

    try {
      const generatedBase64 = await generateImageFromText(prompt.trim());
      
      // Update the image with the generated content
      onImageUpdate(newImageId, {
        base64: generatedBase64,
        status: 'complete'
      });
    } catch (err) {
      console.error('Image generation failed:', err);
      
      let errorMessage = 'Image generation failed. Please try again.';
      if (err instanceof Error) {
        if (err.message.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS')) {
          errorMessage = '🚫 Content Generation Restricted: The prompt violates safety policies. Please try a different description.';
        } else {
          errorMessage = err.message;
        }
      }
      
      onImageUpdate(newImageId, {
        status: 'error',
        error: errorMessage
      });
      setError(errorMessage);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadImage = (image: GeneratedImage) => {
    if (!image.base64) return;
    
    try {
      const link = document.createElement('a');
      link.href = `data:image/png;base64,${image.base64}`;
      link.download = `generated-image-${image.id}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('Download failed:', err);
      setError('Failed to download image.');
    }
  };

  const handleDeleteImage = (imageId: string) => {
    if (window.confirm('Are you sure you want to delete this generated image? This action cannot be undone.')) {
      onImageDelete(imageId);
    }
  };

  const handleEditImage = (image: GeneratedImage) => {
    onEditWithAI(image);
  };

  const examplePrompts = [
    "A modern office workspace with natural lighting and plants",
    "A diverse team of professionals collaborating around a conference table",
    "Fresh vegetables and fruits arranged on a clean white background",
    "A scenic mountain landscape during golden hour",
    "A minimalist home office setup with a laptop and coffee cup",
    "A person typing on a laptop in a cozy cafe environment"
  ];


  return (
    <div className="w-full max-w-6xl mx-auto">
      {/* Generation Controls */}
      <div className="bg-black/20 backdrop-blur-lg border border-slate-700/80 rounded-2xl p-6 mb-6 shadow-xl shadow-black/20">
        <h2 className="text-2xl font-bold text-slate-100 mb-4">🎨 AI Image Generation Playground</h2>
        
        <div className="space-y-4">
          <div>
            <label htmlFor="prompt" className="block text-sm font-medium text-sky-400 mb-2">
              Describe the image you want to create:
            </label>
            <textarea
              id="prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the image you want to generate in detail..."
              rows={3}
              className="w-full px-3 py-2 bg-black/20 border border-slate-700/80 rounded-md text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 resize-none"
              disabled={isGenerating}
            />
          </div>

          {/* Generation Parameters */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Style</label>
              <select
                value={generationParams.style}
                onChange={(e) => setGenerationParams(prev => ({ ...prev, style: e.target.value }))}
                className="w-full px-3 py-2 bg-black/20 border border-slate-700/80 rounded-md text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50"
                disabled={isGenerating}
              >
                <option value="professional">Professional</option>
                <option value="artistic">Artistic</option>
                <option value="photorealistic">Photorealistic</option>
                <option value="minimalist">Minimalist</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Aspect Ratio</label>
              <select
                value={generationParams.aspectRatio}
                onChange={(e) => setGenerationParams(prev => ({ ...prev, aspectRatio: e.target.value }))}
                className="w-full px-3 py-2 bg-black/20 border border-slate-700/80 rounded-md text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50"
                disabled={isGenerating}
              >
                <option value="1:1">Square (1:1)</option>
                <option value="16:9">Landscape (16:9)</option>
                <option value="9:16">Portrait (9:16)</option>
                <option value="4:3">Standard (4:3)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Quality</label>
              <select
                value={generationParams.quality}
                onChange={(e) => setGenerationParams(prev => ({ ...prev, quality: e.target.value }))}
                className="w-full px-3 py-2 bg-black/20 border border-slate-700/80 rounded-md text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50"
                disabled={isGenerating}
              >
                <option value="high">High Quality</option>
                <option value="standard">Standard</option>
                <option value="fast">Fast Generation</option>
              </select>
            </div>
          </div>

          <button
            onClick={handleGenerateImage}
            disabled={isGenerating || !prompt.trim()}
            className="w-full bg-gradient-to-r from-violet-600 to-purple-600 text-white font-semibold px-6 py-3 rounded-md shadow-md shadow-violet-500/20 hover:shadow-lg hover:shadow-violet-500/40 hover:from-violet-700 hover:to-purple-700 transition-all disabled:from-slate-600 disabled:to-slate-700 disabled:cursor-not-allowed"
          >
            {isGenerating ? (
              <div className="flex items-center justify-center space-x-2">
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                <span>Generating Image...</span>
              </div>
            ) : (
              'Generate Image'
            )}
          </button>
        </div>

        {/* Example Prompts */}
        <div className="mt-6">
          <h3 className="text-sm font-medium text-slate-300 mb-2">Example prompts to try:</h3>
          <div className="flex flex-wrap gap-2">
            {examplePrompts.map((example, index) => (
              <button
                key={index}
                onClick={() => setPrompt(example)}
                disabled={isGenerating}
                className="text-xs bg-white/10 hover:bg-white/20 text-slate-300 px-3 py-1 rounded-full transition-all disabled:opacity-50 disabled:cursor-not-allowed border border-slate-600/60"
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Generated Images Gallery */}
      <div className="bg-black/20 backdrop-blur-lg border border-slate-700/80 rounded-2xl p-6 shadow-xl shadow-black/20">
        <h3 className="text-xl font-bold text-slate-100 mb-4">Generated Images ({generatedImages.length})</h3>
        
        {generatedImages.length === 0 ? (
          <div className="text-center py-12 text-slate-400">
            <div className="text-6xl mb-4">🖼️</div>
            <p className="text-lg">No images generated yet</p>
            <p className="text-sm">Use the form above to create your first AI-generated image</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {generatedImages.map((image) => (
              <div key={image.id} className="bg-black/30 border border-slate-700/80 rounded-lg overflow-hidden backdrop-blur-sm relative group">
                {/* Delete button - only show for completed images */}
                {image.status === 'complete' && image.base64 && (
                  <button
                    onClick={() => handleDeleteImage(image.id)}
                    className="absolute top-2 right-2 z-10 bg-red-500/80 hover:bg-red-500 text-white rounded-full p-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200 shadow-lg"
                    title="Delete image"
                  >
                    <XMarkIcon className="w-4 h-4" />
                  </button>
                )}
                
                <div className="aspect-square bg-black/40 flex items-center justify-center">
                  {image.status === 'processing' ? (
                    <div className="text-center">
                      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-violet-500 mx-auto mb-2"></div>
                      <p className="text-sm text-slate-300">Generating...</p>
                    </div>
                  ) : image.status === 'error' ? (
                    <div className="text-center text-red-400 p-4">
                      <div className="text-3xl mb-2">❌</div>
                      <p className="text-sm">{image.error || 'Generation failed'}</p>
                    </div>
                  ) : image.base64 ? (
                    <img
                      src={`data:image/png;base64,${image.base64}`}
                      alt={image.prompt}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-slate-500">No image</div>
                  )}
                </div>
                
                <div className="p-4">
                  <p className="text-sm text-slate-200 mb-2 line-clamp-2">{image.prompt}</p>
                  <p className="text-xs text-slate-400 mb-3">
                    {image.timestamp.toLocaleString()}
                  </p>
                  
                  {image.status === 'complete' && image.base64 && (
                    <div className="space-y-2">
                      <button
                        onClick={() => handleDownloadImage(image)}
                        className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 text-white px-3 py-2 rounded text-sm font-medium shadow-md shadow-emerald-500/20 hover:shadow-lg hover:shadow-emerald-500/40 hover:from-emerald-700 hover:to-teal-700 transition-all"
                      >
                        Download
                      </button>
                      <button
                        onClick={() => handleEditImage(image)}
                        className="w-full bg-gradient-to-r from-violet-600 to-purple-600 text-white px-3 py-2 rounded text-sm font-medium shadow-md shadow-violet-500/20 hover:shadow-lg hover:shadow-violet-500/40 hover:from-violet-700 hover:to-purple-700 transition-all"
                      >
                        🎨 Edit with AI
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
