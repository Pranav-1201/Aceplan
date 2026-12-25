// Facts about this copy of the site, set where it is built (docs/DEPLOYMENT.md).

/** Where visitors can write. Without an address the pages point to the public list of issues. */
export const CONTACT_EMAIL: string | undefined = import.meta.env.VITE_CONTACT_EMAIL || undefined;
export const ISSUES_URL = "https://github.com/Pranav-1201/Aceplan/issues";

/** The day the privacy policy and the terms last changed. Change it together with their words. */
export const LEGAL_DATE = "24 December 2026";

// Parts of the app that are off unless the build turns them on, so that a forgotten setting never opens
// something that is not ready (decision D33).

/** Accounts with an email address and a password. They need a sender for confirmation emails; without one, Google is the only way in. */
export const EMAIL_SIGN_UP = import.meta.env.VITE_EMAIL_SIGN_UP === "on";
/** Notes, quizzes and reading a timetable from a photo. The functions have a switch of their own, the secret AI_TOOLS. */
export const AI_TOOLS = import.meta.env.VITE_AI_TOOLS === "on";
