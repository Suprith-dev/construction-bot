const nodemailer = require('nodemailer');
const logger = require('../utils/logger');

// Configure transporter
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT || '587', 10),
  secure: false, // true for port 465, false for other ports (like 587)
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

/**
 * Send an email invitation to a Builder.
 * @param {object} builderData
 * @param {string} builderData.builderName
 * @param {string} builderData.email
 * @param {string} builderData.projectName
 * @param {string} builderData.temporaryPassword
 * @param {string} builderData.loginUrl
 */
const sendBuilderInvitationEmail = async ({ builderName, email, projectName, temporaryPassword, loginUrl }) => {
  logger.info('Sending Builder Email...');
  const mailOptions = {
    from: process.env.EMAIL_FROM || '"Construction Bot" <suprithdevasani16@gmail.com>',
    to: email,
    subject: 'Welcome to Construction Bot - Builder Account Created',
    text: `Hello ${builderName},

Your Construction Bot Builder account has been created successfully.

Project:
${projectName}

Login Credentials:

Email:
${email}

Temporary Password:
${temporaryPassword}

Login URL:
${loginUrl}

For security reasons, please change your password after your first login.

Regards,
Construction Bot Team`
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    logger.info('Builder Email Sent Successfully');
    return { success: true, messageId: info.messageId };
  } catch (error) {
    logger.error('Email Send Failed', error);
    throw error;
  }
};

/**
 * Send an email invitation to a Client.
 * @param {object} clientData
 * @param {string} clientData.clientName
 * @param {string} clientData.email
 * @param {string} clientData.projectName
 * @param {string} clientData.temporaryPassword
 * @param {string} clientData.loginUrl
 */
const sendClientInvitationEmail = async ({ clientName, email, projectName, temporaryPassword, loginUrl }) => {
  logger.info('Sending Client Email...');
  const mailOptions = {
    from: process.env.EMAIL_FROM || '"Construction Bot" <suprithdevasani16@gmail.com>',
    to: email,
    subject: 'Welcome to Construction Bot - Client Access',
    text: `Hello ${clientName},

You have been granted access to view construction progress updates for:

${projectName}

Login Credentials:

Email:
${email}

Temporary Password:
${temporaryPassword}

Login URL:
${loginUrl}

Please change your password after your first login.

Regards,
Construction Bot Team`
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    logger.info('Client Email Sent Successfully');
    return { success: true, messageId: info.messageId };
  } catch (error) {
    logger.error('Email Send Failed', error);
    throw error;
  }
};

module.exports = {
  sendBuilderInvitationEmail,
  sendClientInvitationEmail
};
