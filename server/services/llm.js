import db from '../db.js';

const OPENROUTER_BASE_URL = (process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1').trim().replace(/\/+$/, '');

/**
 * Get all settings from DB as a key-value object
 */
function getSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const settings = {};
  for (const row of rows) {
    settings[row.key] = row.value;
  }
  return settings;
}

/**
 * Build the user prompt from input data
 */
function buildUserPrompt(userInput, lang = 'zh') {
  const {
    company_name,
    company_industry,
    company_size,
    company_revenue,
    overseas_operations,
    target_country,
    business_objective,
    specific_questions,
  } = userInput;

  let prompt;
  if (lang === 'en') {
    prompt = `## Company Information

- **Company Name**: ${company_name || 'Not provided'}
- **Industry**: ${company_industry || 'Not provided'}
- **Company Size**: ${company_size || 'Not provided'}
- **Annual Revenue**: ${company_revenue || 'Not provided'}
- **Existing Overseas Operations**: ${overseas_operations || 'None'}

## Target Country

${target_country}

## Investment Objective

${business_objective || 'Not provided'}
`;
  } else {
    prompt = `## 企业信息

- **企业名称**：${company_name || '未提供'}
- **所属行业**：${company_industry || '未提供'}
- **企业规模**：${company_size || '未提供'}
- **年营收**：${company_revenue || '未提供'}
- **现有海外业务**：${overseas_operations || '无'}

## 目标国家

${target_country}

## 投资目的

${business_objective || '未提供'}
`;
  }

  if (specific_questions) {
    let questions = specific_questions;
    if (typeof questions === 'string') {
      try {
        questions = JSON.parse(questions);
      } catch {
        questions = [questions];
      }
    }
    if (Array.isArray(questions) && questions.length > 0) {
      prompt += lang === 'en' ? `\n## Specific Questions\n\n` : `\n## 具体问题\n\n`;
      questions.forEach((q, i) => {
        prompt += `${i + 1}. ${q}\n`;
      });
    }
  }

  prompt += lang === 'en'
    ? `\nPlease generate a complete overseas investment risk assessment report based on the information above. The output must be valid JSON, strictly following the JSON structure in the system prompt.`
    : `\n请根据以上信息，生成完整的海外投资风险评估报告。输出必须是有效的JSON格式，严格按照系统提示中的JSON结构。`;

  return prompt;
}

/**
 * Call OpenRouter API
 */
async function callOpenRouter(systemPrompt, userPrompt, model) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error('未配置 OPENROUTER_API_KEY 环境变量');
  }

  const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
      'HTTP-Referer': 'https://globalventure.app',
      'X-Title': 'GlobalVenture Investment Advisory',
    },
    body: JSON.stringify({
      model: model || 'google/gemini-2.5-flash-preview',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.3,
      max_tokens: 32000,
    }),
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`OpenRouter API error (${response.status}): ${errBody}`);
  }

  const data = await response.json();
  if (!data.choices || !data.choices[0]) {
    throw new Error('OpenRouter API 返回结果为空');
  }

  return data.choices[0].message.content;
}

/**
 * Call Kimi (Moonshot) API
 */
async function callKimi(systemPrompt, userPrompt, model) {
  const apiKey = process.env.KIMI_API_KEY;
  if (!apiKey) {
    throw new Error('未配置 KIMI_API_KEY 环境变量');
  }

  const response = await fetch('https://api.moonshot.cn/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: model || 'moonshot-v1-128k',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.3,
      max_tokens: 32000,
    }),
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`Kimi API error (${response.status}): ${errBody}`);
  }

  const data = await response.json();
  if (!data.choices || !data.choices[0]) {
    throw new Error('Kimi API 返回结果为空');
  }

  return data.choices[0].message.content;
}

/**
 * Call Gemini API (Google AI Studio)
 */
async function callGemini(systemPrompt, userPrompt, model) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('未配置 GEMINI_API_KEY 环境变量');
  }

  const modelName = model || 'gemini-2.5-flash-preview-05-20';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 32000,
      },
    }),
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errBody}`);
  }

  const data = await response.json();
  if (!data.candidates || !data.candidates[0] || !data.candidates[0].content) {
    throw new Error('Gemini API 返回结果为空');
  }

  return data.candidates[0].content.parts[0].text;
}

/**
 * Call DeepSeek API
 */
async function callDeepSeek(systemPrompt, userPrompt, model) {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    throw new Error('未配置 DEEPSEEK_API_KEY 环境变量');
  }

  const response = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: model || 'deepseek-chat',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.3,
      max_tokens: 32000,
    }),
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`DeepSeek API error (${response.status}): ${errBody}`);
  }

  const data = await response.json();
  if (!data.choices || !data.choices[0]) {
    throw new Error('DeepSeek API 返回结果为空');
  }

  return data.choices[0].message.content;
}

/**
 * Parse LLM response text into structured report data
 */
function parseReportContent(rawContent) {
  let content = rawContent.trim();

  // Remove markdown code block wrappers if present
  if (content.startsWith('```json')) {
    content = content.slice(7);
  } else if (content.startsWith('```')) {
    content = content.slice(3);
  }
  if (content.endsWith('```')) {
    content = content.slice(0, -3);
  }
  content = content.trim();

  try {
    const parsed = JSON.parse(content);

    // Validate basic structure
    if (!parsed.title || !parsed.sections || !Array.isArray(parsed.sections)) {
      throw new Error('JSON结构缺少必要字段（title, sections）');
    }

    return parsed;
  } catch (parseErr) {
    // Try to extract JSON from the content
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        const extracted = JSON.parse(jsonMatch[0]);
        if (extracted.title && extracted.sections) {
          return extracted;
        }
      } catch {
        // Fall through to error
      }
    }

    throw new Error(`无法解析LLM返回的JSON: ${parseErr.message}`);
  }
}

/**
 * Generate a report using the configured LLM provider
 */
export async function generateReport(userInput, lang = 'zh') {
  const settings = getSettings();
  const provider = settings.llm_provider || 'deepseek';
  const model = settings.llm_model || 'deepseek-chat';
  const systemPrompt = lang === 'en'
    ? (settings.system_prompt_en || settings.system_prompt)
    : settings.system_prompt;

  if (!systemPrompt) {
    throw new Error(lang === 'en' ? 'System prompt not configured' : '系统提示词未配置');
  }

  const userPrompt = buildUserPrompt(userInput, lang);

  console.log(`[LLM] Using provider: ${provider}, model: ${model}`);

  let rawContent;

  switch (provider) {
    case 'openrouter':
      rawContent = await callOpenRouter(systemPrompt, userPrompt, model);
      break;
    case 'kimi':
      rawContent = await callKimi(systemPrompt, userPrompt, model);
      break;
    case 'gemini':
      rawContent = await callGemini(systemPrompt, userPrompt, model);
      break;
    case 'deepseek':
      rawContent = await callDeepSeek(systemPrompt, userPrompt, model);
      break;
    default:
      throw new Error(`不支持的LLM提供商: ${provider}`);
  }

  console.log(`[LLM] Raw response length: ${rawContent.length}`);

  const reportData = parseReportContent(rawContent);
  return reportData;
}

/**
 * Generate an image using OpenRouter (optional feature)
 */
export async function generateImage(prompt) {
  const settings = getSettings();
  if (settings.image_enabled !== 'true') {
    return null;
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    console.warn('[Image] OPENROUTER_API_KEY not set, skipping image generation');
    return null;
  }

  try {
    const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'HTTP-Referer': 'https://globalventure.app',
        'X-Title': 'GlobalVenture Investment Advisory',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash-preview-05-20',
        messages: [
          {
            role: 'user',
            content: `Generate a professional business infographic image for the following topic. The image should be clean, modern, and suitable for a professional investment report. Topic: ${prompt}`,
          },
        ],
        temperature: 0.5,
      }),
    });

    if (!response.ok) {
      console.warn(`[Image] OpenRouter image API error: ${response.status}`);
      return null;
    }

    const data = await response.json();
    if (data.choices && data.choices[0] && data.choices[0].message) {
      const msg = data.choices[0].message;
      // Check for base64 image in content
      if (msg.content && typeof msg.content === 'string' && msg.content.startsWith('data:image')) {
        return msg.content;
      }
      // Check for multi-part content with image
      if (Array.isArray(msg.content)) {
        for (const part of msg.content) {
          if (part.type === 'image_url' && part.image_url) {
            return part.image_url.url;
          }
        }
      }
    }

    return null;
  } catch (err) {
    console.warn('[Image] Image generation failed:', err.message);
    return null;
  }
}
