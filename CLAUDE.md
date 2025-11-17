# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Stokkie** is an AI-powered toolkit for stock photography contributors, providing intelligent image analysis, automated metadata generation, AI enhancement tools, and canvas-based workflows. Built with React 19, TypeScript, Vite, and Google Gemini AI.

## Development Commands

### Core Commands
```bash
# Development server (runs on port 3000)
npm run dev

# Production build
npm run build

# Preview production build
npm run preview
```

### Testing
```bash
# Run tests with Vitest
npx vitest

# Run tests in watch mode
npx vitest watch
```

## Environment Setup

Required environment variable in `.env`:
```env
GEMINI_API_KEY=your_gemini_api_key_here
```

The API key is injected at build time via Vite config and accessed as `process.env.API_KEY` or `process.env.GEMINI_API_KEY`.

## Architecture & Key Patterns

### Application Structure

The app uses a **mode-based navigation system** with 4 main modes:
- `dashboard` - Overview and navigation
- `canvas` - Node-based visual workflow (CreativeCanvas)
- `workspace` - Traditional image analysis workspace (ImageWorkspace)
- `qa` - Q&A support assistant

**IMPORTANT**: Canvas and Dashboard modes are kept mounted but hidden to preserve React state. Only unmount when necessary.

### State Management

**Persistence Strategy:**
- **Canvas state**: Persisted to IndexedDB via `utils/idb.ts` (nodes, connections, viewport)
- **Workspace state**: Persisted to IndexedDB via `utils/workspacePersistence.ts` (batch images, selected image)
- **Hydration pattern**: Components wait for `isHydrated` flag before persisting to avoid overwriting saved data on mount

**Key State Locations:**
- `App.tsx`: App-level state (mode, batch, selected image, QA sessions)
- `CreativeCanvas.tsx`: Canvas state (nodes, connections, viewport)
- `ImageWorkspace.tsx`: Workspace state (delegated from App)

### Canvas Mode Architecture

The Canvas is a **node-based visual workflow** for image generation and manipulation:

**Node Types:**
- `'image'` - Contains base64 image data
- `'analysis'` - Contains analysis results (feedback, metadata, editorial info)
- `'empty'` - Placeholder nodes for future content

**Core Files:**
- `components/canvas/CreativeCanvas.tsx` - Main canvas component
- `components/canvas/renderer/canvasRendererOptimized.ts` - Canvas rendering logic (uses 2D context)
- `components/canvas/hooks/` - Custom hooks for interactions, generation, viewport, keyboard
- `components/canvas/utils/` - Node utilities, interaction helpers, snapping
- `components/canvas/types.ts` - Canvas type definitions

**Canvas Rendering:**
- Uses HTML5 Canvas API (2D context) for rendering
- Optimized rendering with image caching (`clearImageCache()` on cleanup)
- Viewport controls: pan (hand tool), zoom (scroll/pinch)
- Multi-selection: Shift+Click or box selection

### Image Processing Pipeline

**Analysis Flow** (`services/analysis.ts`):
1. `runStreamingAnalysisForImage()` - Orchestrates parallel analysis calls
2. Calls 3 parallel Gemini API functions:
   - `analyzeImage()` - Professional critique and scores
   - `generateMetadata()` - SEO-optimized title, description, keywords
   - `analyzeComplianceAndEditorialInfo()` - Legal/editorial compliance

**Enhancement Flow** (`services/geminiService.ts`):
- `enhanceImage()` - AI-powered image enhancement (uses gemini-2.5-flash-image-preview)
- `inpaintImage()` - Mask-based editing with fallback to enhancement
- `generateImageFromText()` - Text-to-image generation (uses imagen-4.0-generate-001)
- `generateImageVariation()` - Image-to-image variations

**Batch Processing:**
- `handleAnalyzeRemaining()` in App.tsx processes multiple images concurrently
- Uses `Promise.allSettled()` for parallel execution
- Progress tracking via `batchProgress` state and `updateProgress()` callback

### Type System

**Core Types** (`src/types/index.ts`):
- `BatchImage` - Image with analysis results and edit history
- `ImageMetadata` - Title, description, keywords
- `EditorialInfo` - Compliance, releases, content safety (extensive structure)
- `EnhancedImageData` - Enhanced image with adjustments and text
- `GeneratedImage` - AI-generated image with prompt and metadata
- `CanvasNode` - Canvas node (image, analysis, or empty)

### Component Organization

```
src/
├── components/
│   ├── analysis/          # Analysis result displays
│   ├── canvas/            # Canvas mode (node-based workflow)
│   │   ├── hooks/         # Canvas-specific hooks
│   │   ├── modals/        # Canvas modals (generation, analysis, inpainting)
│   │   ├── overlays/      # Canvas UI overlays (toolbars, panels)
│   │   ├── renderer/      # Canvas rendering engine
│   │   └── utils/         # Canvas utilities
│   ├── common/            # Shared components (icons, loaders, UI)
│   ├── dashboard/         # Dashboard components
│   ├── image-processing/  # Image upload, comparison, inpainting UI
│   ├── landing/           # Landing page
│   ├── pricing/           # Pricing modal
│   ├── support/           # Q&A support
│   └── workspace/         # Workspace mode components
├── contexts/              # React contexts (ThemeContext)
├── services/              # AI services (Gemini, analysis, RAG)
├── utils/                 # Utilities (file conversion, persistence, IndexedDB)
├── constants/             # Design system, default values
└── types/                 # TypeScript type definitions
```

## AI Service Integration

**Google Gemini Models Used:**
- `gemini-2.5-flash` - Analysis, metadata, Q&A, prompt enhancement
- `gemini-2.5-flash-image-preview` - Image enhancement, inpainting, variations
- `imagen-4.0-generate-001` - Text-to-image generation

**Error Handling:**
- All Gemini calls check for `CONTENT_BLOCKED_BY_SAFETY_FILTERS`
- User-friendly error messages for safety blocks, unsupported formats, file size limits
- Graceful degradation with fallback responses for editorial analysis

**RAG (Retrieval Augmented Generation):**
- `services/rag.ts` - In-memory vector search for stock photography knowledge
- Used in Q&A support for contextual answers

## Key Development Practices

### State Persistence
Always check `isHydrated` before persisting state to IndexedDB:
```typescript
useEffect(() => {
  if (!isHydrated) return; // Guard against overwriting on mount
  saveStateToIDB(state).catch(console.error);
}, [state, isHydrated]);
```

### Image Data Handling
- Images stored as base64 in state and IndexedDB
- Blob URLs created for preview, cleaned up on unmount/removal
- Use `fileToBase64()` utility for file conversion

### Canvas Node Operations
- Always update connections when deleting nodes
- Use `createImageNode()` and `createAnalysisNode()` utilities
- Node IDs use `crypto.randomUUID()`

### Error Messaging
Provide user-friendly error messages for common scenarios:
- Content safety blocks
- Unsupported file formats
- File size limits
- Storage quota issues

## Common Workflows

### Adding a New Canvas Node Type
1. Add type to `CanvasNode` union in `canvas/types.ts`
2. Update `renderCanvasOptimized()` to render new node type
3. Add creation utility to `canvas/utils/nodeUtils.ts`
4. Update context menu in `canvas/overlays/ContextMenu.tsx`

### Adding a New Analysis Feature
1. Add Gemini API function in `services/geminiService.ts`
2. Update `EditorialInfo` or create new type in `types/index.ts`
3. Call from `services/analysis.ts` in streaming analysis
4. Add display component in `components/analysis/`

### Adding a New Modal
1. Create modal component in appropriate folder (e.g., `canvas/modals/`)
2. Add modal state to parent component
3. Pass theme-aware `isDark` prop for styling
4. Use consistent modal structure with close button and backdrop

## Testing Notes

- Test files use `.test.ts` or `.test.tsx` extension
- Testing library: Vitest with React Testing Library
- Run tests before committing changes

## Path Aliases

TypeScript path alias `@/*` resolves to `src/*` (configured in tsconfig.json and vite.config.ts).

## Browser Compatibility

- Target: Modern browsers with ES2022 support
- Uses experimental decorators (TypeScript config)
- Canvas API required for canvas mode
- IndexedDB required for state persistence
