import { Link } from "react-router-dom";
import { TextPage } from "@/components/PublicFrame";

const About = () => (
  <TextPage path="/about" title="About AcePlan" intro="AcePlan answers one question for a student with several exams ahead: what should I study today?">
    <section>
      <h2>How the plan is made</h2>
      <p>
        You enter your subjects, their topics, your exam dates and the hours you have free. AcePlan spreads the work over
        the days before each exam. The nearest exam goes first, and within it the topics you know least.
      </p>
      <p>
        The plan is worked out again each time you open it, from what you really did. After a missed day its work moves to
        the days that are left. It never plans more hours than you gave it. When something does not fit, it says so, and
        by how much.
      </p>
    </section>
    <section>
      <h2>What it cannot know</h2>
      <p>
        The hours a topic needs are your estimate, or a common starting value if you give none. The plan is as good as
        those numbers, so correct them as you go. Grades are worked out with common tables; your school may use another one.
      </p>
    </section>
    <section>
      <h2>Your data</h2>
      <p>
        There are no advertisements, and your data is not sold. You can download everything or delete your account
        yourself, on your profile page. The <Link to="/privacy">privacy page</Link> lists all that is stored.
      </p>
    </section>
  </TextPage>
);

export default About;
