import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Printer } from "lucide-react";
import { PageSkeleton } from "@/components/PageSkeleton";
import { Button } from "@/components/ui/button";
import { useRows } from "@/data/hooks";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useSettings } from "@/hooks/useSettings";
import { fullDate } from "@/lib/format";
import { overall, SCALES, showGrade } from "@/lib/grades";
import { sortTerms } from "@/lib/terms";

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mt-6 break-inside-avoid first:mt-0">
    <h3 className="mb-2 border-b border-neutral-400 pb-1 text-lg font-bold">{title}</h3>
    <ul className="space-y-2">{children}</ul>
  </section>
);

const Entry = ({ title, detail, result }: { title: string; detail?: string; result?: string | null }) => (
  <li className="flex break-inside-avoid items-baseline justify-between gap-4">
    <div className="min-w-0">
      <p className="break-words font-semibold">{title}</p>
      {detail && <p className="break-words text-sm">{detail}</p>}
    </div>
    {result && <p className="shrink-0">{result}</p>}
  </li>
);

// Education, grades and certificates on a sheet to hand out (roadmap ST19). The browser makes the PDF. Only what
// the student filled in appears, and never the birthday or the email address. The sheet is paper: white in both themes.
const Portfolio = () => {
  usePageTitle("Portfolio");
  const { rows: [allTerms, allQualifications, allCertificates], loading } = useRows("terms", "qualifications", "certificates");
  const { profile, settings: { scale }, loading: loadingSettings } = useSettings();
  if (loading || loadingSettings) return <PageSkeleton />;

  const terms = sortTerms(allTerms).filter(({ gpa }) => gpa !== null);
  const qualifications = [...allQualifications].sort((a, b) => b.position - a.position);
  const certificates = [...allCertificates].sort((a, b) => b.issue_date.localeCompare(a.issue_date));
  const grade = overall(terms);
  const name = profile?.full_name?.trim();
  const about = [profile?.profession, profile?.school_name].map((text) => text?.trim()).filter(Boolean).join(", ");
  const empty = !name && !about && terms.length + qualifications.length + certificates.length === 0;

  return (
    <div className="page">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end print:hidden">
        <div>
          <h1 className="text-3xl font-bold">Portfolio</h1>
          <p className="text-muted-foreground">
            {empty
              ? "It is made from your name, term grades, qualifications and certificates."
              : "Choose \"Save as PDF\" in the print window. To leave something out, change it in your profile."}
          </p>
        </div>
        {empty
          ? <Button asChild><Link to="/profile">Fill in your profile</Link></Button>
          : <Button onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" />Print or save as PDF</Button>}
      </div>
      {!empty && (
        <article aria-label="Your portfolio" className="portrait mx-auto max-w-3xl rounded-md border bg-white p-6 text-black sm:p-10 print:max-w-none print:border-0 print:p-0">
          {(name || about) && <header>
            {name && <h2 className="break-words text-3xl font-bold">{name}</h2>}
            {about && <p className="mt-1 break-words">{about}</p>}
          </header>}
          {terms.length > 0 && (
            <Section title="Grades">
              {terms.map(({ id, name: term, gpa }) => <Entry key={id} title={term} result={showGrade(gpa!, scale)} />)}
              {grade !== null && terms.length > 1 && <Entry title="All terms" detail={SCALES[scale].name} result={showGrade(grade, scale)} />}
            </Section>
          )}
          {qualifications.length > 0 && (
            <Section title="Education">
              {qualifications.map(({ id, title, institution, year, result }) => (
                <Entry key={id} title={title} detail={[institution, year].filter(Boolean).join(", ")} result={result} />
              ))}
            </Section>
          )}
          {certificates.length > 0 && (
            <Section title="Certificates">
              {certificates.map(({ id, title, issuing_organization, issue_date }) => (
                <Entry key={id} title={title} detail={issuing_organization} result={fullDate(issue_date)} />
              ))}
            </Section>
          )}
        </article>
      )}
    </div>
  );
};

export default Portfolio;
