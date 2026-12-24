
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "ai_notes": {
                  Row: {
                    "content": string | null,"created_at": string,"id": string,"refinement_history": Json | null,"source_material_ids": Json | null,"title": string,"topic_id": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content"?: string | null,"created_at"?: string,"id"?: string,"refinement_history"?: Json | null,"source_material_ids"?: Json | null,"title": string,"topic_id"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "content"?: string | null,"created_at"?: string,"id"?: string,"refinement_history"?: Json | null,"source_material_ids"?: Json | null,"title"?: string,"topic_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_notes_topic_id_fkey"
      columns: ["topic_id"]
isOneToOne: false
      referencedRelation: "topics"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_usage": {
                  Row: {
                    "day": string,"used": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "day"?: string,"used"?: number,"user_id": string
                  }
                  Update: {
                    "day"?: string,"used"?: number,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"assignments": {
                  Row: {
                    "created_at": string,"done_at": string | null,"due_date": string,"estimated_minutes": number,"id": string,"max_score": number,"score": number | null,"subject_id": string | null,"title": string,"user_id": string,"weight": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"done_at"?: string | null,"due_date": string,"estimated_minutes"?: number,"id"?: string,"max_score"?: number,"score"?: number | null,"subject_id"?: string | null,"title": string,"user_id": string,"weight"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"done_at"?: string | null,"due_date"?: string,"estimated_minutes"?: number,"id"?: string,"max_score"?: number,"score"?: number | null,"subject_id"?: string | null,"title"?: string,"user_id"?: string,"weight"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "assignments_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    }
                  ]
                },"attendance": {
                  Row: {
                    "created_at": string,"date": string,"id": string,"period_id": string | null,"status": string,"subject_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date": string,"id"?: string,"period_id"?: string | null,"status": string,"subject_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"date"?: string,"id"?: string,"period_id"?: string | null,"status"?: string,"subject_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_period_id_fkey"
      columns: ["period_id"]
isOneToOne: false
      referencedRelation: "timetable_periods"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    }
                  ]
                },"certificates": {
                  Row: {
                    "created_at": string,"expires_on": string | null,"file_url": string | null,"id": string,"issue_date": string,"issuing_organization": string,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"expires_on"?: string | null,"file_url"?: string | null,"id"?: string,"issue_date": string,"issuing_organization": string,"title": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"expires_on"?: string | null,"file_url"?: string | null,"id"?: string,"issue_date"?: string,"issuing_organization"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"exam_subjects": {
                  Row: {
                    "created_at": string,"exam_id": string,"id": string,"subject_id": string,"topics": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"exam_id": string,"id"?: string,"subject_id": string,"topics"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"exam_id"?: string,"id"?: string,"subject_id"?: string,"topics"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "exam_subjects_exam_id_fkey"
      columns: ["exam_id"]
isOneToOne: false
      referencedRelation: "exams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exam_subjects_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    }
                  ]
                },"exam_topics": {
                  Row: {
                    "created_at": string,"exam_id": string,"id": string,"topic_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"exam_id": string,"id"?: string,"topic_id": string
                  }
                  Update: {
                    "created_at"?: string,"exam_id"?: string,"id"?: string,"topic_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "exam_topics_exam_id_fkey"
      columns: ["exam_id"]
isOneToOne: false
      referencedRelation: "exams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exam_topics_topic_id_fkey"
      columns: ["topic_id"]
isOneToOne: false
      referencedRelation: "topics"
      referencedColumns: ["id"]
    }
                  ]
                },"exams": {
                  Row: {
                    "created_at": string,"exam_date": string,"id": string,"max_score": number,"score": number | null,"title": string,"updated_at": string,"user_id": string,"weight": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"exam_date": string,"id"?: string,"max_score"?: number,"score"?: number | null,"title": string,"updated_at"?: string,"user_id": string,"weight"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"exam_date"?: string,"id"?: string,"max_score"?: number,"score"?: number | null,"title"?: string,"updated_at"?: string,"user_id"?: string,"weight"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"flashcards": {
                  Row: {
                    "back": string,"created_at": string,"due": string,"ease": number,"front": string,"id": string,"interval_days": number,"repetitions": number,"subject_id": string,"topic_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "back": string,"created_at"?: string,"due": string,"ease"?: number,"front": string,"id"?: string,"interval_days"?: number,"repetitions"?: number,"subject_id": string,"topic_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "back"?: string,"created_at"?: string,"due"?: string,"ease"?: number,"front"?: string,"id"?: string,"interval_days"?: number,"repetitions"?: number,"subject_id"?: string,"topic_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "flashcards_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "flashcards_topic_id_fkey"
      columns: ["topic_id"]
isOneToOne: false
      referencedRelation: "topics"
      referencedColumns: ["id"]
    }
                  ]
                },"folders": {
                  Row: {
                    "color": string,"created_at": string,"id": string,"name": string,"subject_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "color"?: string,"created_at"?: string,"id"?: string,"name": string,"subject_id": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "color"?: string,"created_at"?: string,"id"?: string,"name"?: string,"subject_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"past_paper_topics": {
                  Row: {
                    "created_at": string,"id": string,"paper_id": string,"topic_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"paper_id": string,"topic_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"paper_id"?: string,"topic_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "past_paper_topics_paper_id_fkey"
      columns: ["paper_id"]
isOneToOne: false
      referencedRelation: "past_papers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "past_paper_topics_topic_id_fkey"
      columns: ["topic_id"]
isOneToOne: false
      referencedRelation: "topics"
      referencedColumns: ["id"]
    }
                  ]
                },"past_papers": {
                  Row: {
                    "created_at": string,"id": string,"max_score": number,"minutes": number | null,"score": number | null,"subject_id": string,"taken_on": string,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"max_score"?: number,"minutes"?: number | null,"score"?: number | null,"subject_id": string,"taken_on": string,"title": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"max_score"?: number,"minutes"?: number | null,"score"?: number | null,"subject_id"?: string,"taken_on"?: string,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "past_papers_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "age": number | null,"attendance_minimum": number | null,"avatar_url": string | null,"birthday": string | null,"created_at": string,"current_cgpa": number | null,"email": string,"full_name": string | null,"grading_scale": string,"id": string,"pg_college": string | null,"pg_course": string | null,"profession": string | null,"resume_url": string | null,"school_name": string | null,"setup_done_at": string | null,"study_minutes": (number)[],"tenth_percentage": number | null,"time_format": string,"twelfth_percentage": number | null,"ug_college": string | null,"ug_course": string | null,"updated_at": string,"username": string | null,"week_start": number,"weekly_goal_minutes": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "age"?: number | null,"attendance_minimum"?: number | null,"avatar_url"?: string | null,"birthday"?: string | null,"created_at"?: string,"current_cgpa"?: number | null,"email": string,"full_name"?: string | null,"grading_scale"?: string,"id": string,"pg_college"?: string | null,"pg_course"?: string | null,"profession"?: string | null,"resume_url"?: string | null,"school_name"?: string | null,"setup_done_at"?: string | null,"study_minutes"?: (number)[],"tenth_percentage"?: number | null,"time_format"?: string,"twelfth_percentage"?: number | null,"ug_college"?: string | null,"ug_course"?: string | null,"updated_at"?: string,"username"?: string | null,"week_start"?: number,"weekly_goal_minutes"?: number | null
                  }
                  Update: {
                    "age"?: number | null,"attendance_minimum"?: number | null,"avatar_url"?: string | null,"birthday"?: string | null,"created_at"?: string,"current_cgpa"?: number | null,"email"?: string,"full_name"?: string | null,"grading_scale"?: string,"id"?: string,"pg_college"?: string | null,"pg_course"?: string | null,"profession"?: string | null,"resume_url"?: string | null,"school_name"?: string | null,"setup_done_at"?: string | null,"study_minutes"?: (number)[],"tenth_percentage"?: number | null,"time_format"?: string,"twelfth_percentage"?: number | null,"ug_college"?: string | null,"ug_course"?: string | null,"updated_at"?: string,"username"?: string | null,"week_start"?: number,"weekly_goal_minutes"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"qualifications": {
                  Row: {
                    "created_at": string,"id": string,"institution": string | null,"position": number,"result": string | null,"title": string,"user_id": string,"year": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"institution"?: string | null,"position"?: number,"result"?: string | null,"title": string,"user_id": string,"year"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"institution"?: string | null,"position"?: number,"result"?: string | null,"title"?: string,"user_id"?: string,"year"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"quiz_attempts": {
                  Row: {
                    "created_at": string,"grading_result_json": NonNullable<Json>,"id": string,"obtained_marks": number,"questions_json": NonNullable<Json>,"quiz_level": Database["public"]['Enums']["quiz_level"],"source_material_reference": string | null,"total_marks": number,"user_answers_json": NonNullable<Json>,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"grading_result_json"?: NonNullable<Json>,"id"?: string,"obtained_marks"?: number,"questions_json"?: NonNullable<Json>,"quiz_level": Database["public"]['Enums']["quiz_level"],"source_material_reference"?: string | null,"total_marks"?: number,"user_answers_json"?: NonNullable<Json>,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"grading_result_json"?: NonNullable<Json>,"id"?: string,"obtained_marks"?: number,"questions_json"?: NonNullable<Json>,"quiz_level"?: Database["public"]['Enums']["quiz_level"],"source_material_reference"?: string | null,"total_marks"?: number,"user_answers_json"?: NonNullable<Json>,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"semester_gpas": {
                  Row: {
                    "created_at": string,"credits": number | null,"gpa": number,"id": string,"semester": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"credits"?: number | null,"gpa": number,"id"?: string,"semester": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"credits"?: number | null,"gpa"?: number,"id"?: string,"semester"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"study_materials": {
                  Row: {
                    "content": string | null,"created_at": string,"exam_id": string | null,"folder": string | null,"id": string,"subject_id": string,"tags": (string)[],"title": string,"topic_id": string | null,"type": string,"updated_at": string,"url": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content"?: string | null,"created_at"?: string,"exam_id"?: string | null,"folder"?: string | null,"id"?: string,"subject_id": string,"tags"?: (string)[],"title": string,"topic_id"?: string | null,"type": string,"updated_at"?: string,"url"?: string | null,"user_id": string
                  }
                  Update: {
                    "content"?: string | null,"created_at"?: string,"exam_id"?: string | null,"folder"?: string | null,"id"?: string,"subject_id"?: string,"tags"?: (string)[],"title"?: string,"topic_id"?: string | null,"type"?: string,"updated_at"?: string,"url"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "study_materials_exam_fkey"
      columns: ["exam_id","user_id"]
isOneToOne: false
      referencedRelation: "exams"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "study_materials_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "study_materials_topic_id_fkey"
      columns: ["topic_id"]
isOneToOne: false
      referencedRelation: "topics"
      referencedColumns: ["id"]
    }
                  ]
                },"study_sessions": {
                  Row: {
                    "assignment_id": string | null,"created_at": string,"date": string,"duration": number,"id": string,"notes": string | null,"resumed_at": string | null,"status": string,"subject_id": string | null,"topic_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignment_id"?: string | null,"created_at"?: string,"date"?: string,"duration"?: number,"id"?: string,"notes"?: string | null,"resumed_at"?: string | null,"status"?: string,"subject_id"?: string | null,"topic_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "assignment_id"?: string | null,"created_at"?: string,"date"?: string,"duration"?: number,"id"?: string,"notes"?: string | null,"resumed_at"?: string | null,"status"?: string,"subject_id"?: string | null,"topic_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "study_sessions_assignment_id_fkey"
      columns: ["assignment_id"]
isOneToOne: false
      referencedRelation: "assignments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "study_sessions_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "study_sessions_topic_id_fkey"
      columns: ["topic_id"]
isOneToOne: false
      referencedRelation: "topics"
      referencedColumns: ["id"]
    }
                  ]
                },"subjects": {
                  Row: {
                    "color": string | null,"created_at": string,"credits": number | null,"estimated_minutes": number | null,"exam_date": string | null,"id": string,"is_active": boolean,"location": string | null,"name": string,"semester": string | null,"teacher": string | null,"term_id": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "color"?: string | null,"created_at"?: string,"credits"?: number | null,"estimated_minutes"?: number | null,"exam_date"?: string | null,"id"?: string,"is_active"?: boolean,"location"?: string | null,"name": string,"semester"?: string | null,"teacher"?: string | null,"term_id"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "color"?: string | null,"created_at"?: string,"credits"?: number | null,"estimated_minutes"?: number | null,"exam_date"?: string | null,"id"?: string,"is_active"?: boolean,"location"?: string | null,"name"?: string,"semester"?: string | null,"teacher"?: string | null,"term_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subjects_term_id_fkey"
      columns: ["term_id"]
isOneToOne: false
      referencedRelation: "terms"
      referencedColumns: ["id"]
    }
                  ]
                },"terms": {
                  Row: {
                    "created_at": string,"credits": number | null,"gpa": number | null,"id": string,"name": string,"position": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"credits"?: number | null,"gpa"?: number | null,"id"?: string,"name": string,"position"?: number,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"credits"?: number | null,"gpa"?: number | null,"id"?: string,"name"?: string,"position"?: number,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"timetable_periods": {
                  Row: {
                    "created_at": string,"day_of_week": number,"end_time": string,"id": string,"location": string | null,"notes": string | null,"start_time": string,"subject_id": string | null,"teacher": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"day_of_week": number,"end_time": string,"id"?: string,"location"?: string | null,"notes"?: string | null,"start_time": string,"subject_id"?: string | null,"teacher"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"day_of_week"?: number,"end_time"?: string,"id"?: string,"location"?: string | null,"notes"?: string | null,"start_time"?: string,"subject_id"?: string | null,"teacher"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "timetable_periods_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    }
                  ]
                },"topics": {
                  Row: {
                    "confidence": string,"created_at": string,"estimated_minutes": number,"id": string,"name": string,"position": number,"subject_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confidence"?: string,"created_at"?: string,"estimated_minutes"?: number,"id"?: string,"name": string,"position"?: number,"subject_id": string,"user_id": string
                  }
                  Update: {
                    "confidence"?: string,"created_at"?: string,"estimated_minutes"?: number,"id"?: string,"name"?: string,"position"?: number,"subject_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "topics_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    }
                  ]
                },"user_badges": {
                  Row: {
                    "badge_type": Database["public"]['Enums']["badge_type"],"created_at": string,"earned_at": string,"id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "badge_type": Database["public"]['Enums']["badge_type"],"created_at"?: string,"earned_at"?: string,"id"?: string,"user_id": string
                  }
                  Update: {
                    "badge_type"?: Database["public"]['Enums']["badge_type"],"created_at"?: string,"earned_at"?: string,"id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"week_plans": {
                  Row: {
                    "created_at": string,"id": string,"minutes": number,"subject_id": string | null,"user_id": string,"week_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"minutes": number,"subject_id"?: string | null,"user_id": string,"week_start": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"minutes"?: number,"subject_id"?: string | null,"user_id"?: string,"week_start"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "week_plans_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "consume_ai_quota":
{ Args: { "p_limit": number }; Returns: boolean
                           },
"give_badges":
{ Args: { "p_badges": (string)[],"p_user": string }; Returns: undefined
                           },
"recent_error_count":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"report_error":
{ Args: { "p_message": string,"p_page": string,"p_report": string }; Returns: undefined
                           },
"session_badges":
{ Args: { "p_day": string,"p_duration": number,"p_user": string }; Returns: (string)[]
                           },
"storage_used":
{ Args: Record<PropertyKey, never>; Returns: number
                           }
          }
          Enums: {
            "badge_type": "first_study_session"|"first_exam"|"first_subject"|"profile_complete"|"study_1_hour"|"study_3_hours"|"study_6_hours"|"study_streak_3"|"study_streak_7"|"study_streak_15"|"study_streak_30","quiz_level": "quick"|"detailed"|"comprehensive"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "badge_type": ["first_study_session", "first_exam", "first_subject", "profile_complete", "study_1_hour", "study_3_hours", "study_6_hours", "study_streak_3", "study_streak_7", "study_streak_15", "study_streak_30"],"quiz_level": ["quick", "detailed", "comprehensive"]
          }
        }
} as const
