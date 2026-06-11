const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const User = require('../models/User');
const Project = require('../models/Project');
const config = require('../../config/env');
const { DEFAULT_PROJECT_ID } = require('../../config/constants');
const Update = require('../models/Update');
const Analysis = require('../models/Analysis');
const { sendMessage: sendReply } = require('./whatsappService');
const { analyzeImageBuffer } = require('../services/geminiService');
const { computeProgress } = require('../services/progressService');
const { formatMessage } = require('../services/groqService');
const { sendToProject } = require('../services/broadcastService');
const { updateHistory } = require('../services/historyService');
const { downloadImage } = require('../utils/imageDownloader');
const logger = require('../utils/logger');


async function handleAdminCommand(from, text) {
  const textUpper = text.toUpperCase();
  try {
    if (textUpper.startsWith('ACTIVATE ')) {
      const targetPhone = `whatsapp:${text.split(' ')[1]}`;
      const target = await User.findOne({ phone: targetPhone });
      if (!target) return await sendReply(from, `❌ User ${targetPhone} not found.`);
      
      target.status = 'active';
      await target.save();
      logger.info(`🟢 ADMIN: ${from} activated user ${targetPhone}`);
      await sendReply(from, `✅ *${targetPhone}* has been activated.\nExpiry: ${target.expiryDate ? target.expiryDate.toDateString() : 'N/A'}`);

    } else if (textUpper.startsWith('DEACTIVATE ')) {
      const targetPhone = `whatsapp:${text.split(' ')[1]}`;
      const target = await User.findOne({ phone: targetPhone });
      if (!target) return await sendReply(from, `❌ User ${targetPhone} not found.`);
      
      target.status = 'inactive';
      await target.save();
      logger.info(`🔴 ADMIN: ${from} deactivated user ${targetPhone}`);
      await sendReply(from, `⛔ *${targetPhone}* has been deactivated.`);

    } else if (textUpper.startsWith('EXTEND ')) {
      const parts = text.split(' ');
      const targetPhone = `whatsapp:${parts[1]}`;
      const days = parseInt(parts[2], 10) || 30;

      if (days <= 0) return await sendReply(from, '❌ Usage: EXTEND +91XXXXXXXXXX 30');

      const target = await User.findOne({ phone: targetPhone });
      if (!target) return await sendReply(from, `❌ User ${targetPhone} not found.`);

      const baseDate = (target.status === 'inactive' || target.expiryDate < new Date()) ? new Date() : target.expiryDate;
      target.expiryDate = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
      target.status = 'active';
      await target.save();

      logger.info(`📅 ADMIN: ${from} extended ${targetPhone} by ${days} days.`);
      await sendReply(from, `✅ *${targetPhone}* extended by *${days} days*.\nNew expiry: ${target.expiryDate.toDateString()}\nStatus: Active`);
    }
  } catch (err) {
    logger.error('Admin command failed:', err.message);
    await sendReply(from, 'An error occurred while processing your command.');
  }
}

async function handleClientCommand(from, text, user, project) {
  const textUpper = text.toUpperCase();

  if (textUpper === 'STATUS') {
    const statusEmoji = user.status === 'active' ? '🟢' : '🔴';
    const expiryStr = user.expiryDate ? user.expiryDate.toDateString() : 'N/A';
    const projectName = project ? project.projectName : user.projectId;

    await sendReply(from,
      `📊 *Your Status*\n\n${statusEmoji} Status: *${user.status}*\n🏗️ Project: *${projectName}*\n📅 Expiry: ${expiryStr}\n📱 Joined: ${user.joinedAt ? user.joinedAt.toDateString() : 'N/A'}`
    );
    return true;
  }

  if (textUpper === 'LATEST') {
    const latestUpdate = await Update.findOne({ projectId: user.projectId }).sort({ createdAt: -1 });
    if (!latestUpdate) {
      await sendReply(from, `No updates have been posted for project *${project ? project.projectName : user.projectId}* yet.`);
    } else {
      if (latestUpdate.imageUrl) await sendReply(from, '📸 *Latest Site Photo*', latestUpdate.imageUrl);
      await sendReply(from, `🕒 *Posted: ${latestUpdate.createdAt.toLocaleString()}*\n\n${latestUpdate.message}`);
    }
    return true;
  }

  if (textUpper === 'STOP') {
    user.status = 'inactive';
    await user.save();
    await sendReply(from, '⛔ Notifications stopped. You will no longer receive project updates. Send *START* to resume.');
    return true;
  }

  if (textUpper === 'START') {
    if (user.expiryDate && user.expiryDate < new Date()) {
      await sendReply(from, `❌ Cannot resume notifications. Your subscription expired on ${user.expiryDate.toDateString()}.\n\nPlease contact your builder to extend your access.`);
      return true;
    }
    user.status = 'active';
    await user.save();
    await sendReply(from, '✅ Notifications resumed. You will now receive project updates.');
    return true;
  }

  if (textUpper === 'HELP') {
    await sendReply(from, `📋 *Available Commands*\n\n*STATUS* — Check your subscription status\n*LATEST* — Get the latest project update\n*STOP* — Pause notifications\n*START* — Resume notifications\n*HELP* — Show this menu`);
    return true;
  }

  return false;
}

async function handleJoinRequest(from, targetProjectId, existingUser, profileName) {
  const project = await Project.findOne({ projectId: targetProjectId });
  if (!project) {
    await sendReply(from, `❌ Invalid code. We couldn't find a project with ID: ${targetProjectId}. Please check with your builder.`);
    return;
  }

  if (existingUser && existingUser.role === 'builder') {
    await sendReply(from, `⚠️ You are already registered as a builder for project ${existingUser.projectId}. You cannot join as a client.`);
    return;
  }

  const now = new Date();
  const expiryDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  await User.findOneAndUpdate(
    { phone: from },
    { role: 'client', name: profileName || 'Client', projectId: targetProjectId, status: 'active', joinedAt: now, expiryDate: expiryDate },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );

  // Add to project's clients array atomically using $addToSet
  await Project.updateOne(
    { projectId: targetProjectId },
    { $addToSet: { clients: from } }
  );

  logger.info(`✅ User ${from} joined project ${targetProjectId}. Expiry: ${expiryDate.toDateString()}`);
  await sendReply(from, `✅ Welcome to *${project.projectName}*!\n\nYou will receive automated site updates for *30 days* (until ${expiryDate.toDateString()}).`);
}

module.exports = {
  handleAdminCommand,
  handleClientCommand,
  handleJoinRequest
};
