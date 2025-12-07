# Stokkie 🎨📸

> **Where Intelligence meets Imagery**
> AI-powered toolkit for stock photography contributors - analyze, enhance, and optimize your images with intelligent automation.

[![React](https://img.shields.io/badge/React-19.2.1-blue.svg)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8.2-blue.svg)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.2.0-purple.svg)](https://vitejs.dev/)
[![Supabase](https://img.shields.io/badge/Supabase-Auth-green.svg)](https://supabase.com/)
[![Google Gemini](https://img.shields.io/badge/AI-Google%20Gemini-orange.svg)](https://ai.google.dev/)

## Overview

Stokkie streamlines the stock photography workflow with AI-powered analysis, automated metadata generation, professional enhancement tools, and visual node-based workflows. Built for contributors across Adobe Stock, Shutterstock, Getty Images, and Unsplash.

### Key Features

- **🔍 AI Analysis** - Professional feedback on composition, lighting, technical quality, and commercial viability
- **📝 Smart Metadata** - SEO-optimized titles, descriptions, and keywords generated automatically
- **🎨 Enhancement Tools** - AI-powered image improvement, inpainting, and style adjustments
- **⚖️ Compliance Check** - Model release detection, property analysis, and content safety evaluation
- **🧩 Canvas Mode** - Node-based visual workflow for image generation and manipulation
- **⚡ Batch Processing** - Analyze multiple images simultaneously with real-time progress tracking
- **🚀 AI Generation** - Text-to-image creation and variation generation
- **💬 Q&A Assistant** - RAG-powered support for stock photography questions

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Canvas API
- **Authentication**: Supabase (email/password + Google OAuth)
- **AI**: Google Gemini 2.5 Flash, Gemini Image Preview, Imagen 4.0
- **Testing**: Vitest, React Testing Library
- **Storage**: IndexedDB for local persistence

## Quick Start

### Prerequisites
- Node.js 18+
- Google Gemini API key ([Get one here](https://ai.google.dev/))
- Supabase project ([Create free project](https://supabase.com/))

### Installation

1. **Clone and install**
   ```bash
   git clone https://github.com/your-username/stokkie.git
   cd stokkie
   npm install
   ```

2. **Configure environment**

   Create `.env` file in project root:
   ```env
   GEMINI_API_KEY=your_gemini_api_key
   VITE_SUPABASE_URL=your_supabase_project_url
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

3. **Start development server**
   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000)

### Build for Production

```bash
npm run build
npm run preview
```

## Usage

### Canvas Mode (Node-Based Workflow)

Create visual pipelines by connecting nodes:

1. **Generate** - Create images from text prompts with style controls
2. **Enhance** - Chain improvements non-destructively
3. **Inpaint** - Mask-based object removal/addition
4. **Analyze** - Get AI feedback and metadata
5. **Batch Analysis** - Select multiple nodes (Shift+Click) → Right-click → "Batch Deep Analysis"

**Controls:**
- Pan: Hand tool or drag
- Zoom: Scroll/pinch
- Multi-select: Shift+Click or box selection
- Shortcuts: Cmd/Ctrl + C/V/D (copy/paste/duplicate)

### Workspace Mode

Traditional image analysis workflow:

1. Upload images
2. Select image from gallery
3. Analyze for feedback, metadata, and compliance
4. Apply AI enhancements
5. Export results

### Dashboard & Q&A

- Dashboard: Overview and navigation
- Q&A: Ask stock photography questions with contextual AI support

**Mode Switching:** Cmd/Ctrl + 1-4 (Dashboard/Canvas/Workspace/QA)

## Configuration

### Supported Formats
- Images: JPEG, PNG, GIF, WebP
- Max file size: 20MB (recommended: 5-10MB)

### Browser Requirements
- Modern browsers with ES2022 support
- Canvas API and IndexedDB required
- Mobile responsive (< 768px breakpoint)

## Development

### Commands
```bash
npm run dev        # Start dev server (port 3000)
npm run build      # Production build
npm run preview    # Preview production build
npx vitest         # Run tests
npx vitest watch   # Watch mode
```

### Project Structure
```
src/
├── components/    # UI components (canvas, workspace, auth, etc.)
├── contexts/      # React contexts (Auth, Theme)
├── lib/           # Third-party integrations (Supabase)
├── services/      # AI services (Gemini, analysis, RAG)
├── utils/         # Utilities (persistence, file conversion)
├── types/         # TypeScript definitions
└── constants/     # Design system, defaults
```

### Key Patterns

- **State persistence**: IndexedDB with hydration guards
- **Image storage**: Base64 in IndexedDB, blob URLs for preview
- **Auth flow**: Supabase PKCE with session persistence
- **Theme**: Context API with localStorage sync
- **No global state library**: React state + Context + IndexedDB

See [CLAUDE.md](CLAUDE.md) for detailed architecture documentation.

## Roadmap

**Current (Phase 1) ✅**
- Image analysis and metadata generation
- AI enhancement and generation tools
- Canvas mode with node-based workflow
- Batch processing with progress tracking
- Authentication and user management

**Next (Phase 2) 🚧**
- Mobile application
- Multi-language support
- Platform-specific optimization
- Advanced batch export and reporting

**Future (Phase 3) 📋**
- Enterprise features and API
- Educational content and certification
- International expansion

## Contributing

Contributions welcome! Please:

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Add tests and ensure they pass
4. Commit changes (`git commit -m 'Add amazing feature'`)
5. Push to branch (`git push origin feature/amazing-feature`)
6. Open Pull Request

## License

MIT License - see [LICENSE](LICENSE) file for details.

## Acknowledgments

- Google Gemini for AI capabilities
- Supabase for authentication infrastructure
- Stock photography community for feedback

---

<div align="center">

**Made with ❤️ for the stock photography community**

</div>
