function chunkText(text, chunkSize = 500, overlap = 50) {
    // Handle empty text
    if (!text || text.trim().length === 0) {
      return [];
    }

    const chunks = [];
    let start = 0;

    while (start < text.length) {
      let end = start + chunkSize;

      // Try to break at sentence or newline
      if (end < text.length) {
        const breakPoints = ['. ', '.\n', '\n\n', '\n', ' '];
        for (const bp of breakPoints) {
          const lastBreak = text.lastIndexOf(bp, end);
          if (lastBreak > start + chunkSize / 2) {
            end = lastBreak + bp.length;
            break;
          }
        }
      }

      const chunk = text.slice(start, end).trim();
      if (chunk.length > 0) {
        chunks.push(chunk);
      }

      start = end - overlap;

      // Prevent infinite loop
      if (start >= text.length) break;
    }

    return chunks;
  }

  // Layout-aware chunking using EasyOCR bounding boxes
  function chunkByLayout(detailed) {
    if (!detailed || detailed.length === 0) {
      return [];
    }

    // Sort by vertical position (top to bottom)
    const sorted = [...detailed].sort((a, b) => {
      const aY = a.bbox[0][1];
      const bY = b.bbox[0][1];
      return aY - bY;
    });

    // Group by rows (similar Y position)
    const rows = [];
    let currentRow = [sorted[0]];
    const rowThreshold = 20; // pixels

    for (let i = 1; i < sorted.length; i++) {
      const prevY = sorted[i - 1].bbox[0][1];
      const currY = sorted[i].bbox[0][1];

      if (Math.abs(currY - prevY) < rowThreshold) {
        currentRow.push(sorted[i]);
      } else {
        // Sort row by X position (left to right)
        currentRow.sort((a, b) => a.bbox[0][0] - b.bbox[0][0]);
        rows.push(currentRow);
        currentRow = [sorted[i]];
      }
    }
    // Don't forget last row
    currentRow.sort((a, b) => a.bbox[0][0] - b.bbox[0][0]);
    rows.push(currentRow);

    // Combine rows into logical chunks
    const chunks = [];
    let currentChunk = '';

    for (const row of rows) {
      const rowText = row.map(item => item.text).join(' ');

      if (currentChunk.length + rowText.length > 500) {
        if (currentChunk.trim()) {
          chunks.push(currentChunk.trim());
        }
        currentChunk = rowText;
      } else {
        currentChunk += '\n' + rowText;
      }
    }

    if (currentChunk.trim()) {
      chunks.push(currentChunk.trim());
    }

    return chunks;
  }

  module.exports = { chunkText, chunkByLayout };