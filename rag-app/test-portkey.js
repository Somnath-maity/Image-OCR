require('dotenv').config();
const Portkey = require('portkey-ai').default;

const portkey = new Portkey({
  baseURL: process.env.PORTKEY_BASE_URL,
  apiKey: process.env.PORTKEY_API_KEY
});

async function main() {
  const response = await portkey.chat.completions.create({
    messages: [
      { role: "system", content: "You are a helpful assistant" },
      { role: "user", content: "What is Portkey" }
    ],
    model: "@aws-bedrock-use2/global.anthropic.claude-opus-4-5-20251101-v1:0",
    max_tokens: 512
  });

  console.log(response.choices[0].message.content);
}

main();