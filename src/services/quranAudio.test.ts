import { afterEach, describe, expect, it, vi } from "vitest";
import {
  audioResumeKey,
  fetchQuranAudioCatalog,
  fetchRecitationAudio,
  recordingsForSurah,
} from "./quranAudio";
import type { PlayerTrack, QuranAudioRecording } from "../types";

const recording = (code: string, surahs: number[], name = "قارئ تجريبي"): QuranAudioRecording => ({
  id: 1,
  code,
  reciter: { id: 1, code: code.split("/")[0], name },
  riwayahs: [{ code: "hafs_an_asim", name: "حفص عن عاصم" }],
  style: "murattal",
  coverage: { complete: surahs.length === 114, surahs },
  updated_at: "2026-12-01T00:00:00.000Z",
});

afterEach(() => vi.unstubAllGlobals());

describe("MP3Quran audio catalog", () => {
  it("filters tracks by the provider's actual surah coverage", () => {
    const full = recording(
      "mishary-alafasy/r1",
      Array.from({ length: 114 }, (_, i) => i + 1),
    );
    const partial = recording("mishary-alafasy/r2", [1, 18, 36, 67, 78, 114]);
    expect(recordingsForSurah([full, partial], 18)).toEqual([full, partial]);
    expect(recordingsForSurah([full, partial], 2)).toEqual([full]);
    expect(recordingsForSurah([full, partial], 0)).toEqual([]);
    expect(recordingsForSurah([full, partial], 115)).toEqual([]);
  });

  it("keeps resume positions separate by recitation and surah", () => {
    const base: PlayerTrack = {
      provider: "mp3quran",
      reciterCode: "mishary-alafasy",
      reciterName: "مشاري العفاسي",
      recitationCode: "mishary-alafasy/r1",
      surahId: 1,
      surahName: "الفاتحة",
      url: "https://server.example/001.mp3",
    };
    expect(audioResumeKey(base)).toBe("mishary-alafasy/r1:1");
    expect(audioResumeKey({ ...base, recitationCode: "mishary-alafasy/r2" })).toBe(
      "mishary-alafasy/r2:1",
    );
    expect(audioResumeKey({ ...base, surahId: 2 })).toBe("mishary-alafasy/r1:2");
  });

  it("loads metadata without downloading audio files", async () => {
    const recitations = [recording("mishary-alafasy/r1", [1, 2])];
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ data: recitations }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchQuranAudioCatalog("ar")).resolves.toEqual(recitations);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/v4/recitations?all=true&locale=ar");
  });

  it("requests and validates the selected surah stream only when playback starts", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: { files: { original: { url: "https://server13.mp3quran.net/husr/001.mp3" } } },
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchRecitationAudio("mahmoud-husary/r2", 1)).resolves.toBe(
      "https://server13.mp3quran.net/husr/001.mp3",
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.mp3quran.net/v4/recitations/mahmoud-husary/r2/surahs/1",
      expect.any(Object),
    );
  });
});
