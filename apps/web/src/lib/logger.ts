/**
 * Logger frontend léger
 *
 * Fournit un logging structuré compatible avec les bonnes pratiques.
 * En développement : affiche dans la console avec contexte
 * En production : peut être étendu pour envoyer à Sentry
 */

type LogLevel = "debug" | "info" | "warn" | "error";

interface LogContext {
  [key: string]: unknown;
}

interface Logger {
  debug: (message: string, context?: LogContext) => void;
  info: (message: string, context?: LogContext) => void;
  warn: (message: string, context?: LogContext) => void;
  error: (message: string, context?: LogContext) => void;
}

const isDevelopment = import.meta.env.DEV;

function formatLog(level: LogLevel, message: string, context?: LogContext): string {
  const timestamp = new Date().toISOString();
  const contextStr = context ? ` ${JSON.stringify(context)}` : "";
  return `[${timestamp}] [${level.toUpperCase()}] ${message}${contextStr}`;
}

function log(level: LogLevel, message: string, context?: LogContext): void {
  // En production, on pourrait envoyer à Sentry ici
  // Pour l'instant, on log uniquement en développement
  if (!isDevelopment && level !== "error") {
    return;
  }

  const formattedMessage = formatLog(level, message, context);

  /* eslint-disable no-console */
  switch (level) {
    case "debug":
      console.debug(formattedMessage);
      break;
    case "info":
      console.info(formattedMessage);
      break;
    case "warn":
      console.warn(formattedMessage);
      break;
    case "error":
      console.error(formattedMessage);
      // TODO: En production, envoyer à Sentry
      // Sentry.captureException(new Error(message), { extra: context });
      break;
  }
  /* eslint-enable no-console */
}

/**
 * Logger pour l'application frontend
 *
 * @example
 * ```ts
 * import { logger } from "@/lib/logger";
 *
 * logger.info("User logged in", { userId: "123" });
 * logger.error("Color conversion failed", { hex: "#invalid", error: err.message });
 * ```
 */
export const logger: Logger = {
  debug: (message, context) => log("debug", message, context),
  info: (message, context) => log("info", message, context),
  warn: (message, context) => log("warn", message, context),
  error: (message, context) => log("error", message, context),
};
