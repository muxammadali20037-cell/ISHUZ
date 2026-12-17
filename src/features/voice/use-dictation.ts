"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useT } from "@/lib/i18n/client";
import { toast } from "@/components/ui/toast";
import { EMPTY_LIVE, applyLiveEvent, liveDone, liveText, type LiveTranscript } from "./live-events";

/**
 * «Ovoz bilan aytish» — Claude ilovasidagidek (ega, 2026-12-16, video): bosiladi → gapiradi, so'zlar shu zahoti yozilib
 * boradi (OpenAI Realtime, WebRTC) → ■ (matn maydonda qoladi, tuzatsa bo'ladi) yoki ↑ (darhol yuboriladi) yoki ✕ (bekor).
 * Zaxira: ovoz bir vaqtda qurilmada ham yoziladi — jonli ulanish bo'lmasa (eski brauzer, tarmoq, xizmat) to'xtatilganda
 * yozuv /api/voice'ga yuboriladi va matn baribir keladi. Mikrofon faqat bosilganda; ovoz saqlanmaydi.
 */
export type DictationPhase = "idle" | "listening" | "finishing";
export const DICTATION_MAX_SECONDS = 45;
const BARS = 32;

/** Brauzer yoza oladigan va OpenAI qabul qiladigan tur (iPhone Safari — mp4) */
export function pickVoiceMime(): string | null {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) return null;
  for (const m of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus", "audio/ogg"]) {
    try {
      if (MediaRecorder.isTypeSupported(m)) return m;
    } catch {
      // ba'zi brauzerlar isTypeSupported'da xato beradi
    }
  }
  return null;
}

const noopSubscribe = () => () => {};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function useDictation(opts: { onAutoStop?: (text: string) => void } = {}) {
  const { t, locale } = useT();
  const mime = useSyncExternalStore(noopSubscribe, pickVoiceMime, () => null);
  const [phase, setPhase] = useState<DictationPhase>("idle");
  const [text, setText] = useState("");
  const [levels, setLevels] = useState<number[]>(() => Array(BARS).fill(0));
  const [seconds, setSeconds] = useState(0);

  const live = useRef<LiveTranscript>(EMPTY_LIVE);
  const media = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const pc = useRef<RTCPeerConnection | null>(null);
  const dc = useRef<RTCDataChannel | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAt = useRef(0);
  const running = useRef(false);
  const stopping = useRef<Promise<string> | null>(null);
  const stopRef = useRef<() => Promise<string>>(async () => "");
  /** har yozish — yangi raqam: bekor qilingan yozuvning kechikkan natijasi maydonga tushmasin */
  const gen = useRef(0);
  const autoRef = useRef(opts.onAutoStop);
  useEffect(() => {
    autoRef.current = opts.onAutoStop;
  });

  const cleanup = () => {
    running.current = false;
    if (tick.current) clearInterval(tick.current);
    tick.current = null;
    const r = recorder.current;
    recorder.current = null;
    if (r && r.state !== "inactive") {
      r.ondataavailable = null;
      r.onstop = null;
      r.stop();
    }
    dc.current?.close();
    dc.current = null;
    pc.current?.close();
    pc.current = null;
    media.current?.getTracks().forEach((track) => track.stop());
    media.current = null;
    void audio.current?.close().catch(() => undefined);
    audio.current = null;
  };

  // sahifadan chiqsa — mikrofon va ulanish yopiladi
  useEffect(() => cleanup, []);

  /** jonli ulanish (bo'lmasa — zaxira yozuv yetadi) */
  const connect = async (stream: MediaStream) => {
    if (typeof RTCPeerConnection === "undefined") return;
    try {
      const peer = new RTCPeerConnection();
      pc.current = peer;
      for (const track of stream.getAudioTracks()) peer.addTrack(track, stream);
      const channel = peer.createDataChannel("oai-events");
      dc.current = channel;
      channel.onmessage = (e) => {
        try {
          live.current = applyLiveEvent(live.current, JSON.parse(String(e.data)));
        } catch {
          return;
        }
        if (running.current || stopping.current) setText(liveText(live.current));
      };
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      const form = new FormData();
      form.set("sdp", offer.sdp ?? "");
      form.set("locale", locale);
      const res = await fetch("/api/voice/live", { method: "POST", body: form });
      const answer = res.ok ? await res.text() : "";
      if (!answer.startsWith("v=") || pc.current !== peer) throw new Error("no_answer");
      await peer.setRemoteDescription({ type: "answer", sdp: answer });
    } catch {
      // jonli bo'lmadi — zaxira yozuv bilan davom etadi
      live.current = { ...live.current, failed: true };
      dc.current?.close();
      dc.current = null;
      pc.current?.close();
      pc.current = null;
    }
  };

  const start = async () => {
    if (!mime || running.current || stopping.current) return;
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch {
      toast.error(t("easy.voice.denied"));
      return;
    }
    media.current = stream;
    gen.current++;
    running.current = true;
    live.current = EMPTY_LIVE;
    chunks.current = [];
    setText("");
    setSeconds(0);
    setLevels(Array(BARS).fill(0));
    setPhase("listening");
    startedAt.current = Date.now();

    // zaxira yozuv
    const r = new MediaRecorder(stream, { mimeType: mime });
    recorder.current = r;
    r.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.current.push(e.data);
    };
    r.start(250);

    // to'lqin chizig'i — ovoz balandligi
    let analyser: AnalyserNode | null = null;
    try {
      const ctx = new AudioContext();
      audio.current = ctx;
      analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(analyser);
    } catch {
      analyser = null;
    }
    const buf = new Uint8Array(512);
    tick.current = setInterval(() => {
      let level = 0;
      if (analyser) {
        analyser.getByteTimeDomainData(buf);
        let sum = 0;
        for (const v of buf) sum += ((v - 128) / 128) ** 2;
        level = Math.min(1, Math.sqrt(sum / buf.length) * 4);
      }
      setLevels((l) => [...l.slice(1), level]);
      const sec = Math.floor((Date.now() - startedAt.current) / 1000);
      setSeconds(sec);
      // vaqt tugadi — ■ bosilgandek: matn maydonda qoladi
      if (sec >= DICTATION_MAX_SECONDS) void stopRef.current().then((v) => v && autoRef.current?.(v));
    }, 90);

    void connect(stream);
  };

  /**
   * Yakuniy matn: yozib olingan ovoz → /api/voice (gpt-transcribe — aniqroq, o'zbekchani yaxshi taniydi). Jonli matn —
   * gapirayotganda ko'rinib turishi va zaxira (bu yo'l ishlamasa). Xato — faqat jonli matn ham bo'lmasa aytiladi.
   */
  const batch = async (blob: Blob): Promise<{ text: string; code: string }> => {
    const form = new FormData();
    form.set("file", blob, "voice");
    form.set("locale", locale);
    try {
      const res = await fetch("/api/voice", { method: "POST", body: form });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; text?: string; error?: string } | null;
      if (data?.ok && data.text) return { text: data.text, code: "" };
      return { text: "", code: data?.error ?? "failed" };
    } catch {
      return { text: "", code: "failed" };
    }
  };

  /** To'xtatish: yakuniy matn (bo'sh — hech narsa tushunilmadi yoki juda qisqa) */
  const stop = (): Promise<string> => {
    if (stopping.current) return stopping.current;
    if (!running.current) return Promise.resolve("");
    running.current = false;
    setPhase("finishing");
    if (tick.current) clearInterval(tick.current);
    tick.current = null;
    const took = (Date.now() - startedAt.current) / 1000;
    const my = gen.current;

    stopping.current = (async () => {
      // yozuvning oxirgi bo'lagi
      const r = recorder.current;
      const recorded = new Promise<Blob>((resolve) => {
        if (!r || r.state === "inactive") return resolve(new Blob(chunks.current, { type: mime?.split(";")[0] }));
        r.onstop = () => resolve(new Blob(chunks.current, { type: mime?.split(";")[0] }));
        r.stop();
      });
      // jonli: aytilganini yakunlash (zaxira matn uchun; yakuniy — aniqroq yo'ldan)
      const channel = dc.current;
      if (channel && channel.readyState === "open" && !live.current.failed) {
        try {
          channel.send(JSON.stringify({ type: "input_audio_buffer.commit" }));
        } catch {
          // ulanish uzilgan
        }
      }
      const blob = await recorded;
      if (gen.current !== my) return "";
      const short = took < 0.6 || blob.size < 500;
      // aniq matn so'raladi; shu orada jonli yakuniy matn ham kelib qolishi mumkin (zaxira uchun)
      const accurate = short ? Promise.resolve({ text: "", code: "short" }) : batch(blob);
      for (let i = 0; i < 15 && channel && !liveDone(live.current) && !live.current.failed; i++) await sleep(100);
      const shown = liveText(live.current);
      cleanup();
      const got = await accurate;
      const final = got.text || shown;
      if (!final) {
        if (got.code === "short") toast.info(t("easy.voice.short"));
        else toast.error(t(got.code === "empty" ? "easy.voice.empty" : got.code === "rate_limited" ? "easy.voice.limited" : "easy.voice.failed"));
      }
      if (gen.current !== my) return "";
      setText(final);
      setPhase("idle");
      stopping.current = null;
      return final;
    })();
    return stopping.current;
  };
  useEffect(() => {
    stopRef.current = stop;
  });

  /** ✕ — bekor: hech narsa yuborilmaydi */
  const cancel = () => {
    gen.current++;
    cleanup();
    stopping.current = null;
    live.current = EMPTY_LIVE;
    setText("");
    setPhase("idle");
  };

  return { supported: !!mime, phase, text, levels, seconds, start, stop, cancel };
}

export type Dictation = ReturnType<typeof useDictation>;
