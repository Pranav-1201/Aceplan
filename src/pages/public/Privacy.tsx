import { Link } from "react-router-dom";
import { TextPage } from "@/components/PublicFrame";
import { LEGAL_DATE } from "@/lib/site";
import { storedDataList } from "@/lib/storedData";

const Privacy = () => (
  <TextPage path="/privacy" title="Privacy" intro={`What AcePlan stores about you, why, and how to get rid of it. Last changed on ${LEGAL_DATE}.`}>
    <section>
      <h2>In short</h2>
      <ul>
        <li>AcePlan stores what you type in and upload, to show it to you and to make your study plan.</li>
        <li>Only you can see it in the app, except your profile picture: anyone who has its address can open it.</li>
        <li>There are no advertisements and no tracking, and nothing is sold.</li>
        <li>You can download or delete everything yourself.</li>
      </ul>
    </section>

    <section>
      <h2>What is stored</h2>
      <p>This is about accounts. Only your email address is required. Everything else is there because you entered it or used that part of the app.</p>
      <dl className="divide-y divide-border">
        {storedDataList().map(({ title, holds }) => (
          <div key={title} className="grid gap-x-6 py-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
            <dt className="font-semibold">{title}</dt>
            <dd className="text-muted-foreground">{holds.join(", ")}</dd>
          </div>
        ))}
      </dl>
      <p>
        When a page crashes, AcePlan stores the error message and the page it happened on for 30 days, without your
        name, email address or account.
      </p>
      <p>
        To keep you signed in, the sign-in service stores when you signed in, your IP address and the kind of browser. It
        and the web host also keep technical logs for a limited time.
      </p>
      <p>
        AcePlan also keeps when each entry was made or changed. If you sign in with Google, GitHub, Discord or Facebook, that
        service passes on your name, your email address and the address of your picture there. If you sign in with a password, only a scrambled form
        of it is stored, from which it cannot be read.
      </p>
    </section>

    <section>
      <h2>In your browser</h2>
      <p>
        AcePlan keeps you signed in and remembers the light or dark theme and your focus mode settings in your browser's
        storage. Without an account,
        everything you enter is kept there too and is not sent to us. It moves to our database only if you sign in and
        choose to move it. With an account, the app keeps a copy of your lists there, so that it opens without a connection.
        Signing out deletes the copy; study time that could not be sent yet stays until you sign in again. Clearing the
        browser's data deletes all of it. AcePlan sets no cookies for advertising or for measuring visits.
      </p>
    </section>

    <section>
      <h2>Who else handles it</h2>
      <ul>
        <li><strong>Supabase</strong> runs the database, the sign-in and the file storage.</li>
        <li><strong>Cloudflare</strong> delivers this website. Like every web host, it sees your IP address when you visit.</li>
        <li><strong>Google, GitHub, Discord or Facebook</strong>, only the one you choose to sign in with.</li>
        <li>
          <strong>Groq</strong>, only when you use an AI tool. It then receives the text or the timetable photo you chose for
          it, but not your name or email address. Leave personal details out of what you send.
        </li>
      </ul>
      <p>These companies may handle data in countries other than yours.</p>
    </section>

    <section>
      <h2>How long, and your choices</h2>
      <p>
        Your data stays until you delete it. On your profile page you can download everything as one file, and delete your
        account with all entries and files. That happens at once and cannot be undone. A backup copy made earlier can hold
        your data until that backup is replaced.
      </p>
      <p>
        You can also ask for a copy, a correction or the deletion through the <Link to="/contact">contact page</Link>, and
        complain to the data protection authority of your country.
      </p>
    </section>

    <section>
      <h2>Young students</h2>
      <p>If the law where you live says you are too young to agree to this yourself, ask a parent or guardian before you sign up.</p>
    </section>

    <section>
      <h2>Changes</h2>
      <p>When this page changes, the date at the top changes with it.</p>
    </section>
  </TextPage>
);

export default Privacy;
