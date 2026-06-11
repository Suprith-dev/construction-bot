const winston = require('winston');
require('winston-daily-rotate-file');
const path = require('path');

const logDir = path.join(process.cwd(), 'logs');

// Define log format
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

// Define console format for development
const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.printf(
    ({ timestamp, level, message, stack, ...meta }) => {
      let output = `[${timestamp}] [${level}]: ${message}`;
      if (stack) output += `\n${stack}`;
      if (Object.keys(meta).length > 0) output += `\n${JSON.stringify(meta)}`;
      return output;
    }
  )
);

// Create transports with daily rotation, capped at 50MB per file and 30 days retention
const combinedTransport = new winston.transports.DailyRotateFile({
  filename: path.join(logDir, 'combined-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  zippedArchive: true, // Compress old logs to save space
  maxSize: '50m',
  maxFiles: '30d',
  level: 'info',
});

const errorTransport = new winston.transports.DailyRotateFile({
  filename: path.join(logDir, 'error-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  zippedArchive: true,
  maxSize: '50m',
  maxFiles: '30d',
  level: 'error',
});

const requestTransport = new winston.transports.DailyRotateFile({
  filename: path.join(logDir, 'requests-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  zippedArchive: true,
  maxSize: '50m',
  maxFiles: '30d',
});

const uploadTransport = new winston.transports.DailyRotateFile({
  filename: path.join(logDir, 'uploads-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  zippedArchive: true,
  maxSize: '50m',
  maxFiles: '30d',
});

const subscriptionTransport = new winston.transports.DailyRotateFile({
  filename: path.join(logDir, 'subscriptions-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  zippedArchive: true,
  maxSize: '50m',
  maxFiles: '30d',
});

const exceptionTransport = new winston.transports.DailyRotateFile({
  filename: path.join(logDir, 'exceptions-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  zippedArchive: true,
  maxSize: '50m',
  maxFiles: '30d',
});

// Master Logger
const logger = winston.createLogger({
  level: 'info',
  format: logFormat,
  transports: [
    combinedTransport,
    errorTransport,
    new winston.transports.Console({
      format: consoleFormat,
      level: 'debug'
    })
  ],
  exceptionHandlers: [
    exceptionTransport,
    new winston.transports.Console({ format: consoleFormat })
  ],
  rejectionHandlers: [
    exceptionTransport,
    new winston.transports.Console({ format: consoleFormat })
  ]
});

// Dedicated category loggers
logger.requests = winston.createLogger({
  level: 'info',
  format: logFormat,
  transports: [requestTransport]
});

logger.uploads = winston.createLogger({
  level: 'info',
  format: logFormat,
  transports: [uploadTransport]
});

logger.subscriptions = winston.createLogger({
  level: 'info',
  format: logFormat,
  transports: [subscriptionTransport]
});

// Provide backward compatibility for existing code using logger.info/warn/error
module.exports = logger;
