import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { env } from '../config/env.js';

export interface TextChunk {
  text: string;
  chunkIndex: number;
  pageNumber: number | null;
}

export interface ChunkingOptions {
  chunkSize?: number;
  chunkOverlap?: number;
}

/**
 * Splits cleaned text (optionally preserving [PAGE_BREAK] markers from PDFs)
 * into overlapping chunks using LangChain.js RecursiveCharacterTextSplitter.
 */
export async function splitDocumentText(
  cleanedText: string,
  options: ChunkingOptions = {}
): Promise<TextChunk[]> {
  const chunkSize = options.chunkSize ?? env.CHUNK_SIZE;
  const chunkOverlap = options.chunkOverlap ?? env.CHUNK_OVERLAP;

  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize,
    chunkOverlap,
    separators: ['\n\n', '\n', '. ', '; ', ', ', ' ', ''],
  });

  const hasPageBreaks = cleanedText.includes('[PAGE_BREAK]');
  const chunks: TextChunk[] = [];
  let globalIndex = 0;

  if (hasPageBreaks) {
    const pages = cleanedText.split(/\n*\[PAGE_BREAK\]\n*/);
    for (let pageIdx = 0; pageIdx < pages.length; pageIdx++) {
      const pageText = pages[pageIdx].trim();
      if (!pageText) continue;

      const pageChunks = await splitter.splitText(pageText);
      for (const chunkText of pageChunks) {
        const trimmed = chunkText.trim();
        if (trimmed.length < 20) continue;
        chunks.push({
          text: trimmed,
          chunkIndex: globalIndex++,
          pageNumber: pageIdx + 1,
        });
      }
    }
  } else {
    // Detect explicit "[Page N]" markers commonly present in structured handbooks
    const sections = cleanedText.split(/(?=\[Page\s+\d+\])/i);
    if (sections.length > 1) {
      for (const section of sections) {
        const trimmedSection = section.trim();
        if (!trimmedSection) continue;
        const pageMatch = trimmedSection.match(/^\[Page\s+(\d+)\]/i);
        const pageNumber = pageMatch ? Number.parseInt(pageMatch[1], 10) : 1;
        const contentWithoutMarker = trimmedSection.replace(/^\[Page\s+\d+\]\s*/i, '').trim();
        if (!contentWithoutMarker) continue;

        const sectionChunks = await splitter.splitText(contentWithoutMarker);
        for (const chunkText of sectionChunks) {
          const trimmed = chunkText.trim();
          if (trimmed.length < 20) continue;
          chunks.push({
            text: trimmed,
            chunkIndex: globalIndex++,
            pageNumber,
          });
        }
      }
    } else {
      const rawChunks = await splitter.splitText(cleanedText);
      for (const chunkText of rawChunks) {
        const trimmed = chunkText.trim();
        if (trimmed.length < 20) continue;
        chunks.push({
          text: trimmed,
          chunkIndex: globalIndex++,
          pageNumber: 1,
        });
      }
    }
  }

  return chunks;
}
