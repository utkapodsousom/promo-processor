const { createLogger, format, transports } = require('winston');

let broadcastLogFn = null; // Placeholder

const logger = createLogger({
    level: 'info',
    format: format.combine(
        format.timestamp({ format: 'HH:mm:ss' }),
        format.printf(
            (info) =>
                `${info.timestamp} [${info.level.toUpperCase()}] ${info.message}`,
        ),
    ),
    transports: [
        new transports.File({ filename: 'logs/app.log' }),
        new transports.Console(),
    ],
});

// 👇 Inject external listener (used by SSE route)
logger.setBroadcastFunction = (fn) => {
    broadcastLogFn = fn;
};

// 👇 Call external function if defined
logger.on('data', (log) => {
    if (broadcastLogFn) broadcastLogFn(log);
});

const originalLog = logger.log.bind(logger);
logger.log = (...args) => {
    const info = args[1] || args[0]; // level + message or just message
    if (broadcastLogFn && typeof info === 'string') {
        broadcastLogFn(`[LOG] ${info}`);
    }
    return originalLog(...args);
};

module.exports = logger;
