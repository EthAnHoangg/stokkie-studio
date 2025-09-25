import React, { useState, useCallback } from 'react';
// FIX: Changed GeneratedAsset to GeneratedImage, as GeneratedAsset is not an exported member of ../types.
import { ImageFile, StyleAnalysis, GeneratedImage, GenerationParams } from '../types';
import { analyzeImageStyle, createMasterPromptForAssetGeneration, generateImageFromText } from '../services/geminiService';
import { UploadIcon, WandSparklesIcon, XMarkIcon, ResetIcon } from './icons';

// --- Helper Function ---
const fileToBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = (error) => reject(error);
  });
  
// --- Sub-components ---

interface AssetUploaderProps {
  onImageUpload: (file: File) => void;
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

const AssetUploader: React.FC<AssetUploaderProps> = ({ onImageUpload, setIsLoading, setError }) => {
  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Basic validation
      if (!file.type.startsWith('image/')) {
        setError('Please upload a valid image file.');
        return;
      }
      if (file.size > 20 * 1024 * 1024) { // 20MB limit
        setError('File is too large. Maximum size is 20MB.');
        return;
      }
      
      try {
        setIsLoading(true);
        setError(null);
        onImageUpload(file);
      } catch (err) {
        setError('Failed to read the image file.');
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="flex flex-col items-center justify-center bg-black/25 backdrop-blur-lg border border-slate-600/60 rounded-2xl p-12 text-center transition-all duration-300 hover:border-slate-500/80 hover:bg-black/35 hover:shadow-xl hover:shadow-teal-500/10">
        <WandSparklesIcon className="w-16 h-16 text-teal-400 mb-4 drop-shadow-lg" />
        <h2 className="text-2xl font-bold text-slate-100 mb-2">Upload a Style Reference Image</h2>
        <p className="text-slate-400 mb-6">The AI will analyze its style to generate new assets.</p>
        <label htmlFor="asset-file-upload" className="cursor-pointer bg-gradient-to-r from-teal-600 to-green-500 text-white font-semibold px-6 py-3 rounded-lg shadow-lg shadow-teal-500/25 hover:from-teal-700 hover:to-green-600 hover:shadow-teal-500/40 transition-all duration-300 transform hover:scale-105">
          Select Image
        </label>
        <input id="asset-file-upload" type="file" className="hidden" accept="image/jpeg,image/png,image/webp" onChange={handleFileChange} />
      </div>
    </div>
  );
};

// --- Main Component ---
export const AssetGenerator: React.FC<{ setError: (error: string | null) => void }> = ({ setError }) => {
  const [referenceImage, setReferenceImage] = useState<ImageFile | null>(null);
  const [styleAnalysis, setStyleAnalysis] = useState<StyleAnalysis | null>(null);
  // FIX: Changed GeneratedAsset to GeneratedImage to match the available type in ../types.
  const [generatedAssets, setGeneratedAssets] = useState<GeneratedImage[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [assetInput, setAssetInput] = useState('');

  const handleImageUpload = useCallback(async (file: File) => {
    const base64 = await fileToBase64(file);
    const imageFile: ImageFile = {
      file,
      previewUrl: URL.createObjectURL(file),
      base64,
      mimeType: file.type,
    };
    setReferenceImage(imageFile);
    
    // Trigger analysis
    setIsAnalyzing(true);
    setError(null);
    try {
      const description = await analyzeImageStyle(base64, file.type);
      const masterPrompt = await createMasterPromptForAssetGeneration(description);
      setStyleAnalysis({ description, masterPrompt });
    } catch (err) {
      console.error('Style analysis failed:', err);
      setError(err instanceof Error ? err.message : 'Failed to analyze image style.');
      setReferenceImage(null); // Reset on failure
    } finally {
      setIsAnalyzing(false);
    }
  }, [setError]);

  const handleGenerateAsset = useCallback(async () => {
    if (!assetInput.trim() || !styleAnalysis) return;

    const object = assetInput.trim();
    const newAssetId = `asset-${Date.now()}`;
    // FIX: Changed GeneratedAsset to GeneratedImage to correctly type the new asset object.
    const newAsset: GeneratedImage = {
      id: newAssetId,
      prompt: styleAnalysis.masterPrompt.replace('[OBJECT]', object),
      object,
      base64: '',
      timestamp: new Date(),
      status: 'processing',
      error: null,
    };

    setGeneratedAssets(prev => [newAsset, ...prev]);
    setIsGenerating(true);
    setError(null);
    setAssetInput('');

    try {
      const generationParams: GenerationParams = {
        prompt: newAsset.prompt,
        aspectRatio: '1:1',
      };
      const generatedBase64 = await generateImageFromText(generationParams);
      
      // FIX: The generateImageFromText function returns an array of strings. Use the first element for the single asset's base64 property.
      setGeneratedAssets(prev => prev.map(asset => 
        asset.id === newAssetId ? { ...asset, base64: generatedBase64[0], status: 'complete' } : asset
      ));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to generate asset.';
      setError(errorMessage);
      setGeneratedAssets(prev => prev.map(asset => 
        asset.id === newAssetId ? { ...asset, status: 'error', error: errorMessage } : asset
      ));
    } finally {
      setIsGenerating(false);
    }
  }, [assetInput, styleAnalysis, setError]);

  const handleReset = () => {
    if (referenceImage) {
      URL.revokeObjectURL(referenceImage.previewUrl);
    }
    setReferenceImage(null);
    setStyleAnalysis(null);
    setGeneratedAssets([]);
    setAssetInput('');
    setError(null);
  };

  // FIX: Changed GeneratedAsset to GeneratedImage in function parameter to match the state type.
  const handleDownloadAsset = (asset: GeneratedImage) => {
    if (!asset.base64) return;
    const link = document.createElement('a');
    link.href = `data:image/png;base64,${asset.base64}`;
    link.download = `${asset.object.replace(/\s+/g, '_')}-${asset.id}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };


  if (!referenceImage) {
    return <AssetUploader onImageUpload={handleImageUpload} isLoading={isUploading} setIsLoading={setIsUploading} setError={setError} />;
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: Reference & Analysis */}
        <div className="bg-black/20 backdrop-blur-lg border border-slate-700/80 rounded-2xl p-6 space-y-4">
            <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold text-slate-100">Style Reference</h2>
                 <button onClick={handleReset} className="flex items-center gap-2 bg-white/10 text-slate-300 font-semibold py-2 px-4 rounded-lg hover:bg-white/20 transition-colors border border-slate-700">
                    <ResetIcon className="w-5 h-5"/>
                    Start Over
                </button>
            </div>
            <div className="aspect-square rounded-lg overflow-hidden border-2 border-slate-700">
                <img src={referenceImage.previewUrl} alt="Style Reference" className="w-full h-full object-cover" />
            </div>
            <div className="bg-black/30 p-4 rounded-lg border border-slate-700">
                <h3 className="text-lg font-semibold text-teal-300 mb-2">AI Style Analysis</h3>
                {isAnalyzing ? (
                    <div className="flex items-center gap-2 text-slate-400">
                         <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-teal-400"></div>
                         <span>Analyzing style...</span>
                    </div>
                ) : (
                    <p className="text-sm text-slate-300 leading-relaxed">{styleAnalysis?.description}</p>
                )}
            </div>
        </div>

        {/* Right Column: Generation */}
        <div className="bg-black/20 backdrop-blur-lg border border-slate-700/80 rounded-2xl p-6 flex flex-col">
            <h2 className="text-xl font-bold text-slate-100 mb-4">Asset Generation</h2>
            <div className="mb-4">
                 <div className="flex gap-2">
                    <input
                        type="text"
                        value={assetInput}
                        onChange={(e) => setAssetInput(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && handleGenerateAsset()}
                        placeholder="e.g., a treasure chest, a health potion"
                        className="flex-grow bg-black/30 border border-slate-600 rounded-md px-4 py-3 text-slate-200 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none placeholder-slate-500"
                        disabled={isAnalyzing || isGenerating}
                    />
                    <button
                        onClick={handleGenerateAsset}
                        disabled={isAnalyzing || isGenerating || !assetInput.trim()}
                        className="bg-gradient-to-r from-teal-600 to-green-500 text-white font-semibold px-6 py-3 rounded-md shadow-md shadow-teal-500/20 hover:shadow-lg hover:shadow-teal-500/40 hover:from-teal-700 hover:to-green-600 transition-all disabled:from-slate-600 disabled:to-slate-700 disabled:cursor-not-allowed"
                    >
                        {isGenerating ? 'Generating...' : 'Generate'}
                    </button>
                 </div>
            </div>
            <div className="flex-grow bg-black/30 p-4 rounded-lg border border-slate-700/80 overflow-y-auto">
                {generatedAssets.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-slate-500 text-center">
                        <WandSparklesIcon className="w-12 h-12 mb-4" />
                        <p>Generated assets will appear here.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                        {generatedAssets.map(asset => (
                            <div key={asset.id} className="relative aspect-square bg-black/40 rounded-lg group border border-slate-600">
                                {asset.status === 'processing' ? (
                                    <div className="flex flex-col items-center justify-center h-full">
                                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-400"></div>
                                        <p className="text-xs text-slate-400 mt-2">Generating...</p>
                                    </div>
                                ) : asset.status === 'error' ? (
                                    <div className="flex flex-col items-center justify-center h-full text-red-400 p-2 text-center">
                                        <XMarkIcon className="w-8 h-8 mb-2"/>
                                        <p className="text-xs">Failed</p>
                                    </div>
                                ) : (
                                    <>
                                        <img src={`data:image/png;base64,${asset.base64}`} alt={asset.object} className="w-full h-full object-contain rounded-lg"/>
                                        <div className="absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center p-2">
                                            <p className="text-xs text-white text-center mb-2 line-clamp-2">{asset.object}</p>
                                            <button onClick={() => handleDownloadAsset(asset)} className="text-xs bg-teal-600 text-white px-3 py-1 rounded hover:bg-teal-700">Download</button>
                                        </div>
                                    </>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
      </div>
    </div>
  );
};