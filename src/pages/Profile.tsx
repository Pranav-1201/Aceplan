import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { AccountCard } from "@/components/AccountCard";
import BadgeCard from "@/components/BadgeCard";
import { CertificatesCard } from "@/components/CertificatesCard";
import { PageSkeleton } from "@/components/PageSkeleton";
import { PersonalCard } from "@/components/PersonalCard";
import { PlanningCard } from "@/components/PlanningCard";
import { QualificationsCard } from "@/components/QualificationsCard";
import { ResumeCard } from "@/components/ResumeCard";
import { Button } from "@/components/ui/button";
import { GUEST } from "@/data/guest";
import { useRows } from "@/data/hooks";
import { useStore } from "@/data/StoreProvider";
import { usePageTitle } from "@/hooks/usePageTitle";
import { BADGE_INFO, type BadgeType } from "@/lib/badgeUtils";

const Profile = () => {
  usePageTitle("Profile");
  // Files and badges need an account.
  const guest = useStore().account === GUEST;
  const { rows: [profiles, badges], loading } = useRows("profiles", "user_badges");
  const { hash } = useLocation();

  // Links such as /profile#planning arrive before the page has its data, so the browser finds nothing to jump to.
  useEffect(() => {
    if (!loading && hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [loading, hash]);

  if (loading) return <PageSkeleton />;
  const profile = profiles[0];
  // The database creates this row with the account.
  if (!profile) throw new Error("This account has no profile row");

  const earned = new Map(badges.map((badge) => [badge.badge_type, badge.earned_at]));
  return (
    <div className="page">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Profile</h1>
        <Button asChild variant="outline"><Link to="/portfolio">Portfolio as PDF</Link></Button>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <PersonalCard profile={profile} />
          <PlanningCard profile={profile} />
        </div>
        <div className="space-y-4">
          <QualificationsCard />
          <CertificatesCard />
          {!guest && <ResumeCard profile={profile} />}
          <AccountCard />
        </div>
      </div>
      {!guest && <section aria-labelledby="badges" className="mt-8">
        <h2 id="badges" className="mb-3 text-xl font-semibold">Badges, {earned.size} of {Object.keys(BADGE_INFO).length}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {(Object.keys(BADGE_INFO) as BadgeType[]).map((type) => (
            <BadgeCard key={type} badgeType={type} earned={earned.has(type)} earnedAt={earned.get(type)} />
          ))}
        </div>
      </section>}
    </div>
  );
};

export default Profile;
