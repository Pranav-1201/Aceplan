import { TextPage } from "@/components/PublicFrame";
import { CONTACT_EMAIL, ISSUES_URL } from "@/lib/site";

const Contact = () => (
  <TextPage path="/contact" title="Contact" intro="Found a mistake, or missing something? Please write.">
    {CONTACT_EMAIL && (
      <section>
        <h2>By email</h2>
        <p><a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. Use this for anything about your account or your data.</p>
      </section>
    )}
    <section>
      <h2>On GitHub</h2>
      <p>
        Problems and ideas can go on the <a href={ISSUES_URL} rel="noreferrer">list of issues</a>. Everyone can read that
        list, so leave out personal details such as grades, files or your email address.
      </p>
    </section>
    <section>
      <h2>What helps</h2>
      <ul>
        <li>What you did, what you expected, and what happened.</li>
        <li>Your browser, and whether it was a phone or a computer.</li>
        <li>The words of any message on the screen.</li>
      </ul>
    </section>
  </TextPage>
);

export default Contact;
