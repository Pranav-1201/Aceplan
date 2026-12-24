// Facts about this copy of the site, set where it is built (docs/DEPLOYMENT.md).

/** Where visitors can write. Without an address the pages point to the public list of issues. */
export const CONTACT_EMAIL: string | undefined = import.meta.env.VITE_CONTACT_EMAIL || undefined;
export const ISSUES_URL = "https://github.com/Pranav-1201/Aceplan/issues";

/** The day the privacy policy and the terms last changed. Change it together with their words. */
export const LEGAL_DATE = "24 December 2026";
