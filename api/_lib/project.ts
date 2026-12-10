import type { SupabaseClient } from "@supabase/supabase-js";
import { ApiError } from "./http.js";
import type { Answers, ProjectStatus, ResearchContent } from "../../shared/types.js";

export interface ProjectRow {
  id: string;
  user_id: string;
  subject_id: string;
  questionnaire_id: string | null;
  title: string;
  status: ProjectStatus;
  answers: Answers;
  answers_complete: boolean;
  generated_content: ResearchContent | null;
  generation_error: string | null;
  created_at: string;
  updated_at: string;
}

export async function getOwnedProject(
  admin: SupabaseClient,
  projectId: string,
  userId: string,
  opts: { allowAdmin?: boolean } = {},
): Promise<ProjectRow> {
  const { data, error } = await admin
    .from("research_projects")
    .select("*")
    .eq("id", projectId)
    .single();
  if (error || !data) throw new ApiError(404, "PROJECT_NOT_FOUND", "المشروع غير موجود.");
  if (data.user_id !== userId && !opts.allowAdmin) {
    // لا نكشف حتى وجود مشروع لطالب آخر
    throw new ApiError(404, "PROJECT_NOT_FOUND", "المشروع غير موجود.");
  }
  return data as ProjectRow;
}

export async function hasPaidPayment(admin: SupabaseClient, projectId: string): Promise<boolean> {
  const { count } = await admin
    .from("payments")
    .select("id", { count: "exact", head: true })
    .eq("project_id", projectId)
    .eq("status", "paid");
  return (count ?? 0) > 0;
}
