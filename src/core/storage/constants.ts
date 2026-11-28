/** Profile option constants. Zod-free so the webview can import them cheaply. */
export const NEXUS_PERSONALITIES = ['operator', 'mentor', 'companion', 'hacker', 'minimal'] as const;
export type NexusPersonality = (typeof NEXUS_PERSONALITIES)[number];
export const UI_LANGUAGES = ['en', 'de'] as const;
export type UiLanguage = (typeof UI_LANGUAGES)[number];
export const EXPERIENCE_LEVELS = ['none', 'beginner', 'intermediate', 'advanced'] as const;
export const INTENSITIES = ['micro', 'focused', 'deep'] as const;
export const GOALS = ['career', 'school', 'hobby', 'automation', 'games', 'web', 'data', 'ai'] as const;
export const INTERESTS = ['cli', 'games', 'web', 'data', 'automation', 'ai'] as const;
/** Optional replay trials of solved missions (milestone 2.3). */
export const TRIAL_MODES = ['speedrun', 'nightmare'] as const;
export type TrialMode = (typeof TRIAL_MODES)[number];
