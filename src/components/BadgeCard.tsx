import { format } from "date-fns";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BADGE_INFO, type BadgeType } from "@/lib/badgeUtils";
import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";

interface BadgeCardProps {
  badgeType: BadgeType;
  earned?: boolean;
  earnedAt?: string;
}

const BadgeCard = ({ badgeType, earned = false, earnedAt }: BadgeCardProps) => {
  const info = BADGE_INFO[badgeType];
  const Icon = earned ? info.icon : Lock;

  return (
    <Card className={cn(!earned && "bg-muted")}>
      <CardContent className="p-4">
        <div className="flex flex-col items-center text-center space-y-2">
          <Icon aria-hidden="true" className={cn("mb-2 h-9 w-9", earned ? "text-primary" : "text-muted-foreground")} />
          <h3 className="font-semibold text-sm">{info.name}</h3>
          <p className="text-xs text-muted-foreground">{info.description}</p>
          {earned && earnedAt && (
            <Badge variant="secondary" className="text-xs">
              {format(new Date(earnedAt), "d MMM yyyy")}
            </Badge>
          )}
          {!earned && (
            <Badge variant="outline" className="text-xs">
              Locked
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default BadgeCard;