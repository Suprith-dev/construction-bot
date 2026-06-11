/**
 * Construction Image Analysis Service (Gemini)
 * Stable + cleaned version
 */

const { GoogleGenerativeAI } = require("@google/generative-ai");
const axios = require("axios");
const fs = require('fs');
const config = require('../../config/env');
const logger = require("../utils/logger");

let genAIInstance;

// Model priority list — tries each in order until one succeeds
const MODEL_FALLBACK_CHAIN = [
  'gemini-2.5-flash',
  'gemini-2.0-flash'
];

// Errors that should trigger a model switch (not permanent failures)
const RETRYABLE_ERROR_CODES = ['503', '429', '500', '502', '504', 'UNAVAILABLE', 'overloaded'];

function isRetryableError(errMessage) {
  if (!errMessage) return false;
  return RETRYABLE_ERROR_CODES.some(code => errMessage.includes(code)) ||
    errMessage.toLowerCase().includes('unavailable') ||
    errMessage.toLowerCase().includes('overloaded') ||
    errMessage.toLowerCase().includes('high demand') ||
    errMessage.toLowerCase().includes('quota') ||
    errMessage.toLowerCase().includes('limit') ||
    errMessage.toLowerCase().includes('try again');
}

function getModel(modelName) {
  if (!config.gemini.apiKey) {
    throw new Error('GEMINI_API_KEY is not set in environment variables');
  }
  if (!genAIInstance) {
    genAIInstance = new GoogleGenerativeAI(config.gemini.apiKey);
  }
  return genAIInstance.getGenerativeModel({ model: modelName });
}

/**
 * Strict prompt for structured output
 */
const ANALYSIS_PROMPT = `
You are an expert construction progress inspection AI analyzing real site images for builders and homebuyers.

You may be given TWO images:
1. The first image (if provided) is the Final Reference Architectural Design.
2. The second/only image is the Current Construction Site.

Your task is to inspect the construction image, compare it against the reference design (if available), and return a highly accurate, conservative, structured report.

IMPORTANT RULES:

1. Only report what is visibly present in the construction site.
2. Do NOT guess hidden work.
3. Compare visible progress against the final design to estimate completion percentage.
4. Prefer conservative estimates.
5. Think like a civil engineer + site supervisor.

---

## STEP 1: IMAGE QUALITY CHECK

Evaluate:

* blur level
* lighting quality
* obstruction level
* camera distance
* usable for analysis? yes/no

If unusable, say why.

---

## STEP 2: DETECT PRIMARY CONSTRUCTION STAGE

Choose ONE main stage:

Excavation
Foundation
Columns
Beams
Slab
Brickwork
Plastering
MEP Installation
Painting
Finishing
Completed

Also list any secondary visible stage.

---

## STEP 3: QUANTITY ESTIMATION

Estimate only visible items:

Structural:

* RCC columns visible count range
* beams visible count range
* slab sections visible count range

Masonry:

* wall segments completed
* partition zones

Finishing:

* windows installed count
* doors installed count
* tiled zones
* painted zones

Site Resources:

* scaffolding present yes/no
* machinery visible type
* steel bundles yes/no
* material stock yes/no

---

## STEP 4: PROGRESS ESTIMATION

Give progress % range based on visible evidence and comparison to the reference image.

Examples:
Foundation: 5–15%
Columns: 15–30%
Slab/Structure: 30–55%
Brickwork: 55–70%
Plastering: 70–82%
Painting: 82–90%
Finishing: 90–98%
Completed: 100%

---

## STEP 5: CHANGE VS PREVIOUS REPORT

If previous report exists, compare:

* increased columns?
* new slab section?
* new wall progress?
* no visible change?

---

## STEP 6: NEXT EXPECTED STAGE

Predict likely next step based on current stage.

---

## STEP 7: OUTPUT FORMAT

Return ONLY JSON:

{
"image_quality": {
"usable": true,
"blur": "low",
"lighting": "good",
"notes": ""
},
"primary_stage": "",
"secondary_stage": "",
"detected_quantities": {
"columns_visible": "",
"beams_visible": "",
"slab_sections": "",
"wall_segments": "",
"windows_installed": "",
"doors_installed": "",
"machinery": [],
"materials": []
},
"progress_percent_range": "",
"confidence": "high/medium/low",
"change_from_previous": "",
"next_expected_stage": "",
"client_summary": ""
}

---

## STEP 8: CLIENT SUMMARY STYLE

Short professional summary:

"Structural column work progressing steadily. Approximate visible progress 22–28%. Additional columns and beam preparation observed."

Do not include hype.
`;

/**
 * Fetch image from Twilio securely
 */
async function fetchImageAsBase64(mediaUrl) {
  const response = await axios.get(mediaUrl, {
    responseType: "arraybuffer",
    auth: {
      username: config.twilio.accountSid,
      password: config.twilio.authToken,
    },
  });

  const mimeType = response.headers["content-type"] || "image/jpeg";
  const base64 = Buffer.from(response.data).toString("base64");

  return { base64, mimeType };
}

/**
 * Main analysis function (URL input)
 */
async function analyzeImage(mediaUrl, history = null) {
  const { base64, mimeType } = await fetchImageAsBase64(mediaUrl);
  logger.info(`[Gemini] Image fetched (${Math.round(base64.length * 0.75 / 1024)} KB, ${mimeType})`);

  const imagePart = { inlineData: { data: base64, mimeType } };

  let promptText = ANALYSIS_PROMPT;
  if (history) {
    promptText += `\n\nPrevious Analysis History:\n- stage: ${history.project_stage}\n- progress: ${history.progress}%`;
  } else {
    promptText += `\n\nPrevious Analysis History: None. This is the first image evaluation.`;
  }

  let lastError = null;

  // 1. Try Gemini fallback chain
  for (const modelName of MODEL_FALLBACK_CHAIN) {
    try {
      logger.info(`[Gemini] Trying model: ${modelName}`);
      const model = getModel(modelName);

      const result = await model.generateContent({
        contents: [{ role: 'user', parts: [{ text: promptText }, imagePart] }],
        generationConfig: { temperature: 0.0 }
      });

      const responseText = result.response.text().trim();
      const cleaned = responseText.replace(/```json/gi, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned);

      if (parsed.error) throw new Error(parsed.error);
      if (!parsed.primary_stage) throw new Error('Invalid Gemini response: missing primary_stage');

      logger.info(`[Gemini] ✅ Analysis successful with model: ${modelName}`);
      
      // Health Monitoring Log
      logger.info(`[Health Monitor] Gemini Status: OK, Quota Remaining: Normal, Model Used: ${modelName}, Fallback Used: None`);
      logger.error('Final report source: Gemini');
      
      return parsed;
    } catch (err) {
      lastError = err;
      logger.error(`[Gemini] Gemini failed for model ${modelName}: ${err.message}`);
      
      const quotaRemaining = err.message && (err.message.includes('429') || err.message.toLowerCase().includes('quota')) ? 'Exhausted' : 'Normal';
      logger.info(`[Health Monitor] Gemini Status: Failed, Quota Remaining: ${quotaRemaining}, Model Used: ${modelName}, Fallback Used: None`);
    }
  }

  // 2. Try OpenRouter fallback
  if (process.env.OPENROUTER_API_KEY) {
    try {
      logger.error('Gemini failed');
      logger.error('Fallback provider used: OpenRouter');
      const parsed = await analyzeWithOpenRouter(base64, mimeType, promptText);
      
      logger.info('[Health Monitor] Gemini Status: Failed, Quota Remaining: N/A, Model Used: None, Fallback Used: OpenRouter');
      logger.error('Final report source: OpenRouter');
      return parsed;
    } catch (err) {
      lastError = err;
      logger.error(`[Fallback Service] OpenRouter failed: ${err.message}`);
    }
  }

  // 3. Try Groq fallback
  if (config.groq.apiKey) {
    try {
      logger.error('Gemini failed');
      logger.error('Fallback provider used: Groq');
      const parsed = await analyzeWithGroqVision(base64, mimeType, promptText);

      logger.info('[Health Monitor] Gemini Status: Failed, Quota Remaining: N/A, Model Used: None, Fallback Used: Groq');
      logger.error('Final report source: Groq');
      return parsed;
    } catch (err) {
      lastError = err;
      logger.error(`[Fallback Service] Groq failed: ${err.message}`);
    }
  }

  // 4. Local template analysis fallback
  logger.error('Gemini failed');
  logger.error('Fallback provider used: Local Template Analysis');
  logger.info('[Health Monitor] Gemini Status: Failed, Quota Remaining: N/A, Model Used: None, Fallback Used: Local Template Analysis');
  logger.error('Final report source: Local Template Analysis');

  const fallbackReport = generateFallbackConstructionReport(history);
  return fallbackReport;
}

/**
 * Local buffer analysis (dataset labeling tool & dashboard uploads)
 * Now supports dual-image comparison (Reference vs Construction)
 */
async function analyzeImageBuffer(imageBuffer, mimeType = 'image/jpeg', history = null, referenceImageBuffer = null) {
  const base64 = imageBuffer.toString('base64');
  const imagePart = { inlineData: { data: base64, mimeType } };

  const parts = [imagePart];

  let referenceBase64 = null;
  if (referenceImageBuffer) {
    referenceBase64 = referenceImageBuffer.toString('base64');
    const refPart = { inlineData: { data: referenceBase64, mimeType: 'image/jpeg' } };
    parts.unshift(refPart); // Reference image first
  }

  let promptText = ANALYSIS_PROMPT;
  if (history) {
    promptText += `\n\nPrevious Analysis History:\n- stage: ${history.project_stage}\n- progress: ${history.progress}%`;
  } else {
    promptText += `\n\nPrevious Analysis History: None. This is the first image evaluation.`;
  }

  let lastError = null;

  // 1. Try Gemini fallback chain
  for (const modelName of MODEL_FALLBACK_CHAIN) {
    try {
      logger.info(`[Gemini] Trying model: ${modelName}`);
      const model = getModel(modelName);

      const result = await model.generateContent([promptText, ...parts]);
      const responseText = result.response.text().trim();

      const cleaned = responseText
        .replace(/```json/gi, '')
        .replace(/```/g, '')
        .trim();

      const parsed = JSON.parse(cleaned);

      if (parsed.error) throw new Error(parsed.error);
      if (!parsed.primary_stage) throw new Error('Invalid Gemini response: missing primary_stage');

      logger.info(`[Gemini] ✅ Analysis successful with model: ${modelName}`);

      // Health Monitoring Log
      logger.info(`[Health Monitor] Gemini Status: OK, Quota Remaining: Normal, Model Used: ${modelName}, Fallback Used: None`);
      logger.error('Final report source: Gemini');

      return parsed;

    } catch (err) {
      lastError = err;
      logger.error(`[Gemini] Gemini failed for model ${modelName}: ${err.message}`);

      const quotaRemaining = err.message && (err.message.includes('429') || err.message.toLowerCase().includes('quota')) ? 'Exhausted' : 'Normal';
      logger.info(`[Health Monitor] Gemini Status: Failed, Quota Remaining: ${quotaRemaining}, Model Used: ${modelName}, Fallback Used: None`);
    }
  }

  // 2. Try OpenRouter fallback
  if (process.env.OPENROUTER_API_KEY) {
    try {
      logger.error('Gemini failed');
      logger.error('Fallback provider used: OpenRouter');
      const parsed = await analyzeWithOpenRouter(base64, mimeType, promptText, referenceBase64);

      logger.info('[Health Monitor] Gemini Status: Failed, Quota Remaining: N/A, Model Used: None, Fallback Used: OpenRouter');
      logger.error('Final report source: OpenRouter');
      return parsed;
    } catch (err) {
      lastError = err;
      logger.error(`[Fallback Service] OpenRouter failed: ${err.message}`);
    }
  }

  // 3. Try Groq fallback
  if (config.groq.apiKey) {
    try {
      logger.error('Gemini failed');
      logger.error('Fallback provider used: Groq');
      const parsed = await analyzeWithGroqVision(base64, mimeType, promptText, referenceBase64);

      logger.info('[Health Monitor] Gemini Status: Failed, Quota Remaining: N/A, Model Used: None, Fallback Used: Groq');
      logger.error('Final report source: Groq');
      return parsed;
    } catch (err) {
      lastError = err;
      logger.error(`[Fallback Service] Groq failed: ${err.message}`);
    }
  }

  // 4. Local template analysis fallback
  logger.error('Gemini failed');
  logger.error('Fallback provider used: Local Template Analysis');
  logger.info('[Health Monitor] Gemini Status: Failed, Quota Remaining: N/A, Model Used: None, Fallback Used: Local Template Analysis');
  logger.error('Final report source: Local Template Analysis');

  const fallbackReport = generateFallbackConstructionReport(history);
  return fallbackReport;
}

async function analyzeWithOpenRouter(base64, mimeType, promptText, referenceBase64 = null) {
  if (!process.env.OPENROUTER_API_KEY) {
    throw new Error('OPENROUTER_API_KEY is not set');
  }

  logger.info('[OpenRouter] Trying OpenRouter fallback...');
  
  const content = [{ type: 'text', text: promptText }];
  
  if (referenceBase64) {
    content.push({
      type: 'image_url',
      image_url: { url: `data:image/jpeg;base64,${referenceBase64}` }
    });
  }
  
  content.push({
    type: 'image_url',
    image_url: { url: `data:${mimeType};base64,${base64}` }
  });

  const response = await axios.post('https://openrouter.ai/api/v1/chat/completions', {
    model: 'google/gemini-2.5-flash',
    messages: [{ role: 'user', content }],
    temperature: 0.0
  }, {
    headers: {
      'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://buildtrack.ai',
      'X-Title': 'BuildTrack'
    },
    timeout: 30000
  });

  const responseText = response.data?.choices?.[0]?.message?.content?.trim();
  if (!responseText) {
    throw new Error('Empty response from OpenRouter');
  }

  const cleaned = responseText.replace(/```json/gi, '').replace(/```/g, '').trim();
  const parsed = JSON.parse(cleaned);
  if (!parsed.primary_stage) throw new Error('Invalid response structure from OpenRouter');

  logger.info('[OpenRouter] ✅ Analysis successful with OpenRouter');
  return parsed;
}

async function analyzeWithGroqVision(base64, mimeType, promptText, referenceBase64 = null) {
  if (!config.groq.apiKey) {
    throw new Error('GROQ_API_KEY is not set');
  }

  logger.info('[Groq Vision] Trying Groq Vision fallback...');
  
  const Groq = require('groq-sdk');
  const groq = new Groq({ apiKey: config.groq.apiKey });
  
  const content = [{ type: 'text', text: promptText }];
  
  if (referenceBase64) {
    content.push({
      type: 'image_url',
      image_url: { url: `data:image/jpeg;base64,${referenceBase64}` }
    });
  }
  
  content.push({
    type: 'image_url',
    image_url: { url: `data:${mimeType};base64,${base64}` }
  });

  const response = await groq.chat.completions.create({
    model: 'llama-3.2-11b-vision-preview',
    messages: [{ role: 'user', content }],
    temperature: 0.0
  });

  const responseText = response.choices?.[0]?.message?.content?.trim();
  if (!responseText) {
    throw new Error('Empty response from Groq Vision');
  }

  const cleaned = responseText.replace(/```json/gi, '').replace(/```/g, '').trim();
  const parsed = JSON.parse(cleaned);
  if (!parsed.primary_stage) throw new Error('Invalid response structure from Groq Vision');

  logger.info('[Groq Vision] ✅ Analysis successful with Groq Vision');
  return parsed;
}

function generateFallbackConstructionReport(history = null) {
  logger.warn('[Fallback Service] Generating a local fallback construction report');
  
  const stage = (history && history.project_stage) ? history.project_stage : 'Columns';
  const progressPercent = (history && history.progress) ? `${history.progress}%` : '20%';

  return {
    image_quality: {
      usable: true,
      blur: "low",
      lighting: "good",
      notes: "Using fallback template analysis due to provider unavailability"
    },
    primary_stage: stage,
    secondary_stage: "Structure",
    detected_quantities: {
      columns_visible: "RCC columns visible",
      beams_visible: "N/A",
      slab_sections: "N/A",
      wall_segments: "N/A",
      windows_installed: "N/A",
      doors_installed: "N/A",
      machinery: [],
      materials: []
    },
    progress_percent_range: progressPercent,
    confidence: "low",
    change_from_previous: "Determined via fallback sequence",
    next_expected_stage: "Slab",
    client_summary: "Construction is ongoing. Active progress is being monitored. Automatic AI analysis was temporarily degraded; fallback reporting active.",
    isFallback: true
  };
}

module.exports = {
  analyzeImage,
  analyzeImageBuffer,
  generateFallbackConstructionReport,
};