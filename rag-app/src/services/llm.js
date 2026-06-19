 require('dotenv').config();
  const Portkey = require('portkey-ai').default;

  const portkey = new Portkey({
    baseURL: process.env.PORTKEY_BASE_URL,
    apiKey: process.env.PORTKEY_API_KEY,
    provider: 'aws-bedrock'
  });

  async function generateAnswer(context, history, question) {
    const response = await portkey.chat.completions.create({
      messages: [
        {
          role: 'system',
          content: `Answer based on this context:\n\n${context}\n\nRelevant conversation history:\n${history || 'None'}`
        },
        {
          role: 'user',
          content: question
        }
      ],
      model: process.env.PORTKEY_MODEL,
      max_tokens: 1024
    });
    
    console.log('Messages:', JSON.stringify(`Answer based on this context:\n\n${context}\n\nRelevant conversation history:\n${history || 'None'}`, null, 2));

    return response.choices[0].message.content;
  }

  module.exports = { generateAnswer };