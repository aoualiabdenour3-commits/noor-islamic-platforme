import { requireSupabase } from "../../lib/supabase";
import { toBackendError, type BackendError } from "./errors";

export type ContentStatus = "draft" | "review" | "published" | "archived";

export type ContentListResult<T> = {
  data: T[];
  error: BackendError | null;
};

export type StoryRecord = {
  id: string;
  slug: string;
  category_id: string | null;
  age_group: "children" | "teen" | "adult" | "all";
  primary_language: "ar" | "en";
  publishing_status: ContentStatus;
  is_sample: boolean;
  featured_image_path: string | null;
  source_references: unknown[];
  author_name: string | null;
  contributor_id: string | null;
  reviewer_id: string | null;
  reviewed_at: string | null;
  published_at: string | null;
  story_translations?: ContentTranslation[];
};

export type ContentTranslation = {
  language: "ar" | "en";
  title: string;
  summary: string | null;
  body: string | null;
  lesson?: string | null;
};

export type LessonRecord = {
  id: string;
  slug: string;
  category_id: string | null;
  age_group: "children" | "teen" | "adult" | "all";
  primary_language: "ar" | "en";
  publishing_status: ContentStatus;
  is_sample: boolean;
  source_references: unknown[];
  author_name: string | null;
  contributor_id: string | null;
  reviewer_id: string | null;
  reviewed_at: string | null;
  published_at: string | null;
  lesson_translations?: ContentTranslation[];
};

export type LearningActivityRecord = {
  id: string;
  lesson_id: string;
  activity_type: "quiz" | "reflection" | "task" | "vocabulary";
  sort_order: number;
  configuration: Record<string, unknown>;
  publishing_status: ContentStatus;
  contributor_id: string | null;
  reviewer_id: string | null;
  reviewed_at: string | null;
  learning_lessons?: { slug: string } | { slug: string }[] | null;
};

export type CreateDraftInput = {
  slug: string;
  ageGroup: LessonRecord["age_group"];
  primaryLanguage: "ar" | "en";
  titleAr: string;
  bodyAr: string;
  titleEn: string;
  bodyEn: string;
  sourceReferences: string[];
};

async function createDraft(
  rpcName: "create_story_draft" | "create_lesson_draft",
  input: CreateDraftInput,
): Promise<{ id: string | null; error: BackendError | null }> {
  try {
    const sharedArgs = {
      content_slug: input.slug.trim(),
      primary_language: input.primaryLanguage,
      title_ar: input.titleAr.trim(),
      body_ar: input.bodyAr.trim(),
      title_en: input.titleEn.trim(),
      body_en: input.bodyEn.trim(),
      source_refs: input.sourceReferences,
    };
    const args =
      rpcName === "create_story_draft"
        ? { ...sharedArgs, story_age_group: input.ageGroup }
        : { ...sharedArgs, lesson_age_group: input.ageGroup };
    const result = await requireSupabase().rpc(rpcName, {
      ...args,
    });
    return {
      id: result.error ? null : result.data,
      error: result.error ? toBackendError(result.error) : null,
    };
  } catch (error) {
    return { id: null, error: toBackendError(error) };
  }
}

export function createStoryDraft(input: CreateDraftInput) {
  return createDraft("create_story_draft", input);
}

export function createLessonDraft(input: CreateDraftInput) {
  return createDraft("create_lesson_draft", input);
}

async function updateDraft(
  rpcName: "update_story_draft" | "update_lesson_draft",
  id: string,
  input: CreateDraftInput,
): Promise<{ error: BackendError | null }> {
  try {
    const sharedArgs = {
      content_slug: input.slug.trim(),
      requested_primary_language: input.primaryLanguage,
      title_ar: input.titleAr.trim(),
      body_ar: input.bodyAr.trim(),
      title_en: input.titleEn.trim(),
      body_en: input.bodyEn.trim(),
      source_refs: input.sourceReferences,
    };
    const args =
      rpcName === "update_story_draft"
        ? { ...sharedArgs, story_id: id, story_age_group: input.ageGroup }
        : { ...sharedArgs, lesson_id: id, lesson_age_group: input.ageGroup };
    const result = await requireSupabase().rpc(rpcName, args);
    return { error: result.error ? toBackendError(result.error) : null };
  } catch (error) {
    return { error: toBackendError(error) };
  }
}

export function updateStoryDraft(id: string, input: CreateDraftInput) {
  return updateDraft("update_story_draft", id, input);
}

export function updateLessonDraft(id: string, input: CreateDraftInput) {
  return updateDraft("update_lesson_draft", id, input);
}

export async function listPublishedStories(
  language: "ar" | "en",
  page = 1,
  pageSize = 20,
  search = "",
): Promise<ContentListResult<StoryRecord>> {
  try {
    const client = requireSupabase();
    const safePage = Math.max(1, Math.floor(page));
    const safeSize = Math.min(100, Math.max(1, Math.floor(pageSize)));
    const from = (safePage - 1) * safeSize;
    let query = client
      .from("learning_stories")
      .select("*, story_translations!inner(*)", { count: "exact" })
      .eq("publishing_status", "published")
      .eq("is_sample", false)
      .eq("story_translations.language", language)
      .order("published_at", { ascending: false })
      .range(from, from + safeSize - 1);
    if (search.trim()) {
      query = query.ilike("slug", `%${search.trim().slice(0, 100)}%`);
    }
    const result = await query;
    if (result.error) {
      return { data: [], error: toBackendError(result.error) };
    }
    return { data: (result.data ?? []) as unknown as StoryRecord[], error: null };
  } catch (error) {
    return { data: [], error: toBackendError(error) };
  }
}

export async function listLessonsForReview(): Promise<ContentListResult<LessonRecord>> {
  try {
    const result = await requireSupabase()
      .from("learning_lessons")
      .select("*, lesson_translations(*)")
      .in("publishing_status", ["draft", "review"])
      .order("updated_at", { ascending: false })
      .limit(100);
    if (result.error) return { data: [], error: toBackendError(result.error) };
    return { data: (result.data ?? []) as LessonRecord[], error: null };
  } catch (error) {
    return { data: [], error: toBackendError(error) };
  }
}

export async function submitStoryForReview(
  storyId: string,
  notes?: string,
): Promise<{ error: BackendError | null }> {
  try {
    const result = await requireSupabase().rpc("submit_story_for_review", {
      story_id: storyId,
      notes: notes?.trim() || null,
    });
    return { error: result.error ? toBackendError(result.error) : null };
  } catch (error) {
    return { error: toBackendError(error) };
  }
}

export async function submitLessonForReview(
  lessonId: string,
  notes?: string,
): Promise<{ error: BackendError | null }> {
  try {
    const result = await requireSupabase().rpc("submit_lesson_for_review", {
      lesson_id: lessonId,
      notes: notes?.trim() || null,
    });
    return { error: result.error ? toBackendError(result.error) : null };
  } catch (error) {
    return { error: toBackendError(error) };
  }
}

export async function publishStory(
  storyId: string,
  notes?: string,
): Promise<{ error: BackendError | null }> {
  try {
    const result = await requireSupabase().rpc("publish_story", {
      story_id: storyId,
      reviewer_notes: notes?.trim() || null,
    });
    return { error: result.error ? toBackendError(result.error) : null };
  } catch (error) {
    return { error: toBackendError(error) };
  }
}

export async function publishLesson(
  lessonId: string,
  notes?: string,
): Promise<{ error: BackendError | null }> {
  try {
    const result = await requireSupabase().rpc("publish_lesson", {
      lesson_id: lessonId,
      reviewer_notes: notes?.trim() || null,
    });
    return { error: result.error ? toBackendError(result.error) : null };
  } catch (error) {
    return { error: toBackendError(error) };
  }
}

export async function setContentStatus(
  entityType: "story" | "lesson",
  entityId: string,
  targetStatus: "draft" | "archived",
  notes?: string,
): Promise<{ error: BackendError | null }> {
  try {
    const result = await requireSupabase().rpc("admin_set_content_status", {
      entity_type: entityType,
      entity_id: entityId,
      target_status: targetStatus,
      notes: notes?.trim() || null,
    });
    return { error: result.error ? toBackendError(result.error) : null };
  } catch (error) {
    return { error: toBackendError(error) };
  }
}

export async function setContentCategory(
  entityType: "story" | "lesson",
  entityId: string,
  categoryId: string | null,
): Promise<{ error: BackendError | null }> {
  try {
    const result = await requireSupabase().rpc("admin_set_content_category", {
      p_entity_type: entityType,
      p_entity_id: entityId,
      p_category_id: categoryId,
    });
    return { error: result.error ? toBackendError(result.error) : null };
  } catch (error) {
    return { error: toBackendError(error) };
  }
}

export async function saveLearningActivity(input: {
  activityId: string | null;
  lessonId: string;
  activityType: LearningActivityRecord["activity_type"];
  sortOrder: number;
  configuration: Record<string, unknown>;
}): Promise<{ id: string | null; error: BackendError | null }> {
  try {
    const result = await requireSupabase().rpc("admin_save_activity", {
      p_activity_id: input.activityId,
      p_lesson_id: input.lessonId,
      p_activity_type: input.activityType,
      p_sort_order: input.sortOrder,
      p_configuration: input.configuration,
    });
    return {
      id: result.error ? null : result.data,
      error: result.error ? toBackendError(result.error) : null,
    };
  } catch (error) {
    return { id: null, error: toBackendError(error) };
  }
}

export async function setLearningActivityStatus(
  activityId: string,
  targetStatus: ContentStatus,
): Promise<{ error: BackendError | null }> {
  try {
    const result = await requireSupabase().rpc("admin_set_activity_status", {
      p_activity_id: activityId,
      p_target_status: targetStatus,
      p_notes: null,
    });
    return { error: result.error ? toBackendError(result.error) : null };
  } catch (error) {
    return { error: toBackendError(error) };
  }
}

export async function recordContentAsset(input: {
  entityType: "story" | "lesson" | "activity" | "category";
  entityId: string;
  bucketId: "noor-public-content" | "noor-private-content";
  objectPath: string;
  assetType: "cover" | "illustration" | "worksheet" | "audio" | "document" | "other";
  mimeType: string;
  sizeBytes: number;
  altTextAr?: string;
  altTextEn?: string;
  metadata?: Record<string, unknown>;
  createdBy: string;
}): Promise<{ error: BackendError | null }> {
  try {
    const result = await requireSupabase()
      .from("content_assets")
      .insert({
        entity_type: input.entityType,
        entity_id: input.entityId,
        bucket_id: input.bucketId,
        object_path: input.objectPath,
        asset_type: input.assetType,
        mime_type: input.mimeType,
        size_bytes: input.sizeBytes,
        alt_text_ar: input.altTextAr?.trim() || null,
        alt_text_en: input.altTextEn?.trim() || null,
        metadata: input.metadata ?? {},
        created_by: input.createdBy,
      });
    return { error: result.error ? toBackendError(result.error) : null };
  } catch (error) {
    return { error: toBackendError(error) };
  }
}
