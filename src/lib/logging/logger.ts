import pino from 'pino';

// Create base logger with structured output
export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  formatters: {
    level: (label) => ({ level: label }),
    bindings: (bindings) => ({
      pid: bindings.pid,
      hostname: bindings.hostname,
      environment: process.env.NODE_ENV || 'development',
      service: 'voila-nextjs',
    }),
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  // Pretty print in development
  ...(process.env.NODE_ENV === 'development' && {
    transport: {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'HH:MM:ss',
        ignore: 'pid,hostname',
      },
    },
  }),
});

/**
 * Create a child logger with module context
 * @param module - Module name (e.g., 'SessionManager', 'Processor')
 * @returns Child logger with module context
 */
export function createModuleLogger(module: string) {
  return logger.child({ module });
}

/**
 * Create a child logger with session context
 * @param sessionId - Session ID for correlation
 * @param module - Optional module name
 * @returns Child logger with session context
 */
export function createSessionLogger(sessionId: string, module?: string) {
  return logger.child({
    sessionId,
    ...(module && { module })
  });
}
