const fs = require('fs');
  const path = require('path');

  const OCR_SERVICE_URL = 'http://localhost:8001';

  async function extractText(imagePath) {
    const FormData = (await import('form-data')).default;
    const fetch = (await import('node-fetch')).default;

    const form = new FormData();
    form.append('image', fs.createReadStream(imagePath));

    const response = await fetch(`${OCR_SERVICE_URL}/ocr`, {
      method: 'POST',
      body: form
    });

    if (!response.ok) {
      throw new Error(`OCR failed: ${response.statusText}`);
    }

    const result = await response.json();
    return result;
  }

  module.exports = { extractText };