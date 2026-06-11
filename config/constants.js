/**
 * Application constants — stage ranges, expected work, thresholds.
 * All progress logic derives from these mappings. No magic numbers elsewhere.
 */

const STAGE_RANGES = {
  'Foundation': { progress: 10 },
  'Columns': { progress: 20 },
  'Slab': { progress: 40 },
  'Brickwork': { progress: 60 },
  'Plastering': { progress: 75 },
  'Painting': { progress: 85 },
  'Finishing': { progress: 95 },
  'Completed': { progress: 100 },
  'Unknown': { progress: 0 },
};

const MISSING_WORK_RULES = {
  'Site Clearing': ['Foundation', 'Structure', 'Slab', 'Walls', 'Plastering', 'Electrical', 'Finishing'],
  'Foundation': ['Structure', 'Slab', 'Walls', 'Plastering', 'Electrical', 'Finishing'],
  'Columns / Structure': ['Slab', 'Walls', 'Plastering', 'Electrical', 'Finishing'],
  'Slab / Floor Casting': ['Walls', 'Plastering', 'Electrical', 'Finishing'],
  'Brickwork / Walls': ['Plastering', 'Electrical', 'Finishing'],
  'Plastering': ['Electrical', 'Finishing'],
  'Electrical / Plumbing': ['Finishing'],
  'Finishing': ['Final inspection', 'handover'],
  'Completed': [],
  'Unknown': ['Needs clearer image'],
};

const DEFAULT_PROJECT_ID = 'SKYLINE';
const DEFAULT_PROJECT_NAME = 'Skyline Residency';
const DEFAULT_BUILDER_PHONE = 'whatsapp:+918096886110';

const VALID_STAGES = Object.keys(STAGE_RANGES);

const TIMEOUT_MS = 60000;

const BRAND_NAME = 'BuildTrack';
const PRODUCT_TAGLINE = 'AI Construction Progress Tracking';

const WELCOME_MESSAGE = `🏗️ *Welcome to BuildTrack!*

_AI-powered construction progress tracking_

*For Builders:*
Send a clear site photo to analyze progress and instantly notify all your clients.

*For Clients:*
Join your project to receive automated progress updates:
*JOIN [PROJECT_CODE]* (e.g., JOIN SKYLINE)

Need help? Send *HELP*`;

const FALLBACK_MESSAGE = `The ${BRAND_NAME} was unable to confidently analyze the image. Please upload a clearer structural or site photo.`;

module.exports = {
  STAGE_RANGES,
  MISSING_WORK_RULES,
  VALID_STAGES,
  TIMEOUT_MS,
  BRAND_NAME,
  PRODUCT_TAGLINE,
  WELCOME_MESSAGE,
  FALLBACK_MESSAGE,
  DEFAULT_PROJECT_ID,
  DEFAULT_PROJECT_NAME,
  DEFAULT_BUILDER_PHONE,
};
