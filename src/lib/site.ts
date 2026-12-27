// Facts about this copy of the site, set where it is built (docs/DEPLOYMENT.md).

/** Where visitors can write. Without an address the pages point to the public list of issues. */
export const CONTACT_EMAIL: string | undefined = import.meta.env.VITE_CONTACT_EMAIL || undefined;
export const ISSUES_URL = "https://github.com/Pranav-1201/Aceplan/issues";

/** The day the privacy policy and the terms last changed. Change it together with their words. */
export const LEGAL_DATE = "27 December 2026";

// Parts of the app that are off unless the build turns them on, so that a forgotten setting never opens
// something that is not ready (decision D33).

/** Accounts with an email address and a password. They need a sender for confirmation emails; without one, only the services below are a way in. */
export const EMAIL_SIGN_UP = import.meta.env.VITE_EMAIL_SIGN_UP === "on";
/** Notes, quizzes and reading a timetable from a photo. The functions have a switch of their own, the secret AI_TOOLS. */
export const AI_TOOLS = import.meta.env.VITE_AI_TOOLS === "on";

/** Services a student can sign in with. Google always; the others when VITE_SIGN_IN_WITH names them, such as "github,discord". */
export const SIGN_IN_NAMES = { google: "Google", github: "GitHub", discord: "Discord", facebook: "Facebook" };
export type SignInService = keyof typeof SIGN_IN_NAMES;
const wanted = ["google", ...(import.meta.env.VITE_SIGN_IN_WITH ?? "").toLowerCase().split(/[\s,]+/)];
export const SIGN_IN_SERVICES = (Object.keys(SIGN_IN_NAMES) as SignInService[]).filter((service) => wanted.includes(service));
