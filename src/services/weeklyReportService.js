const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const mongoose = require('mongoose');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const WeeklyReport = require('../models/WeeklyReport');
const Project = require('../models/Project');
const User = require('../models/User');
const Update = require('../models/Update');
const Analysis = require('../models/Analysis');

const { sendMessage } = require('./whatsappService');
const logger = require('../utils/logger');
const config = require('../../config/env');

/**
 * Returns standard week number of the year for a given date.
 */
function getWeekNumber(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

/**
 * Programmatic fallback weekly insight generator.
 */
function generateProgrammaticInsight(updates, netProgress) {
  const progressChange = `Progress increased by ${netProgress}%.`;
  
  let milestone = "Site updates were recorded and structural progress was monitored.";
  let nextActivity = "Continue with the current phase of structural and finishing works.";

  if (updates.length > 0) {
    const lastUpdate = updates[updates.length - 1];
    const lastStage = lastUpdate.stage || lastUpdate.currentStage || 'Structure';
    
    milestone = `${lastStage} work is currently progressing.`;
    
    switch (lastStage.toLowerCase()) {
      case 'excavation':
        nextActivity = 'Complete structural footing and prepare for foundation concrete.';
        break;
      case 'foundation':
        nextActivity = 'Begin column reinforcement and shuttering.';
        break;
      case 'columns':
        nextActivity = 'Prepare beam formwork and reinforcement.';
        break;
      case 'beams':
        nextActivity = 'Set up deck shuttering and lay slab reinforcement.';
        break;
      case 'slab':
        nextActivity = 'Continue concrete curing and begin brickwork preparation.';
        break;
      case 'brickwork':
        nextActivity = 'Complete partition walls and initiate MEP piping layout.';
        break;
      case 'plastering':
        nextActivity = 'Ensure surface curing and prepare for primary painting.';
        break;
      case 'painting':
        nextActivity = 'Begin secondary coat painting and finishing installations.';
        break;
      case 'mep installation':
        nextActivity = 'Install plumbing fixtures, electrical panels, and switches.';
        break;
      case 'finishing':
        nextActivity = 'Conduct final snagging lists and prepare for handover.';
        break;
      case 'completed':
        milestone = 'Project structures and primary deliverables completed.';
        nextActivity = 'Begin structural hand-over documentation and final cleaning.';
        break;
    }
  } else {
    milestone = "No updates were uploaded during this week.";
    nextActivity = "Ensure regular site updates are uploaded to the bot.";
  }

  return {
    progress_change: progressChange,
    milestone: milestone,
    next_activity: nextActivity
  };
}

/**
 * Calls Gemini to generate weekly construction insights.
 */
async function generateWeeklyInsight(project, updates, netProgress) {
  if (updates.length === 0) {
    return {
      progress_change: "Progress increased by 0%.",
      milestone: "No updates were uploaded during this week.",
      next_activity: "Ensure regular site updates are uploaded to the bot."
    };
  }

  if (!config.gemini.apiKey) {
    logger.warn('[WeeklyReport] Gemini API key not found. Using programmatic fallback.');
    return generateProgrammaticInsight(updates, netProgress);
  }

  try {
    const genAI = new GoogleGenerativeAI(config.gemini.apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    const updatesSummary = updates.map((u, i) => {
      const dateStr = u.createdAt.toISOString().slice(0, 10);
      return `Update #${i + 1} (${dateStr}): Stage: ${u.stage || u.currentStage}, Progress: ${u.progress || u.progressPercentage}%, AI Summary: ${u.report || u.reportText}`;
    }).join('\n\n');

    const promptText = `
You are an expert construction site supervisor and AI analyst.
Analyze the following construction progress updates uploaded during this week for the project "${project.projectName}":

${updatesSummary}

The net progress change this week is ${netProgress}%.

Generate a weekly summary in JSON format with exactly the following fields:
1. "progress_change": A short description of progress change (e.g., "Progress increased by ${netProgress}%.").
2. "milestone": The main milestone or key achievement during the week based on the updates (e.g., "Slab concrete completed."). If no specific milestone was reached, summarize the work done.
3. "next_activity": The recommended next activity for the construction crew based on the current stage and progress (e.g., "Continue curing and begin brickwork preparation.").

Respond ONLY with a valid JSON object. Do not include markdown code block formatting (like \`\`\`json).
`;

    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: promptText }] }],
      generationConfig: { temperature: 0.2 }
    });

    const responseText = result.response.text().trim();
    const cleaned = responseText.replace(/```json/gi, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleaned);

    if (parsed.progress_change && parsed.milestone && parsed.next_activity) {
      return parsed;
    }
    throw new Error('Gemini response lacks required fields');
  } catch (err) {
    logger.warn(`[WeeklyReport] Gemini weekly insights failed: ${err.message}. Using programmatic fallback.`);
    return generateProgrammaticInsight(updates, netProgress);
  }
}

/**
 * Main weekly reports generator job function.
 */
async function generateWeeklyReports() {
  logger.info('[WeeklyReport] Started generation');

  // Define date range: Monday at 00:00:00 to current time (Saturday)
  const weekEnd = new Date();
  const weekStart = new Date(weekEnd);
  const day = weekEnd.getDay(); // 0 Sunday, 1 Monday, ... 6 Saturday
  const daysToSubtract = day === 0 ? 6 : day - 1; // subtract to Monday
  weekStart.setDate(weekEnd.getDate() - daysToSubtract);
  weekStart.setHours(0, 0, 0, 0);

  // Fetch active projects
  const projects = await Project.find({
    $or: [
      { status: 'ACTIVE' },
      { status: { $exists: false } }
    ],
    isDeleted: { $ne: true }
  });

  for (const project of projects) {
    try {
      logger.info(`[WeeklyReport] Project: ${project.projectId}`);

      // Fetch completed updates in the week range
      const updates = await Analysis.find({
        projectId: project.projectId,
        status: 'completed',
        createdAt: { $gte: weekStart, $lte: weekEnd }
      }).sort({ createdAt: 1 }).lean();

      logger.info(`[WeeklyReport] Updates found: ${updates.length}`);

      // Progress calculations
      let progressStart = 0;
      let progressEnd = 0;
      let netProgress = 0;

      if (updates.length > 0) {
        progressStart = updates[0].progressPercentage || updates[0].progress || 0;
        progressEnd = updates[updates.length - 1].progressPercentage || updates[updates.length - 1].progress || 0;
        netProgress = progressEnd - progressStart;
      } else {
        // Fetch last update before this week
        const lastUpdateBefore = await Analysis.findOne({
          projectId: project.projectId,
          status: 'completed',
          createdAt: { $lt: weekStart }
        }).sort({ createdAt: -1 }).lean();

        progressStart = lastUpdateBefore ? (lastUpdateBefore.progressPercentage || lastUpdateBefore.progress || 0) : 0;
        progressEnd = progressStart;
        netProgress = 0;
      }

      // Find builder details
      const builder = await User.findOne({
        phone: project.ownerPhone || project.builderPhone,
        isDeleted: { $ne: true }
      });

      if (!builder) {
        logger.warn(`[WeeklyReport] Builder not found for project ${project.projectId} with phone ${project.ownerPhone || project.builderPhone}`);
        continue;
      }

      // Generate filename: Weekly_Report_<PROJECT_CODE>_<YYYY_MM_DD>.xlsx
      const dateString = weekEnd.toISOString().slice(0, 10).replace(/-/g, '_');
      const filename = `Weekly_Report_${project.projectId}_${dateString}.xlsx`;
      const relativeReportPath = `/public/reports/weekly/${filename}`;
      const absoluteReportDir = path.join(process.cwd(), 'public', 'reports', 'weekly');
      
      // Auto-create directories
      fs.mkdirSync(absoluteReportDir, { recursive: true });
      const absoluteReportPath = path.join(absoluteReportDir, filename);

      // AI insight generation
      const insight = await generateWeeklyInsight(project, updates, netProgress);

      // Build spreadsheet structure
      const rows = [];
      
      // PROJECT SUMMARY
      rows.push(["PROJECT SUMMARY"]);
      rows.push(["Project Name", project.projectName]);
      rows.push(["Builder Name", builder.name || builder.phone]);
      rows.push(["Week Start", weekStart.toISOString().slice(0, 10)]);
      rows.push(["Week End", weekEnd.toISOString().slice(0, 10)]);
      rows.push(["Total Updates", updates.length]);
      rows.push(["Progress Start", `${progressStart}%`]);
      rows.push(["Progress End", `${progressEnd}%`]);
      rows.push(["Net Progress", `${netProgress >= 0 ? '+' : ''}${netProgress}%`]);
      rows.push([]); // Empty row separator

      // UPDATE HISTORY TABLE
      rows.push(["UPDATE HISTORY"]);
      rows.push(["Date", "Progress %", "Construction Stage", "AI Analysis Summary", "Clients Notified", "Delivery Status"]);

      if (updates.length > 0) {
        for (const upd of updates) {
          // Find corresponding Update to get notified stats
          const matchUpdate = await Update.findOne({
            projectId: project.projectId,
            $or: [
              { message: upd.report },
              { message: upd.reportText }
            ]
          }).lean();

          const clientsNotified = matchUpdate ? (matchUpdate.deliveredCount || matchUpdate.sentCount || 0) + (matchUpdate.failedCount || 0) : 0;
          
          let deliveryStatus = 'N/A';
          if (matchUpdate) {
            if (matchUpdate.failedCount > 0 && matchUpdate.sentCount > 0) {
              deliveryStatus = 'Partially Delivered';
            } else if (matchUpdate.failedCount > 0 && matchUpdate.sentCount === 0) {
              deliveryStatus = 'Failed';
            } else {
              deliveryStatus = 'Delivered';
            }
          }

          const localDateStr = upd.createdAt.toISOString().slice(0, 10);

          rows.push([
            localDateStr,
            `${upd.progressPercentage || upd.progress || 0}%`,
            upd.currentStage || upd.stage || 'N/A',
            upd.reportText || upd.report || '',
            clientsNotified,
            deliveryStatus
          ]);
        }
      } else {
        rows.push(["No updates were uploaded during this week.", "", "", "", "", ""]);
      }
      rows.push([]); // Empty row separator

      // AI WEEKLY INSIGHT
      rows.push(["AI WEEKLY INSIGHT"]);
      rows.push([insight.progress_change]);
      rows.push([]);
      rows.push(["Major milestone achieved:"]);
      rows.push([insight.milestone]);
      rows.push([]);
      rows.push(["Recommended next activity:"]);
      rows.push([insight.next_activity]);

      // Write excel file using xlsx
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(rows);

      // Style column widths for readability
      ws['!cols'] = [
        { wch: 15 }, // Date / Summary Header
        { wch: 15 }, // Progress / Project Name Value
        { wch: 25 }, // Stage / Value
        { wch: 60 }, // AI Summary / Value
        { wch: 15 }, // Clients Notified
        { wch: 20 }  // Delivery Status
      ];

      XLSX.utils.book_append_sheet(wb, ws, "Weekly Report");
      XLSX.writeFile(wb, absoluteReportPath);
      logger.info('[WeeklyReport] Excel created');

      // Save weekly report metadata to MongoDB
      await WeeklyReport.create({
        projectId: project._id,
        builderId: builder._id,
        projectName: project.projectName,
        weekStart,
        weekEnd,
        excelPath: relativeReportPath,
        totalUpdates: updates.length,
        progressStart,
        progressEnd,
        netProgress,
        generatedAt: new Date(),
        createdBy: 'System'
      });

      // Send WhatsApp Notification to all active builders assigned to the project
      const startStr = weekStart.toISOString().slice(0, 10);
      const endStr = weekEnd.toISOString().slice(0, 10);

      const messageText = `📊 Weekly Progress Report Available\n\n` +
                          `Project: ${project.projectName}\n\n` +
                          `Week: ${startStr} - ${endStr}\n\n` +
                          `Your weekly construction report has been generated and is now available in the dashboard.\n\n` +
                          `Login to download the report.\n\n` +
                          `Construction Bot`;

      const activeBuilders = await User.find({
        projectId: project.projectId,
        role: { $in: ['BUILDER', 'builder'] },
        status: 'active',
        isDeleted: { $ne: true }
      }).lean();

      const notificationPhones = new Set();
      for (const b of activeBuilders) {
        notificationPhones.add(b.phone);
      }
      if (project.ownerPhone) notificationPhones.add(project.ownerPhone);
      if (project.builderPhone) notificationPhones.add(project.builderPhone);

      for (const phone of notificationPhones) {
        try {
          await sendMessage(phone, messageText);
          logger.info(`[WeeklyReport] WhatsApp notification sent to ${phone}`);
        } catch (sendErr) {
          logger.error(`[WeeklyReport] Failed to send WhatsApp notification to ${phone}: ${sendErr.message}`);
        }
      }

    } catch (err) {
      logger.error(`[WeeklyReport] Project ${project.projectId} generation failed: ${err.message}`);
    }
  }

  logger.info('[WeeklyReport] Completed');
}

module.exports = {
  generateWeeklyReports,
  getWeekNumber
};
