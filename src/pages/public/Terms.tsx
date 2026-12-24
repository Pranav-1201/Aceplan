import { Link } from "react-router-dom";
import { TextPage } from "@/components/PublicFrame";
import { LEGAL_DATE } from "@/lib/site";

const Terms = () => (
  <TextPage path="/terms" title="Terms" intro={`The rules for using AcePlan. By making an account you agree to them. Last changed on ${LEGAL_DATE}.`}>
    <section>
      <h2>What you get</h2>
      <p>
        AcePlan is free. It is offered as it is: it may change, have faults, or stop. Keep your own copy of anything
        important; you can download your data on your profile page at any time.
      </p>
    </section>
    <section>
      <h2>Check what matters</h2>
      <p>
        Study plans, grades and AI answers can be wrong. Check exam dates and grades with your school, and AI answers with
        your own material. Decisions about your studies stay yours.
      </p>
    </section>
    <section>
      <h2>What you put in</h2>
      <ul>
        <li>It stays yours. AcePlan uses it only to run the app for you.</li>
        <li>Upload only what you are allowed to store.</li>
        <li>Do not use AcePlan for anything illegal, and do not try to reach other people's data or to overload the service.</li>
      </ul>
      <p>An account that breaks these rules can be closed.</p>
    </section>
    <section>
      <h2>Responsibility</h2>
      <p>
        As far as the law allows, the people who run AcePlan are not liable for losses that come from using it or from it not
        being available. Rights that the law gives you and that cannot be given up are not affected.
      </p>
    </section>
    <section>
      <h2>Leaving</h2>
      <p>You can delete your account at any time. How your data is handled is on the <Link to="/privacy">privacy page</Link>.</p>
    </section>
  </TextPage>
);

export default Terms;
