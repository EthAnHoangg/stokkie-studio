import { useCallback } from 'react';
import type { CanvasNode, Connection } from '../types';
import { generateImageFromText, enhanceImage, inpaintImage, analyzeImageStyle, createMasterPromptForAssetGeneration } from '../../../services/geminiService';
import { createImageNode, calculateNodeDimensions } from '../utils/nodeUtils';

interface UseCanvasGenerationProps {
  nodes: CanvasNode[];
  setNodes: React.Dispatch<React.SetStateAction<CanvasNode[]>>;
  setConnections: React.Dispatch<React.SetStateAction<Connection[]>>;
  setGalleryImages: React.Dispatch<React.SetStateAction<Array<{ id: string; base64: string; prompt: string; createdAt: Date }>>>;
  saveToHistory: () => void;
  onError: (error: string | null) => void;
}

export const useCanvasGeneration = ({
  nodes,
  setNodes,
  setConnections,
  setGalleryImages,
  saveToHistory,
  onError
}: UseCanvasGenerationProps) => {
  
  const addToGallery = useCallback((base64: string, prompt: string) => {
    const galleryItem = {
      id: `gallery-${Date.now()}-${Math.random()}`,
      base64,
      prompt,
      createdAt: new Date()
    };
    setGalleryImages(prev => [galleryItem, ...prev]);
  }, [setGalleryImages]);

  const createConnectedNode = useCallback((sourceNodeId: string, x: number, y: number, type: 'generate' | 'enhance') => {
    const newNode = createImageNode(x, y, '', 'image/png', sourceNodeId);
    newNode.status = 'processing';
    newNode.type = type;
    
    const newConnection: Connection = {
      id: `conn-${Date.now()}`,
      sourceNodeId,
      sourcePortId: 'output',
      targetNodeId: newNode.id,
      targetPortId: 'input'
    };
    
    return { node: newNode, connection: newConnection };
  }, []);

  const generateForNode = useCallback(async (
    nodeId: string,
    prompt: string,
    aspectRatio: '1:1' | '16:9' | '9:16' = '1:1',
    style?: 'photorealistic' | 'artistic' | 'anime',
    quality?: 'standard' | 'high'
  ) => {
    try {
      const result = await generateImageFromText({
        prompt,
        numberOfImages: 1,
        aspectRatio,
        style,
        quality
      });
      
      const dimensions = calculateNodeDimensions(aspectRatio);
      
      setNodes(prev => prev.map(n => 
        n.id === nodeId
          ? {
              ...n,
              width: dimensions.width,
              height: dimensions.height,
              imageData: result[0],
              mimeType: 'image/png',
              status: 'complete' as const,
              type: 'image' as const,
              inputPorts: [{ id: 'input', type: 'input' as const, x: 0, y: dimensions.height / 2 }],
              outputPorts: [{
                id: 'output',
                type: 'output' as const,
                x: dimensions.width,
                y: dimensions.height / 2
              }]
            }
          : n
      ));
      
      addToGallery(result[0], prompt);
      setTimeout(() => saveToHistory(), 100);
      return true;
    } catch (err) {
      onError('Failed to generate image');
      setNodes(prev => prev.map(n => 
        n.id === nodeId ? { ...n, status: 'error' as const } : n
      ));
      return false;
    }
  }, [setNodes, addToGallery, saveToHistory, onError]);

  const enhanceNode = useCallback(async (nodeId: string, instruction: string) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.imageData) return false;
    
    const { node: newNode, connection: newConnection } = createConnectedNode(nodeId, node.x + 300, node.y, 'enhance');
    
    setNodes(prev => [...prev, newNode]);
    setConnections(prev => [...prev, newConnection]);
    
    try {
      const result = await enhanceImage(node.imageData, node.mimeType || 'image/png', instruction);
      
      setNodes(prev => prev.map(n => 
        n.id === newNode.id 
          ? { ...n, imageData: result.base64, status: 'complete' as const }
          : n
      ));
      saveToHistory();
      return true;
    } catch (err) {
      onError('Enhancement failed');
      setNodes(prev => prev.map(n => 
        n.id === newNode.id 
          ? { ...n, status: 'error' as const }
          : n
      ));
      return false;
    }
  }, [nodes, setNodes, setConnections, createConnectedNode, saveToHistory, onError]);

  const inpaintNode = useCallback(async (nodeId: string, maskBase64: string, instruction: string) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.imageData) return false;
    
    const { node: newNode, connection: newConnection } = createConnectedNode(nodeId, node.x + 300, node.y, 'enhance');
    newNode.type = 'inpaint';
    
    setNodes(prev => [...prev, newNode]);
    setConnections(prev => [...prev, newConnection]);
    
    try {
      const result = await inpaintImage(node.imageData, node.mimeType || 'image/png', maskBase64, instruction);
      
      setNodes(prev => prev.map(n => 
        n.id === newNode.id 
          ? { ...n, imageData: result.base64, status: 'complete' as const }
          : n
      ));
      
      addToGallery(result.base64, `Inpaint: ${instruction}`);
      saveToHistory();
      return true;
    } catch (err) {
      onError('Inpainting failed');
      setNodes(prev => prev.map(n => 
        n.id === newNode.id 
          ? { ...n, status: 'error' as const }
          : n
      ));
      return false;
    }
  }, [nodes, setNodes, setConnections, createConnectedNode, addToGallery, saveToHistory, onError]);

  const generateAssets = useCallback(async (nodeId: string, assets: string[]) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.imageData) return false;
    
    const startX = node.x + 300;
    const startY = node.y - (assets.length * 150) / 2;
    
    const newNodes: CanvasNode[] = [];
    const newConnections: Connection[] = [];
    
    assets.forEach((asset, index) => {
      const newNode = createImageNode(startX, startY + (index * 150), '', 'image/png', nodeId);
      newNode.status = 'processing';
      newNode.type = 'generate';
      newNode.prompt = asset;
      newNodes.push(newNode);
      
      const newConnection: Connection = {
        id: `conn-${Date.now()}-${index}`,
        sourceNodeId: nodeId,
        sourcePortId: 'output',
        targetNodeId: newNode.id,
        targetPortId: 'input'
      };
      newConnections.push(newConnection);
    });
    
    setNodes(prev => [...prev, ...newNodes]);
    setConnections(prev => [...prev, ...newConnections]);
    setTimeout(() => saveToHistory(), 100);
    
    try {
      const description = await analyzeImageStyle(node.imageData, node.mimeType || 'image/png');
      const masterPrompt = await createMasterPromptForAssetGeneration(description);
      
      assets.forEach((asset, index) => {
        const newNode = newNodes[index];
        
        (async () => {
          try {
            const prompt = masterPrompt.replace('[OBJECT]', asset);
            const result = await generateImageFromText({
              prompt,
              numberOfImages: 1,
              aspectRatio: '1:1'
            });
            
            setNodes(prev => prev.map(n => 
              n.id === newNode.id 
                ? { ...n, imageData: result[0], status: 'complete' as const }
                : n
            ));
            
            addToGallery(result[0], asset);
          } catch (err) {
            setNodes(prev => prev.map(n => 
              n.id === newNode.id 
                ? { ...n, status: 'error' as const }
                : n
            ));
          }
        })();
      });
      
      return true;
    } catch (err) {
      onError('Asset generation failed');
      setNodes(prev => prev.map(n => 
        newNodes.some(newNode => newNode.id === n.id)
          ? { ...n, status: 'error' as const }
          : n
      ));
      return false;
    }
  }, [nodes, setNodes, setConnections, addToGallery, saveToHistory, onError]);

  return {
    generateForNode,
    enhanceNode,
    inpaintNode,
    generateAssets,
    addToGallery
  };
};

