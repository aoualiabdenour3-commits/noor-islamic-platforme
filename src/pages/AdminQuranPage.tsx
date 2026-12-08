import { useEffect, useState, type FormEvent } from "react";
import { useAdminRole } from "../components/AdminRoute";
import { useLanguage } from "../i18n/LanguageContext";
import { requireSupabase } from "../lib/supabase";

type Tab = "surahs" | "reciters" | "audio";
type StatusFilter = "all" | "active" | "inactive";
type Surah = {
  id: number;
  name_arabic: string;
  name_simple: string;
  translated_name: string | null;
  verses_count: number;
  revelation_place: "makkah" | "madinah";
  provider_metadata: Record<string, unknown>;
};
type Reciter = {
  id: number;
  name: string;
  style: string | null;
  provider: string;
  provider_metadata: Record<string, unknown>;
  active: boolean;
};
type AudioReference = {
  id: number;
  reciter_id: number;
  surah_id: number;
  provider_audio_url: string;
  active: boolean;
};
type QuranRow = Surah | Reciter | AudioReference;
type ReciterOption = { id: number; name: string };
type SurahOption = { id: number; name_simple: string };
const PAGE_SIZE = 25;
const EDITOR_ROLES = new Set(["super_admin", "content_editor"]);

function parseMetadata(value: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(value);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Provider metadata must be a JSON object.");
  }
  return parsed as Record<string, unknown>;
}

export default function AdminQuranPage() {
  const { language } = useLanguage();
  const role = useAdminRole();
  const [tab, setTab] = useState<Tab>("surahs");
  const [rows, setRows] = useState<QuranRow[]>([]);
  const [reciterOptions, setReciterOptions] = useState<ReciterOption[]>([]);
  const [surahOptions, setSurahOptions] = useState<SurahOption[]>([]);
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reload, setReload] = useState(0);
  const [surah, setSurah] = useState({
    id: "",
    name_arabic: "",
    name_simple: "",
    translated_name: "",
    verses_count: "",
    revelation_place: "makkah" as "makkah" | "madinah",
    provider_metadata: "{}",
  });
  const [reciter, setReciter] = useState({
    id: "",
    name: "",
    style: "",
    provider: "quran.com",
    provider_metadata: "{}",
  });
  const [audio, setAudio] = useState({
    reciter_id: "",
    surah_id: "",
    provider_audio_url: "",
  });

  useEffect(() => {
    if (!EDITOR_ROLES.has(role ?? "")) {
      setLoading(false);
      return;
    }
    let active = true;
    void (async () => {
      try {
        const [surahsResult, recitersResult] = await Promise.all([
          requireSupabase().from("quran_surahs").select("id,name_simple").order("id").limit(114),
          requireSupabase().from("quran_reciters").select("id,name").order("name").limit(500),
        ]);
        if (surahsResult.error) throw surahsResult.error;
        if (recitersResult.error) throw recitersResult.error;
        if (active) {
          setSurahOptions(surahsResult.data ?? []);
          setReciterOptions(recitersResult.data ?? []);
        }
      } catch {
        if (active)
          setError(
            language === "ar" ? "تعذر تحميل بيانات الاختيار." : "Could not load selection data.",
          );
      }
    })();
    return () => {
      active = false;
    };
  }, [language, reload, role]);

  useEffect(() => {
    if (!EDITOR_ROLES.has(role ?? "")) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    void (async () => {
      try {
        const supabase = requireSupabase();
        let query;
        if (tab === "surahs") {
          query = supabase
            .from("quran_surahs")
            .select(
              "id,name_arabic,name_simple,translated_name,verses_count,revelation_place,provider_metadata",
              { count: "exact" },
            )
            .order("id");
          if (search) query = query.ilike("name_simple", `%${search}%`);
        } else if (tab === "reciters") {
          query = supabase
            .from("quran_reciters")
            .select("id,name,style,provider,provider_metadata,active", { count: "exact" })
            .order("name");
          if (search) query = query.ilike("name", `%${search}%`);
          if (status !== "all") query = query.eq("active", status === "active");
        } else {
          query = supabase
            .from("quran_audio_references")
            .select("id,reciter_id,surah_id,provider_audio_url,active", { count: "exact" })
            .order("surah_id")
            .order("reciter_id");
          if (search) query = query.ilike("provider_audio_url", `%${search}%`);
          if (status !== "all") query = query.eq("active", status === "active");
        }
        const {
          data,
          count,
          error: resultError,
        } = await query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
        if (resultError) throw resultError;
        if (active) {
          setRows((data ?? []) as QuranRow[]);
          setTotal(count ?? 0);
        }
      } catch {
        if (active)
          setError(language === "ar" ? "تعذر تحميل البيانات." : "Could not load Quran metadata.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [language, page, reload, role, search, status, tab]);

  function changeTab(nextTab: Tab) {
    setTab(nextTab);
    setPage(1);
    setStatus("all");
    setSearch("");
    setSearchText("");
    cancelEdit();
  }

  function cancelEdit() {
    setEditingId(null);
    setSurah({
      id: "",
      name_arabic: "",
      name_simple: "",
      translated_name: "",
      verses_count: "",
      revelation_place: "makkah",
      provider_metadata: "{}",
    });
    setReciter({ id: "", name: "", style: "", provider: "quran.com", provider_metadata: "{}" });
    setAudio({ reciter_id: "", surah_id: "", provider_audio_url: "" });
  }

  function editRow(row: QuranRow) {
    if (tab === "surahs") {
      const item = row as Surah;
      setSurah({
        id: String(item.id),
        name_arabic: item.name_arabic,
        name_simple: item.name_simple,
        translated_name: item.translated_name ?? "",
        verses_count: String(item.verses_count),
        revelation_place: item.revelation_place,
        provider_metadata: JSON.stringify(item.provider_metadata ?? {}, null, 2),
      });
    } else if (tab === "reciters") {
      const item = row as Reciter;
      setReciter({
        id: String(item.id),
        name: item.name,
        style: item.style ?? "",
        provider: item.provider,
        provider_metadata: JSON.stringify(item.provider_metadata ?? {}, null, 2),
      });
    } else {
      const item = row as AudioReference;
      setAudio({
        reciter_id: String(item.reciter_id),
        surah_id: String(item.surah_id),
        provider_audio_url: item.provider_audio_url,
      });
    }
    setEditingId(String(row.id));
    setError("");
    setMessage("");
  }

  async function saveMetadata(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const supabase = requireSupabase();
      let result;
      if (tab === "surahs") {
        const id = Number(surah.id);
        const versesCount = Number(surah.verses_count);
        if (
          !Number.isInteger(id) ||
          id < 1 ||
          id > 114 ||
          !Number.isInteger(versesCount) ||
          versesCount < 1
        ) {
          throw new Error(
            language === "ar"
              ? "رقم السورة أو عدد الآيات غير صالح."
              : "Surah number or verse count is invalid.",
          );
        }
        const values = {
          id,
          name_arabic: surah.name_arabic.trim(),
          name_simple: surah.name_simple.trim(),
          translated_name: surah.translated_name.trim() || null,
          verses_count: versesCount,
          revelation_place: surah.revelation_place,
          provider_metadata: parseMetadata(surah.provider_metadata),
        };
        result = editingId
          ? await supabase.from("quran_surahs").update(values).eq("id", Number(editingId))
          : await supabase.from("quran_surahs").insert(values);
      } else if (tab === "reciters") {
        const id = Number(reciter.id);
        if (!Number.isSafeInteger(id) || id <= 0) {
          throw new Error(
            language === "ar"
              ? "معرّف القارئ غير صالح."
              : "Reciter ID must be a positive safe integer.",
          );
        }
        const values = {
          id,
          name: reciter.name.trim(),
          style: reciter.style.trim() || null,
          provider: reciter.provider.trim(),
          provider_metadata: parseMetadata(reciter.provider_metadata),
        };
        result = editingId
          ? await supabase.from("quran_reciters").update(values).eq("id", Number(editingId))
          : await supabase.from("quran_reciters").insert(values);
      } else {
        const reciterId = Number(audio.reciter_id);
        const surahId = Number(audio.surah_id);
        const parsedUrl = new URL(audio.provider_audio_url);
        if (
          parsedUrl.protocol !== "https:" ||
          !Number.isSafeInteger(reciterId) ||
          !Number.isInteger(surahId)
        ) {
          throw new Error(
            language === "ar"
              ? "مرجع الصوت أو الرابط غير صالح."
              : "Audio reference or HTTPS URL is invalid.",
          );
        }
        const values = {
          reciter_id: reciterId,
          surah_id: surahId,
          provider_audio_url: parsedUrl.toString(),
        };
        result = editingId
          ? await supabase.from("quran_audio_references").update(values).eq("id", Number(editingId))
          : await supabase.from("quran_audio_references").insert(values);
      }
      if (result.error) throw result.error;
      setMessage(language === "ar" ? "تم حفظ البيانات الوصفية." : "Metadata saved.");
      cancelEdit();
      setReload((value) => value + 1);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : String(saveError));
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(row: QuranRow) {
    const item = row as Reciter | AudioReference;
    const nextActive = !item.active;
    const confirmed = window.confirm(
      language === "ar"
        ? `${nextActive ? "تفعيل" : "إيقاف"} هذا السجل؟`
        : `${nextActive ? "Activate" : "Deactivate"} this record?`,
    );
    if (!confirmed) return;
    const table = tab === "reciters" ? "quran_reciters" : "quran_audio_references";
    try {
      const { error: updateError } = await requireSupabase()
        .from(table)
        .update({ active: nextActive })
        .eq("id", item.id);
      if (updateError) throw updateError;
      setError("");
      setMessage(language === "ar" ? "تم تحديث الحالة." : "Status updated.");
      setReload((value) => value + 1);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : String(updateError));
    }
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchText.trim().slice(0, 150));
  }

  if (!EDITOR_ROLES.has(role ?? "")) {
    return (
      <div className="page">
        <p className="auth-message auth-error" role="alert">
          {language === "ar"
            ? "صلاحية إدارة المحتوى مطلوبة."
            : "Content editor permission is required."}
        </p>
      </div>
    );
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const tabs: { value: Tab; label: string }[] = [
    { value: "surahs", label: language === "ar" ? "السور" : "Surahs" },
    { value: "reciters", label: language === "ar" ? "القرّاء" : "Reciters" },
    { value: "audio", label: language === "ar" ? "مراجع الصوت" : "Audio references" },
  ];

  return (
    <div className="page">
      <section className="page-heading">
        <div>
          <span className="eyebrow">{language === "ar" ? "مصادر موثوقة" : "Verified sources"}</span>
          <h1>{language === "ar" ? "بيانات القرآن" : "Quran metadata"}</h1>
          <p>
            {language === "ar"
              ? "تعديل البيانات الوصفية ومراجع الصوت فقط. نص الآيات للقراءة فقط."
              : "Manage metadata and audio references only. Quran verse text remains read-only."}
          </p>
        </div>
      </section>

      <div
        className="admin-tabs"
        role="tablist"
        aria-label={language === "ar" ? "أنواع البيانات" : "Metadata types"}
      >
        {tabs.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={tab === item.value}
            className={tab === item.value ? "active" : ""}
            onClick={() => changeTab(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && (
        <p className="auth-message auth-error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="auth-message" role="status">
          {message}
        </p>
      )}

      <form className="profile-card admin-edit-form" onSubmit={(event) => void saveMetadata(event)}>
        <h2>
          {editingId
            ? language === "ar"
              ? "تعديل البيانات"
              : "Edit metadata"
            : language === "ar"
              ? "إضافة بيانات"
              : "Add metadata"}
        </h2>
        {tab === "surahs" ? (
          <>
            <label className="name-field">
              <span>{language === "ar" ? "رقم السورة" : "Surah number"}</span>
              <input
                type="number"
                min="1"
                max="114"
                value={surah.id}
                onChange={(event) => setSurah({ ...surah, id: event.target.value })}
                required
                disabled={Boolean(editingId)}
              />
            </label>
            <label className="name-field">
              <span>{language === "ar" ? "الاسم العربي" : "Arabic name"}</span>
              <input
                dir="rtl"
                value={surah.name_arabic}
                onChange={(event) => setSurah({ ...surah, name_arabic: event.target.value })}
                required
                maxLength={100}
              />
            </label>
            <label className="name-field">
              <span>{language === "ar" ? "الاسم البسيط" : "Simple name"}</span>
              <input
                value={surah.name_simple}
                onChange={(event) => setSurah({ ...surah, name_simple: event.target.value })}
                required
                maxLength={100}
              />
            </label>
            <label className="name-field">
              <span>{language === "ar" ? "الاسم المترجم" : "Translated name"}</span>
              <input
                value={surah.translated_name}
                onChange={(event) => setSurah({ ...surah, translated_name: event.target.value })}
                maxLength={150}
              />
            </label>
            <label className="name-field">
              <span>{language === "ar" ? "عدد الآيات" : "Verse count"}</span>
              <input
                type="number"
                min="1"
                value={surah.verses_count}
                onChange={(event) => setSurah({ ...surah, verses_count: event.target.value })}
                required
              />
            </label>
            <label className="name-field">
              <span>{language === "ar" ? "مكان النزول" : "Revelation place"}</span>
              <select
                value={surah.revelation_place}
                onChange={(event) =>
                  setSurah({
                    ...surah,
                    revelation_place: event.target.value as "makkah" | "madinah",
                  })
                }
              >
                <option value="makkah">Makkah</option>
                <option value="madinah">Madinah</option>
              </select>
            </label>
            <label className="name-field admin-metadata-field">
              <span>{language === "ar" ? "بيانات المصدر (JSON)" : "Source metadata (JSON)"}</span>
              <textarea
                rows={3}
                value={surah.provider_metadata}
                onChange={(event) => setSurah({ ...surah, provider_metadata: event.target.value })}
              />
            </label>
          </>
        ) : tab === "reciters" ? (
          <>
            <label className="name-field">
              <span>{language === "ar" ? "معرّف المصدر" : "Provider ID"}</span>
              <input
                type="number"
                min="1"
                value={reciter.id}
                onChange={(event) => setReciter({ ...reciter, id: event.target.value })}
                required
                disabled={Boolean(editingId)}
              />
            </label>
            <label className="name-field">
              <span>{language === "ar" ? "اسم القارئ" : "Reciter name"}</span>
              <input
                value={reciter.name}
                onChange={(event) => setReciter({ ...reciter, name: event.target.value })}
                required
                maxLength={150}
              />
            </label>
            <label className="name-field">
              <span>{language === "ar" ? "الرواية أو النمط" : "Style or recitation"}</span>
              <input
                value={reciter.style}
                onChange={(event) => setReciter({ ...reciter, style: event.target.value })}
                maxLength={100}
              />
            </label>
            <label className="name-field">
              <span>{language === "ar" ? "المصدر" : "Provider"}</span>
              <input
                value={reciter.provider}
                onChange={(event) => setReciter({ ...reciter, provider: event.target.value })}
                required
                maxLength={100}
              />
            </label>
            <label className="name-field admin-metadata-field">
              <span>{language === "ar" ? "بيانات المصدر (JSON)" : "Source metadata (JSON)"}</span>
              <textarea
                rows={3}
                value={reciter.provider_metadata}
                onChange={(event) =>
                  setReciter({ ...reciter, provider_metadata: event.target.value })
                }
              />
            </label>
          </>
        ) : (
          <>
            <label className="name-field">
              <span>{language === "ar" ? "القارئ" : "Reciter"}</span>
              <select
                value={audio.reciter_id}
                onChange={(event) => setAudio({ ...audio, reciter_id: event.target.value })}
                required
                disabled={Boolean(editingId)}
              >
                <option value="">{language === "ar" ? "اختر قارئًا" : "Select reciter"}</option>
                {reciterOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="name-field">
              <span>{language === "ar" ? "السورة" : "Surah"}</span>
              <select
                value={audio.surah_id}
                onChange={(event) => setAudio({ ...audio, surah_id: event.target.value })}
                required
                disabled={Boolean(editingId)}
              >
                <option value="">{language === "ar" ? "اختر سورة" : "Select surah"}</option>
                {surahOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.id}. {option.name_simple}
                  </option>
                ))}
              </select>
            </label>
            <label className="name-field admin-metadata-field">
              <span>{language === "ar" ? "رابط الصوت (HTTPS)" : "Audio URL (HTTPS)"}</span>
              <input
                type="url"
                pattern="https://.*"
                value={audio.provider_audio_url}
                onChange={(event) => setAudio({ ...audio, provider_audio_url: event.target.value })}
                required
                maxLength={2000}
              />
            </label>
          </>
        )}
        <button className="button button--green" type="submit" disabled={saving}>
          {saving
            ? language === "ar"
              ? "جارٍ الحفظ..."
              : "Saving..."
            : language === "ar"
              ? "حفظ"
              : "Save"}
        </button>
        {editingId && (
          <button className="button button--outline" type="button" onClick={cancelEdit}>
            {language === "ar" ? "إلغاء" : "Cancel"}
          </button>
        )}
      </form>

      <form className="admin-toolbar" onSubmit={submitSearch}>
        <label className="name-field">
          <span>
            {tab === "audio"
              ? language === "ar"
                ? "بحث بالرابط"
                : "Search URL"
              : language === "ar"
                ? "بحث بالاسم"
                : "Search name"}
          </span>
          <input
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            maxLength={150}
          />
        </label>
        {tab !== "surahs" && (
          <label className="name-field">
            <span>{language === "ar" ? "الحالة" : "Status"}</span>
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as StatusFilter);
                setPage(1);
              }}
            >
              <option value="all">{language === "ar" ? "الكل" : "All"}</option>
              <option value="active">{language === "ar" ? "نشط" : "Active"}</option>
              <option value="inactive">{language === "ar" ? "متوقف" : "Inactive"}</option>
            </select>
          </label>
        )}
        <button className="button button--outline" type="submit">
          {language === "ar" ? "بحث" : "Search"}
        </button>
      </form>

      {loading ? (
        <div className="loading-panel">
          <div className="spinner" />
        </div>
      ) : rows.length === 0 ? (
        <div className="empty-panel">
          {language === "ar" ? "لا توجد بيانات." : "No metadata found."}
        </div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                {tab === "surahs" ? (
                  <>
                    <th>{language === "ar" ? "السورة" : "Surah"}</th>
                    <th>{language === "ar" ? "الآيات" : "Verses"}</th>
                    <th>{language === "ar" ? "مكان النزول" : "Revelation"}</th>
                    <th>{language === "ar" ? "الإجراءات" : "Actions"}</th>
                  </>
                ) : tab === "reciters" ? (
                  <>
                    <th>{language === "ar" ? "القارئ" : "Reciter"}</th>
                    <th>{language === "ar" ? "المصدر" : "Provider"}</th>
                    <th>{language === "ar" ? "الحالة" : "Status"}</th>
                    <th>{language === "ar" ? "الإجراءات" : "Actions"}</th>
                  </>
                ) : (
                  <>
                    <th>{language === "ar" ? "القارئ / السورة" : "Reciter / surah"}</th>
                    <th>{language === "ar" ? "مرجع الصوت" : "Audio reference"}</th>
                    <th>{language === "ar" ? "الحالة" : "Status"}</th>
                    <th>{language === "ar" ? "الإجراءات" : "Actions"}</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const identity = `${tab}-${row.id}`;
                return (
                  <tr key={identity}>
                    {tab === "surahs"
                      ? (() => {
                          const item = row as Surah;
                          return (
                            <>
                              <td>
                                <strong>
                                  {item.id}. {item.name_arabic}
                                </strong>
                                <span>
                                  {item.name_simple}
                                  {item.translated_name ? ` · ${item.translated_name}` : ""}
                                </span>
                              </td>
                              <td>{item.verses_count}</td>
                              <td>
                                {language === "ar"
                                  ? item.revelation_place === "makkah"
                                    ? "مكية"
                                    : "مدنية"
                                  : item.revelation_place}
                              </td>
                            </>
                          );
                        })()
                      : tab === "reciters"
                        ? (() => {
                            const item = row as Reciter;
                            return (
                              <>
                                <td>
                                  <strong>{item.name}</strong>
                                  <span>{item.style || item.id}</span>
                                </td>
                                <td>{item.provider}</td>
                                <td>
                                  {item.active
                                    ? language === "ar"
                                      ? "نشط"
                                      : "Active"
                                    : language === "ar"
                                      ? "متوقف"
                                      : "Inactive"}
                                </td>
                              </>
                            );
                          })()
                        : (() => {
                            const item = row as AudioReference;
                            return (
                              <>
                                <td>
                                  {reciterOptions.find((option) => option.id === item.reciter_id)
                                    ?.name ?? item.reciter_id}{" "}
                                  /{" "}
                                  {surahOptions.find((option) => option.id === item.surah_id)
                                    ?.name_simple ?? item.surah_id}
                                </td>
                                <td>
                                  <a
                                    href={item.provider_audio_url}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    {item.provider_audio_url}
                                  </a>
                                </td>
                                <td>
                                  {item.active
                                    ? language === "ar"
                                      ? "نشط"
                                      : "Active"
                                    : language === "ar"
                                      ? "متوقف"
                                      : "Inactive"}
                                </td>
                              </>
                            );
                          })()}
                    <td>
                      <div className="admin-row-actions">
                        <button
                          className="button button--outline"
                          type="button"
                          onClick={() => editRow(row)}
                        >
                          {language === "ar" ? "تعديل" : "Edit"}
                        </button>
                        {tab !== "surahs" && (
                          <button
                            className="button button--outline"
                            type="button"
                            onClick={() => void toggleActive(row)}
                          >
                            {(row as Reciter | AudioReference).active
                              ? language === "ar"
                                ? "إيقاف"
                                : "Deactivate"
                              : language === "ar"
                                ? "تفعيل"
                                : "Activate"}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="admin-pagination">
            <button
              className="button button--outline"
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((value) => value - 1)}
            >
              {language === "ar" ? "السابق" : "Previous"}
            </button>
            <span>
              {language === "ar"
                ? `صفحة ${page} من ${totalPages} · ${total} سجل`
                : `Page ${page} of ${totalPages} · ${total} records`}
            </span>
            <button
              className="button button--outline"
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((value) => value + 1)}
            >
              {language === "ar" ? "التالي" : "Next"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
