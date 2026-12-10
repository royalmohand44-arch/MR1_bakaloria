// نماذج البيانات المشتركة بين الواجهة والخادم
export type UserRole = "student" | "admin";
export type ProjectStatus =
  | "draft"
  | "awaiting_payment"
  | "paid"
  | "generating"
  | "generated"
  | "failed";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export type FieldType = "text" | "textarea" | "select" | "radio" | "checkbox";
export type BlockType = "heading" | "paragraph" | "bullets" | "numbered" | "quote";
export type Lang = "ar" | "en";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  is_suspended: boolean;
  created_at: string;
}

export interface Subject {
  id: string;
  slug: "arabic" | "english" | "history" | "programming";
  name: string;
  name_en: string;
  description: string;
  price: number;
  currency: string;
  is_active: boolean;
  language: Lang;
}

export interface QuestionnaireQuestion {
  id: string;
  questionnaire_id: string;
  code: string;
  question_text: string;
  help_text: string | null;
  field_type: FieldType;
  options: string[] | null;
  is_required: boolean;
  display_order: number;
}

export interface Questionnaire {
  id: string;
  subject_id: string;
  title: string;
  version: number;
  is_active: boolean;
  questions: QuestionnaireQuestion[];
}

export type Answers = Record<string, string | string[]>;

export interface EditorBlock {
  id: string;
  type: BlockType;
  text: string;
  items?: string[];
  align?: "right" | "center" | "left" | "justify";
  dir?: Lang;
}

export interface ResearchSection {
  id: string;
  title: string;
  blocks: EditorBlock[];
}

export interface ResearchContent {
  title: string;
  language: Lang;
  sections: ResearchSection[];
  references: string[];
  notes: string;
  disclaimers: string[];
}

export interface ResearchProject {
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
  subject?: Subject;
}

export interface Payment {
  id: string;
  user_id: string;
  project_id: string;
  provider: string;
  provider_reference: string | null;
  amount: number;
  currency: string;
  status: PaymentStatus;
  failure_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface AiUsageLog {
  id: string;
  user_id: string | null;
  project_id: string | null;
  model: string;
  input_tokens: number | null;
  output_tokens: number | null;
  estimated_cost: number | null;
  status: "success" | "error";
  error: string | null;
  created_at: string;
}

export interface Revision {
  id: string;
  project_id: string;
  label: string | null;
  created_at: string;
}

export const SUBJECT_META: Record<Subject["slug"], { color: string; icon: string; tag: string }> = {
  arabic: { color: "brand", icon: "📖", tag: "بحث عربي منظم" },
  english: { color: "blue", icon: "🌍", tag: "Research in English" },
  history: { color: "amber", icon: "🏛️", tag: "تحليل تاريخي" },
  programming: { color: "violet", icon: "💻", tag: "مشروع برمجي" },
};

export const STATUS_LABELS: Record<ProjectStatus, string> = {
  draft: "مسودة — قيد الإجابة",
  awaiting_payment: "بانتظار الدفع",
  paid: "مدفوع",
  generating: "جارٍ إنشاء البحث",
  generated: "البحث جاهز",
  failed: "فشل الإنشاء",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: "قيد الانتظار",
  paid: "ناجحة",
  failed: "فاشلة",
  refunded: "مستردة",
};

export type CodeKind = "project" | "package";

export interface ActivationCode {
  id: string;
  code: string;
  kind: CodeKind;
  subject_id: string | null;
  subject_name?: string | null;
  is_active: boolean;
  redeemed_by: string | null;
  redeemed_by_email?: string | null;
  redeemed_at: string | null;
  note: string;
  created_at: string;
}

export interface CodeCreditInfo {
  id: string;
  subject_id: string | null;
  subject_name: string | null;
  consumed_at: string | null;
  created_at: string;
}
