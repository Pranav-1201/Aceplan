// The badges as the student sees them. The database awards them (migration 20261224110000), and
// src/components/BadgeAnnouncer.tsx tells the student about a new one.
import { BookOpen, ClipboardCheck, Clock, Crown, Flame, Medal, Star, Target, Timer, Trophy, UserCheck, type LucideIcon } from "lucide-react";

export type BadgeType = 
  | 'first_study_session'
  | 'first_exam'
  | 'first_subject'
  | 'profile_complete'
  | 'study_1_hour'
  | 'study_3_hours'
  | 'study_6_hours'
  | 'study_streak_3'
  | 'study_streak_7'
  | 'study_streak_15'
  | 'study_streak_30';

export const BADGE_INFO: Record<BadgeType, { name: string; description: string; icon: LucideIcon }> = {
  first_study_session: {
    name: "First Steps",
    description: "Complete your first study session",
    icon: Target
  },
  first_exam: {
    name: "Exam Ready",
    description: "Add your first exam",
    icon: ClipboardCheck
  },
  first_subject: {
    name: "Subject Master",
    description: "Add your first subject",
    icon: BookOpen
  },
  profile_complete: {
    name: "Profile Pro",
    description: "Complete all personal information",
    icon: UserCheck
  },
  study_1_hour: {
    name: "Hour Hero",
    description: "Complete a 1-hour study session",
    icon: Clock
  },
  study_3_hours: {
    name: "Marathon Mind",
    description: "Complete a 3-hour study session",
    icon: Timer
  },
  study_6_hours: {
    name: "Study Champion",
    description: "Complete a 6-hour study session",
    icon: Trophy
  },
  study_streak_3: {
    name: "3-Day Streak",
    description: "Study for 3 consecutive days",
    icon: Flame
  },
  study_streak_7: {
    name: "Week Warrior",
    description: "Study for 7 consecutive days",
    icon: Star
  },
  study_streak_15: {
    name: "Fortnight Fighter",
    description: "Study for 15 consecutive days",
    icon: Medal
  },
  study_streak_30: {
    name: "Month Master",
    description: "Study for 30 consecutive days",
    icon: Crown
  }
};
