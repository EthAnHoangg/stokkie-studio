import { useCallback } from 'react';
import type { CanvasNode, Connection } from '../types';
import { generateImageFromText, enhanceImage, inpaintImage, analyzeImageStyle, createMasterPromptForAssetGeneration, generateImageVariation, generateMultiImageVariation, enhancePrompt, suggestRelatedObjects } from '../../../services/geminiService';
import { createImageNode, calculateNodeDimensions } from '../utils/nodeUtils';
import { saveImageToIDB } from '../../../utils/idb';
import { precacheImageBitmap } from '../renderer/canvasRendererOptimized';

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
    // Persist the image payload separately in IDB so the dashboard can hydrate it
    try { saveImageToIDB(galleryItem.id, base64, 'image/png'); } catch {}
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

  const enhanceNode = useCallback(async (nodeId: string, instruction: string, placement?: { x: number; y: number }) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.imageData) return false;
    
    let parentCenterY: number;
    let childCenterX: number;
    if (placement) {
      childCenterX = placement.x;
      parentCenterY = placement.y;
    } else {
      parentCenterY = node.y + node.height / 2;
      const parentRight = node.x + node.width;
      const CHILD_W = 200;
      const H_GAP = 80;
      childCenterX = parentRight + H_GAP + (CHILD_W / 2);
    }
    const { node: newNode, connection: newConnection } = createConnectedNode(nodeId, childCenterX, parentCenterY, 'enhance');
    
    setNodes(prev => [...prev, newNode]);
    setConnections(prev => [...prev, newConnection]);
    
    try {
      const result = await enhanceImage(node.imageData, node.mimeType || 'image/png', instruction);
      
      // Calculate proper dimensions based on the result image
      const { calculateNodeDimensionsFromImage } = await import('../utils/nodeUtils');
      const dimensions = await calculateNodeDimensionsFromImage(result.base64, node.mimeType || 'image/png');
      
      setNodes(prev => prev.map(n => {
        if (n.id === newNode.id) {
          const centerX = n.x + n.width / 2;
          const centerY = n.y + n.height / 2;
          return {
            ...n,
            imageData: result.base64,
            status: 'complete' as const,
            width: dimensions.width,
            height: dimensions.height,
            x: centerX - dimensions.width / 2,
            y: centerY - dimensions.height / 2,
            inputPorts: [{ id: 'input', type: 'input', x: 0, y: dimensions.height / 2 }],
            outputPorts: [{ id: 'output', type: 'output', x: dimensions.width, y: dimensions.height / 2 }]
          };
        }
        return n;
      }));
      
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

  const inpaintNode = useCallback(async (nodeId: string, maskBase64: string, instruction: string, placement?: { x: number; y: number }) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.imageData) return false;
    
    let parentCenterY: number;
    let childCenterX: number;
    const CHILD_W = 200;
    const CHILD_H = 240;
    if (placement) {
      // Position node so input port (at x:0, y:CHILD_H/2) is exactly at mouse position
      // Node center = (mouseX + CHILD_W/2, mouseY) puts input port at (mouseX, mouseY)
      childCenterX = placement.x + CHILD_W / 2;
      parentCenterY = placement.y;
    } else {
      parentCenterY = node.y + node.height / 2;
      const parentRight = node.x + node.width;
      const H_GAP = 80;
      childCenterX = parentRight + H_GAP + (CHILD_W / 2);
    }
    const { node: newNode, connection: newConnection } = createConnectedNode(nodeId, childCenterX, parentCenterY, 'enhance');
    newNode.type = 'inpaint';
    
    setNodes(prev => [...prev, newNode]);
    setConnections(prev => [...prev, newConnection]);
    
    try {
      const result = await inpaintImage(node.imageData, node.mimeType || 'image/png', maskBase64, instruction);
      const mimeType = node.mimeType || 'image/png';

      // Run dimension calculation and ImageBitmap precaching in parallel
      const { calculateNodeDimensionsFromImage } = await import('../utils/nodeUtils');
      const [dimensions] = await Promise.all([
        calculateNodeDimensionsFromImage(result.base64, mimeType),
        precacheImageBitmap(newNode.id, result.base64, mimeType)
      ]);

      // Update node with both image data and dimensions
      // ImageBitmap is now cached, so node will render immediately
      setNodes(prev => prev.map(n => {
        if (n.id === newNode.id) {
          // Preserve input port position (at x:0, y:height/2) instead of center
          const inputPortX = n.x; // Input port is at node.x + 0
          const inputPortY = n.y + n.height / 2; // Input port is at node.y + height/2
          return {
            ...n,
            imageData: result.base64,
            status: 'complete' as const,
            width: dimensions.width,
            height: dimensions.height,
            x: inputPortX,
            y: inputPortY - dimensions.height / 2,
            inputPorts: [{ id: 'input', type: 'input', x: 0, y: dimensions.height / 2 }],
            outputPorts: [{ id: 'output', type: 'output', x: dimensions.width, y: dimensions.height / 2 }]
          };
        }
        return n;
      }));

      // Add to gallery AFTER node is fully updated and ImageBitmap is cached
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

  const generateVariation = useCallback(async (nodeId: string, variationPrompt: string, placement?: { x: number; y: number }) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.imageData) return false;
    let parentCenterY: number;
    let childCenterX: number;
    const CHILD_W = 200;
    const CHILD_H = 240;
    if (placement) {
      // Position node so input port (at x:0, y:CHILD_H/2) is exactly at mouse position
      // Node center = (mouseX + CHILD_W/2, mouseY) puts input port at (mouseX, mouseY)
      childCenterX = placement.x + CHILD_W / 2;
      parentCenterY = placement.y;
    } else {
      parentCenterY = node.y + node.height / 2;
      const parentRight = node.x + node.width;
      const H_GAP = 80;
      childCenterX = parentRight + H_GAP + (CHILD_W / 2);
    }
    const { node: newNode, connection: newConnection } = createConnectedNode(nodeId, childCenterX, parentCenterY, 'generate');
    newNode.prompt = variationPrompt.trim();
    setNodes(prev => [...prev, newNode]);
    setConnections(prev => [...prev, newConnection]);
    try {
      const mimeType = node.mimeType || 'image/png';
      const results = await generateImageVariation(node.imageData, mimeType, variationPrompt.trim(), 1);
      if (results[0] instanceof Error) throw results[0];

      // Run dimension calculation and ImageBitmap precaching in parallel
      const { calculateNodeDimensionsFromImage } = await import('../utils/nodeUtils');
      const [dimensions] = await Promise.all([
        calculateNodeDimensionsFromImage(results[0] as string, mimeType),
        precacheImageBitmap(newNode.id, results[0] as string, mimeType)
      ]);

      // Update node with both image data and dimensions
      // ImageBitmap is now cached, so node will render immediately
      setNodes(prev => prev.map(n => {
        if (n.id === newNode.id) {
          // Preserve input port position (at x:0, y:height/2) instead of center
          const inputPortX = n.x; // Input port is at node.x + 0
          const inputPortY = n.y + n.height / 2; // Input port is at node.y + height/2
          return {
            ...n,
            imageData: results[0] as string,
            status: 'complete' as const,
            width: dimensions.width,
            height: dimensions.height,
            x: inputPortX,
            y: inputPortY - dimensions.height / 2,
            inputPorts: [{ id: 'input', type: 'input', x: 0, y: dimensions.height / 2 }],
            outputPorts: [{ id: 'output', type: 'output', x: dimensions.width, y: dimensions.height / 2 }]
          };
        }
        return n;
      }));

      // Add to gallery AFTER node is fully updated and ImageBitmap is cached
      addToGallery(results[0] as string, variationPrompt.trim());
      saveToHistory();
      return true;
    } catch (err) {
      setNodes(prev => prev.map(n => n.id === newNode.id ? { ...n, status: 'error' as const } : n));
      onError(err instanceof Error && err.message.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS') ? 'Variation blocked by safety filters' : 'Generation failed');
      return false;
    }
  }, [nodes, setNodes, setConnections, createConnectedNode, addToGallery, saveToHistory, onError]);

  /**
   * Generate a new image by combining 2 source images using AI
   * Creates a multi-input-variation node connected to both source nodes
   */
  const generateMultiInputVariation = useCallback(async (
    nodeIds: [string, string],
    variationPrompt: string,
    templateType?: 'blend' | 'style-transfer' | 'combine'
  ) => {
    // IMPORTANT: Map over nodeIds to preserve order (not filter over nodes array)
    // This ensures Image 1 and Image 2 respect the user's selection order
    const sourceNodes = nodeIds
      .map(id => nodes.find(n => n.id === id))
      .filter((n): n is CanvasNode => n !== undefined && !!n.imageData);

    if (sourceNodes.length !== 2) {
      onError('Multi-input variation requires exactly 2 image nodes');
      return false;
    }

    // Calculate position for child node - place to the right of the rightmost parent
    // Find the rightmost parent
    const rightmostParent = sourceNodes.reduce((rightmost, node) =>
      (node.x + node.width) > (rightmost.x + rightmost.width) ? node : rightmost
    , sourceNodes[0]);

    // Calculate average Y position (vertical center between both parents)
    const avgY = (sourceNodes[0].y + sourceNodes[0].height / 2 + sourceNodes[1].y + sourceNodes[1].height / 2) / 2;

    // Place child to the right of the rightmost parent
    const CHILD_W = 200;
    const H_GAP = 80;
    const parentRight = rightmostParent.x + rightmostParent.width;
    const avgX = parentRight + H_GAP + (CHILD_W / 2);

    // Create multi-input child node
    const { createMultiInputNode } = await import('../utils/nodeUtils');
    const childNode = createMultiInputNode(avgX, avgY, [nodeIds[0], nodeIds[1]]);
    childNode.prompt = variationPrompt;

    // Create connections from both parents
    const connections: Connection[] = sourceNodes.map((parent, idx) => ({
      id: `conn-${Date.now()}-${idx}`,
      sourceNodeId: parent.id,
      sourcePortId: 'output',
      targetNodeId: childNode.id,
      targetPortId: `input-${idx}`
    }));

    setNodes(prev => [...prev, childNode]);
    setConnections(prev => [...prev, ...connections]);

    try {
      // Call multi-image variation API
      const result = await generateMultiImageVariation(
        sourceNodes.map(n => ({
          base64: n.imageData!,
          mimeType: n.mimeType || 'image/png'
        })),
        variationPrompt,
        templateType
      );

      const mimeType = 'image/png';

      // Run dimension calculation and ImageBitmap precaching in parallel
      const { calculateNodeDimensionsFromImage } = await import('../utils/nodeUtils');
      const [dimensions] = await Promise.all([
        calculateNodeDimensionsFromImage(result.base64, mimeType),
        precacheImageBitmap(childNode.id, result.base64, mimeType)
      ]);

      // Update node with generated image and proper dimensions
      setNodes(prev => prev.map(n => {
        if (n.id === childNode.id) {
          // Center the node at the calculated position
          const centerX = n.x + n.width / 2;
          const centerY = n.y + n.height / 2;
          return {
            ...n,
            imageData: result.base64,
            status: 'complete' as const,
            width: dimensions.width,
            height: dimensions.height,
            x: centerX - dimensions.width / 2,
            y: centerY - dimensions.height / 2,
            inputPorts: [
              { id: 'input-0', type: 'input', x: 0, y: dimensions.height * 0.33 },
              { id: 'input-1', type: 'input', x: 0, y: dimensions.height * 0.67 }
            ],
            outputPorts: [{ id: 'output', type: 'output', x: dimensions.width, y: dimensions.height / 2 }]
          };
        }
        return n;
      }));

      // Add to gallery with multi-input label
      const promptLabel = templateType
        ? `Multi-Input (${templateType}): ${variationPrompt}`
        : `Multi-Input: ${variationPrompt}`;
      addToGallery(result.base64, promptLabel);
      saveToHistory();
      return true;
    } catch (err) {
      console.error('Multi-input variation failed:', err);
      setNodes(prev => prev.map(n =>
        n.id === childNode.id
          ? { ...n, status: 'error' as const }
          : n
      ));
      onError(
        err instanceof Error && err.message.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS')
          ? 'Multi-input variation blocked by safety filters'
          : 'Multi-input variation failed'
      );
      return false;
    }
  }, [nodes, setNodes, setConnections, addToGallery, saveToHistory, onError]);

  const generateAssets = useCallback(async (nodeId: string, assets: string[]) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.imageData) return false;
    
    // Always place children to the right of the parent, vertically distributed around the parent's center
    const parentCenterY = node.y + node.height / 2;
    const parentRight = node.x + node.width;
    const CHILD_W = 200; // matches default node size
    const CHILD_H = 240;
    const H_GAP = 80;   // horizontal gap from parent
    const V_GAP = 40;   // vertical gap between children
    const childCenterX = parentRight + H_GAP + (CHILD_W / 2);
    const count = Math.max(assets.length, 1);
    const totalHeight = count * CHILD_H + (count - 1) * V_GAP;
    const firstCenterY = parentCenterY - totalHeight / 2 + (CHILD_H / 2);
    
    const newNodes: CanvasNode[] = [];
    const newConnections: Connection[] = [];
    
    assets.forEach((asset, index) => {
      const cy = firstCenterY + index * (CHILD_H + V_GAP);
      const newNode = createImageNode(childCenterX, cy, '', 'image/png', nodeId);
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

  // Panel/helper APIs to keep service calls out of components
  const enhanceTextPrompt = useCallback(async (prompt: string) => {
    try {
      const enhanced = await enhancePrompt(prompt);
      return enhanced;
    } catch (err) {
      onError('Failed to enhance prompt');
      return prompt;
    }
  }, [onError]);

  const generateImages = useCallback(async (params: {
    prompt: string;
    numberOfImages: 1 | 2 | 4;
    aspectRatio: '1:1' | '16:9' | '9:16';
    style?: 'photorealistic' | 'artistic' | 'anime';
    quality?: 'standard' | 'high';
  }) => {
    const { prompt, numberOfImages, aspectRatio, style, quality } = params;
    try {
      const results = await generateImageFromText({
        prompt,
        numberOfImages,
        aspectRatio,
        style,
        quality
      });
      // Add all to gallery
      results.forEach((base64) => addToGallery(base64, prompt));
      // Return objects for UI panel
      return results.map((base64, index) => ({ id: `gen-${Date.now()}-${index}`, base64, prompt }));
    } catch (err) {
      onError('Generation failed');
      return [] as Array<{ id: string; base64: string; prompt: string }>;
    }
  }, [addToGallery, onError]);

  const generateAssetsViaPanel = useCallback(async (params: {
    referenceImageBase64: string;
    referenceMimeType?: string;
    objects: string[];
  }) => {
    const { referenceImageBase64, referenceMimeType = 'image/png', objects } = params;
    try {
      const description = await analyzeImageStyle(referenceImageBase64, referenceMimeType);
      const masterPrompt = await createMasterPromptForAssetGeneration(description);
      const results: Array<{ id: string; base64: string; prompt: string }> = [];
      for (let i = 0; i < objects.length; i++) {
        const object = objects[i];
        const prompt = masterPrompt.replace('[OBJECT]', object);
        const [base64] = await generateImageFromText({ prompt, numberOfImages: 1, aspectRatio: '1:1' });
        addToGallery(base64, object);
        results.push({ id: `asset-${Date.now()}-${object}`, base64, prompt: object });
      }
      return results;
    } catch (err) {
      onError('Asset generation failed');
      return [] as Array<{ id: string; base64: string; prompt: string }>;
    }
  }, [addToGallery, onError]);

  const suggestAssets = useCallback(async (imageBase64: string, mimeType: string) => {
    try {
      const suggestions = await suggestRelatedObjects(imageBase64, mimeType);
      return suggestions.length > 0 ? suggestions : ['treasure chest', 'health potion', 'magic sword', 'shield', 'coin', 'key'];
    } catch (err) {
      return ['treasure chest', 'health potion', 'magic sword', 'shield', 'coin', 'key'];
    }
  }, []);

  return {
    generateForNode,
    enhanceNode,
    inpaintNode,
    generateAssets,
    addToGallery,
    generateVariation,
    generateMultiInputVariation,
    // panel/helper exports
    enhanceTextPrompt,
    generateImages,
    generateAssetsViaPanel,
    suggestAssets
  };
};

