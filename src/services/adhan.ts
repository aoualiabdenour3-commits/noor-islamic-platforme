import { readStorage, writeStorage } from "./storage";

export type AdhanPrayerKey = "Fajr" | "Dhuhr" | "Asr" | "Maghrib" | "Isha";
export type AdhanMode = "full" | "short" | "notification";
export type AdhanSettings = {
  enabled: boolean;
  automaticPlayback: boolean;
  mode: AdhanMode;
  minutesBefore: 0 | 5 | 10 | 15;
  vibration: boolean;
  prayers: Record<AdhanPrayerKey, boolean>;
  muadhinId: string;
};

export type Muadhin = {
  id: string;
  arabicName: string;
  englishName: string;
  biographyAr: string;
  biographyEn: string;
  audioUrl?: string;
  sourceUrl?: string;
  sourceLabel?: string;
};

const STORAGE_KEY = "noor.adhanSettings";
const DEFAULT_MUADHIN = "doha-public-domain";

// This recording is linked directly from an Internet Archive item marked Public Domain.
// Additional named Muadhin recordings must be added only after their usage rights are verified.
export const MUADHINS: Muadhin[] = [
  {
    id: DEFAULT_MUADHIN,
    arabicName: "أذان الدوحة",
    englishName: "Doha Public-Domain Adhan",
    biographyAr: "تسجيل أذان متاح للاستخدام العام من مجموعة تسجيلات الدوحة.",
    biographyEn: "A public-domain Adhan recording from the Doha recordings collection.",
    audioUrl:
      "https://archive.org/download/adhan.recordings.from.doha.qatar/Adhan_Doha_Qatar_02_Dhuhr_Adhan.mp3",
    sourceUrl: "https://archive.org/details/adhan.recordings.from.doha.qatar",
    sourceLabel: "Internet Archive · Public Domain Mark",
  },
  ...[
    ["mishary-alafasy", "مشاري راشد العفاسي", "Mishary Rashid Alafasy"],
    ["sudais", "عبدالرحمن السديس", "Abdul Rahman Al-Sudais"],
    ["shuraim", "سعود الشريم", "Saud Al-Shuraim"],
    ["ali-mulla", "علي أحمد ملا", "Ali Ahmed Mulla"],
    ["qatami", "ناصر القطامي", "Nasser Al-Qatami"],
    ["yasser-dosari", "ياسر الدوسري", "Yasser Al-Dosari"],
    ["mohamed-rifaat", "محمد رفعت", "Mohamed Rifaat"],
    ["husary", "محمود خليل الحصري", "Mahmoud Khalil Al-Husary"],
  ].map(([id, arabicName, englishName]) => ({
    id,
    arabicName,
    englishName,
    biographyAr: "سيُضاف التسجيل بعد التحقق من مصدر صوتي وترخيصه.",
    biographyEn: "An audio preview will be added after its source and licence are verified.",
  })),
];

export const DEFAULT_ADHAN_SETTINGS: AdhanSettings = {
  enabled: false,
  automaticPlayback: false,
  mode: "notification",
  minutesBefore: 10,
  vibration: false,
  prayers: { Fajr: true, Dhuhr: true, Asr: true, Maghrib: true, Isha: true },
  muadhinId: DEFAULT_MUADHIN,
};

export function getSavedAdhanSettings(): AdhanSettings {
  const saved = readStorage<Partial<AdhanSettings>>(STORAGE_KEY, {});
  const prayerSettings = saved.prayers ?? {};
  return {
    ...DEFAULT_ADHAN_SETTINGS,
    ...saved,
    minutesBefore: [0, 5, 10, 15].includes(Number(saved.minutesBefore))
      ? (Number(saved.minutesBefore) as AdhanSettings["minutesBefore"])
      : 10,
    prayers: { ...DEFAULT_ADHAN_SETTINGS.prayers, ...prayerSettings },
    muadhinId: MUADHINS.some((muadhin) => muadhin.id === saved.muadhinId)
      ? saved.muadhinId!
      : DEFAULT_MUADHIN,
  };
}

export function saveAdhanSettings(settings: AdhanSettings): void {
  writeStorage(STORAGE_KEY, settings);
}

export function getMuadhin(id: string): Muadhin {
  return MUADHINS.find((muadhin) => muadhin.id === id) ?? MUADHINS[0];
}
