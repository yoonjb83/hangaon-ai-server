import { createClient } from '@supabase/supabase-js';
import { GoogleGenerativeAI } from '@google/generative-ai';

const supabase = createClient(
process.env.SUPABASE_URL,
process.env.SUPABASE_ANON_KEY
);

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

export default async function handler(req, res) {
res.setHeader('Access-Control-Allow-Credentials', true);
res.setHeader('Access-Control-Allow-Origin', '*');
res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
res.setHeader('Access-Control-Allow-Headers', 'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version');

if (req.method === 'OPTIONS') {
res.status(200).end();
return;
}

if (req.method !== 'POST') {
return res.status(405).json({ error: 'POST 요청만 지원합니다.' });
}

try {
const query = req.body.query;
const userMeta = req.body.userMeta || {};
const branch = userMeta.branch || 'ALL';
  const embeddingModel = genAI.getGenerativeModel({ model: "text-embedding-004" });
const embeddingResult = await embeddingModel.embedContent(query);
const queryEmbedding = embeddingResult.embedding.values;

const { data: documents, error: searchError } = await supabase.rpc('match_documents', {
  query_embedding: queryEmbedding,
  match_count: 5,
  user_branch: branch
});

if (searchError) throw searchError;

let contextText = "";
if (documents && documents.length > 0) {
  contextText = documents.map(doc => doc.content).join('\n\n');
}

const prompt = `당신은 한가온한방병의원 경영지원 MSO 한가온컴퍼니의 친절하고 전문적인 AI 경영메이트입니다.
다음 사내 데이터를 바탕으로 질문에 답변하세요.
데이터에 없는 내용은 지어내지 말고 확인할 수 없다고 답변하세요.  

[사내 데이터]
${contextText}  

[질문]
${query}`;  

const chatModel = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
const result = await chatModel.generateContent(prompt);
const responseText = result.response.text();

res.status(200).json({ answer: responseText });
} catch (error) {
console.error(error);
res.status(500).json({ error: '서버 내부 오류가 발생했습니다.' });
}
}
