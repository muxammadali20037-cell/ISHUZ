"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Loader2, Mic, Square } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

/**
 * «Ovoz bilan yozish» (ega, 2026-12-16: "gapirsa matnga xatosiz tushunib yo'naltirib beradi — 3 tilda"). Bosiladi →
 * gapiradi → yana bosadi (yoki 30 soniyada o'zi to'xtaydi) → ovoz /api/voice'ga (OpenAI gpt-transcribe) → matn onText'ga:
 * ota komponent uni qidiruv yoki e'lon gapi sifatida yuboradi. Mikrofon faqat bosilganda va brauzer ruxsati bilan;
 * ovoz saqlanmaydi. Brauzer yozib ololmasa — tugma ko'rinmaydi.
 */
export type VoiceState = "idle" | "recording" | "busy";
export const VOICE_MAX_SECONDS = 30;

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

export function VoiceButton({
  onText,
  onState,
  disabled = false,
  className,
  attr,
}: {
  onText: (text: string) => void;
  /** holat (maydon ko'rsatmasini "Gapiring… 0:05" / "Tushunilmoqda…" ga almashtirish uchun) */
  onState?: (state: VoiceState, seconds: number) => void;
  disabled?: boolean;
  className?: string;
  /** testlar uchun joy nomi (data-voice=…) */
  attr?: string;
}) {
  const { t, locale } = useT();
  const mime = useSyncExternalStore(noopSubscribe, pickVoiceMime, () => null);
  const [state, setState] = useState<VoiceState>("idle");
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAt = useRef(0);
  const alive = useRef(true);
  const onTextRef = useRef(onText);
  const onStateRef = useRef(onState);
  useEffect(() => {
    onTextRef.current = onText;
    onStateRef.current = onState;
  }, [onText, onState]);

  const report = (s: VoiceState, sec = 0) => {
    setState(s);
    setSeconds(sec);
    onStateRef.current?.(s, sec);
  };

  const release = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  };

  // sahifadan chiqsa — mikrofon yopiladi, yozuv yuborilmaydi
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      const r = recorder.current;
      recorder.current = null;
      if (r && r.state !== "inactive") {
        r.onstop = null;
        r.stop();
      }
      release();
    };
  }, []);

  const send = async (blob: Blob) => {
    report("busy");
    const form = new FormData();
    form.set("file", blob, "voice");
    form.set("locale", locale);
    try {
      const res = await fetch("/api/voice", { method: "POST", body: form });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; text?: string; error?: string } | null;
      if (!alive.current) return;
      report("idle");
      if (data?.ok && data.text) return onTextRef.current(data.text);
      const code = data?.error ?? "failed";
      toast.error(t(code === "empty" ? "easy.voice.empty" : code === "rate_limited" ? "easy.voice.limited" : "easy.voice.failed"));
    } catch {
      if (!alive.current) return;
      report("idle");
      toast.error(t("easy.voice.failed"));
    }
  };

  const stop = () => {
    const r = recorder.current;
    if (r && r.state !== "inactive") r.stop();
  };

  const start = async () => {
    if (!mime || state !== "idle") return;
    chunks.current = [];
    let media: MediaStream;
    try {
      media = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      toast.error(t("easy.voice.denied"));
      return;
    }
    if (!alive.current) {
      media.getTracks().forEach((track) => track.stop());
      return;
    }
    stream.current = media;
    const r = new MediaRecorder(media, { mimeType: mime });
    recorder.current = r;
    r.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.current.push(e.data);
    };
    r.onstop = () => {
      const took = (Date.now() - startedAt.current) / 1000;
      release();
      recorder.current = null;
      const blob = new Blob(chunks.current, { type: mime.split(";")[0] });
      chunks.current = [];
      // juda qisqa (tasodifan bosilgan) — yuborilmaydi
      if (took < 0.6 || blob.size < 500) {
        report("idle");
        toast.info(t("easy.voice.short"));
        return;
      }
      void send(blob);
    };
    startedAt.current = Date.now();
    r.start(250);
    report("recording", 0);
    timer.current = setInterval(() => {
      const sec = Math.floor((Date.now() - startedAt.current) / 1000);
      setSeconds(sec);
      onStateRef.current?.("recording", sec);
      if (sec >= VOICE_MAX_SECONDS) stop();
    }, 250);
  };

  if (!mime) return null;
  const recording = state === "recording";
  const busy = state === "busy";
  return (
    <button
      type="button"
      onClick={recording ? stop : () => void start()}
      disabled={disabled || busy}
      aria-label={recording ? t("easy.voice.stop") : busy ? t("easy.voice.busy") : t("easy.voice.start")}
      aria-pressed={recording}
      className={cn(
        "press relative grid size-11 shrink-0 place-items-center rounded-full",
        recording ? "bg-destructive text-destructive-foreground" : "bg-primary-soft text-primary-ink hover:bg-primary-soft/80",
        busy && "opacity-80",
        className,
      )}
      data-voice={attr ?? ""}
      data-voice-state={state}
      data-voice-seconds={recording ? seconds : undefined}
    >
      {recording ? <span className="absolute inset-0 rounded-full bg-destructive/40 motion-safe:animate-ping" aria-hidden /> : null}
      {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : recording ? <Square className="relative size-4 fill-current" aria-hidden /> : <Mic className="size-5" aria-hidden />}
    </button>
  );
}

/** "0:07" */
export function voiceClock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
