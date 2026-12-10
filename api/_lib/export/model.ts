import type { ResearchContent } from "../../../shared/types.js";

export interface ExportCover {
  title: string;
  studentName: string;
  grade: string;
  subjectName: string;
  date: string;
  school: string;
}

export interface ExportInput {
  cover: ExportCover;
  content: ResearchContent;
}

export const GRADE_LABEL = "تانية ثانوي — البكالوريا المصرية";
export const PLATFORM_NAME = "MR1 Research Studio";
