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

const BRAND_NAME = 'Construction AI Assistant';

const WELCOME_MESSAGE = `Hey! This is the ${BRAND_NAME}. 

*Builders:* Send a clear photo of your construction site here to analyze progress and notify your clients.

*Clients:* To join a project and receive updates, please send:
*JOIN [PROJECT_CODE]* (e.g., JOIN PROJ-001)`;

const FALLBACK_MESSAGE = `The ${BRAND_NAME} was unable to confidently analyze the image. Please upload a clearer structural or site photo.`;

module.exports = {
  STAGE_RANGES,
  MISSING_WORK_RULES,
  VALID_STAGES,
  TIMEOUT_MS,
  BRAND_NAME,
  WELCOME_MESSAGE,
  FALLBACK_MESSAGE,
  DEFAULT_PROJECT_ID,
  DEFAULT_PROJECT_NAME,
  DEFAULT_BUILDER_PHONE,
};
