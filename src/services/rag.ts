// Lightweight client-side RAG over stock-contributor-guide.md
// Loads the guide at runtime, chunks it, and retrieves relevant snippets via simple token overlap scoring

let cachedGuideText: string | null = null;
let cachedChunks: string[] | null = null;

const normalize = (text: string): string[] => {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
};

const chunkText = (text: string, maxChars = 1200, overlap = 150): string[] => {
  const lines = text.split('\n');
  const chunks: string[] = [];
  let current = '';
  for (const line of lines) {
    // Prefer to start new chunks at headings
    const isHeading = /^#{1,3}\s/.test(line);
    if ((current.length + line.length + 1 > maxChars && current.length > 0) || (isHeading && current.length > 400)) {
      chunks.push(current.trim());
      // Create overlap
      if (overlap > 0 && current.length > overlap) {
        current = current.slice(-overlap);
      } else {
        current = '';
      }
    }
    current += (current ? '\n' : '') + line;
  }
  if (current.trim().length > 0) chunks.push(current.trim());
  return chunks.filter(c => c.length > 50);
};

const scoreSimilarity = (query: string, chunk: string): number => {
  const qTokens = normalize(query);
  const cTokens = normalize(chunk);
  if (qTokens.length === 0 || cTokens.length === 0) return 0;
  const cSet = new Set(cTokens);
  let overlap = 0;
  for (const t of qTokens) if (cSet.has(t)) overlap++;
  // Favor chunks with headings
  const headingBoost = /^#{1,3}\s/.test(chunk) ? 2 : 1;
  return (overlap / Math.sqrt(qTokens.length)) * headingBoost;
};

export const loadGuide = async (): Promise<string> => {
  if (cachedGuideText) return cachedGuideText;
  const res = await fetch('stock-contributor-guide.md');
  if (!res.ok) throw new Error('Failed to load guide');
  const text = await res.text();
  cachedGuideText = text;
  return text;
};

export const getGuideChunks = async (): Promise<string[]> => {
  if (cachedChunks) return cachedChunks;
  const text = await loadGuide();
  cachedChunks = chunkText(text);
  return cachedChunks;
};

export const retrieveRelevantContext = async (question: string, k: number = 5): Promise<string[]> => {
  const chunks = await getGuideChunks();
  const scored = chunks.map((c) => ({ c, s: scoreSimilarity(question, c) }));
  scored.sort((a, b) => b.s - a.s);
  return scored.slice(0, k).map(x => x.c);
};


