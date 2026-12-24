// Injection tokens of the messaging module.

/** WhatsAppConfig from config/whatsapp.ts, or null when no gateway is configured. */
export const WHATSAPP_CONFIG = Symbol('WHATSAPP_CONFIG');

/** The WhatsAppGateway of that configuration, or null without one. */
export const GATEWAY = Symbol('GATEWAY');

/** The process's one PlatformDb (shifa_platform, ADR-0043), closed by the platform module. */
export const MESSAGING_PLATFORM_DB = Symbol('MESSAGING_PLATFORM_DB');
