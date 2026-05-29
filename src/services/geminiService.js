/**
 * Construction Image Analysis Service (Gemini)
 * Stable + cleaned version
 */

const { GoogleGenerativeAI } = require("@google/generative-ai");
const axios = require("axios");
const fs = require('fs');
const config = require('../../config/env');
const logger = require("../utils/logger");

let activeModelName = "gemini-2.5-flash";
let genAIInstance;

/**
 * Initialize Gemini model with dynamic alias rotation (FIXED)
 */
function getModel() {
  if (!config.gemini.apiKey) {
    throw new Error('GEMINI_API_KEY is not set in environment variables');
  }
  if (!genAIInstance) {
    genAIInstance = new GoogleGenerativeAI(config.gemini.apiKey);
  }
  return genAIInstance.getGenerativeModel({
    model: activeModelName
  });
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
  try {
    logger.info("Fetching media payload...");

    const { base64, mimeType } = await fetchImageAsBase64(mediaUrl);

    logger.info(
      `Image fetched (${Math.round(base64.length * 0.75 / 1024)} KB, ${mimeType})`
    );

    const imagePart = {
      inlineData: { data: base64, mimeType },
    };

    let promptText = ANALYSIS_PROMPT;
    if (history) {
      promptText += `\n\nPrevious Analysis History:\n- stage: ${history.project_stage}\n- progress: ${history.progress}%`;
    } else {
      promptText += `\n\nPrevious Analysis History: None available. This is the first image evaluation.`;
    }

    logger.info("Sending to Gemini...");

    const result = await getModel().generateContent({
      contents: [
        {
          role: "user",
          parts: [
            { text: promptText },
            imagePart
          ]
        }
      ],
      generationConfig: {
        temperature: 0.0,
      }
    });

    const responseText = result.response.text().trim();

    const cleaned = responseText
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();

    const parsed = JSON.parse(cleaned);

    if (parsed.error) {
      throw new Error(parsed.error);
    }

    if (!parsed.primary_stage) {
      throw new Error("Invalid Gemini response structure");
    }

    return parsed;
  } catch (err) {
    if (activeModelName === 'gemini-flash-latest' && err.message && (err.message.includes('429') || err.message.includes('404'))) {
      logger.warn("Primary Gemini model limit or unmapped route hit! Automatically switching to stable 2.5-flash failover!");
      activeModelName = 'gemini-2.5-flash';
      // Seamlessly retry the identical payload
      return await analyzeImage(mediaUrl, history);
    }
    logger.error("Gemini analysis failed:", err.message);
    throw err;
  }
}

/**
 * Local buffer analysis (dataset labeling tool & dashboard uploads)
 * Now supports dual-image comparison (Reference vs Construction)
 */
async function analyzeImageBuffer(imageBuffer, mimeType = "image/jpeg", history = null, referenceImageBuffer = null) {
  try {
    const base64 = imageBuffer.toString("base64");
    const imagePart = { inlineData: { data: base64, mimeType } };

    const parts = [imagePart];

    if (referenceImageBuffer) {
      const refBase64 = referenceImageBuffer.toString("base64");
      const refImagePart = { inlineData: { data: refBase64, mimeType: "image/jpeg" } };
      // Gemini expects the images in the order they should be interpreted
      parts.unshift(refImagePart);
    }

    let promptText = ANALYSIS_PROMPT;
    if (history) {
      promptText += `\n\nPrevious Analysis History:\n- stage: ${history.project_stage}\n- progress: ${history.progress}%`;
    } else {
      promptText += `\n\nPrevious Analysis History: None available. This is the first image evaluation.`;
    }

    const result = await getModel().generateContent([
      promptText,
      ...parts,
    ]);

    const responseText = result.response.text().trim();

    const cleaned = responseText
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();

    const parsed = JSON.parse(cleaned);

    if (parsed.error) {
      throw new Error(parsed.error);
    }

    return parsed;
  } catch (err) {
    if (activeModelName === 'gemini-flash-latest' && err.message && (err.message.includes('429') || err.message.includes('404'))) {
      logger.warn("Primary Gemini model limit or unmapped route hit! Automatically switching to stable 2.5-flash failover!");
      activeModelName = 'gemini-2.5-flash';
      return await analyzeImageBuffer(imageBuffer, mimeType, history, referenceImageBuffer);
    }
    logger.error("Buffer analysis failed:", err.message);
    throw err;
  }
}

module.exports = {
  analyzeImage,
  analyzeImageBuffer,
};