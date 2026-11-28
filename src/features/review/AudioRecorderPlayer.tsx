import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import { formatDuration } from '../../lib/dates';
import { alfiyaStore } from '../../lib/indexedDb';

interface AudioRecorderPlayerProps {
  audioBlobKey: string | null;
  readOnly?: boolean;
  onAudioChanged?: (newKey: string | null, durationSec: number | null) => void;
}

const SPEEDS = [0.75, 1, 1.25] as const;

export const AudioRecorderPlayer: React.FC<AudioRecorderPlayerProps> = ({
  audioBlobKey,
  readOnly = false,
  onAudioChanged,
}) => {
  const { t } = useI18n();
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [recording, setRecording] = useState(false);
  const [recordingElapsed, setRecordingElapsed] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    async function load() {
      if (!audioBlobKey) {
        setAudioUrl(null);
        setCurrentTime(0);
        setDuration(0);
        setPlaying(false);
        return;
      }
      const record = await alfiyaStore.getAudioBlob(audioBlobKey);
      if (!active) return;
      if (record) {
        createdUrl = URL.createObjectURL(record.blob);
        setAudioUrl(createdUrl);
        if (record.durationSec > 0) setDuration(record.durationSec);
      } else {
        setAudioUrl(null);
      }
    }

    void load();

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [audioBlobKey]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed, audioUrl]);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play();
      setPlaying(true);
    } else {
      el.pause();
      setPlaying(false);
    }
  };

  const seekBy = (deltaSec: number) => {
    const el = audioRef.current;
    if (!el) return;
    const maxTime = Number.isFinite(el.duration) ? el.duration : duration;
    el.currentTime = Math.max(0, Math.min(maxTime || 0, el.currentTime + deltaSec));
    setCurrentTime(el.currentTime);
  };

  const startRecording = async () => {
    setMicError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicError(t.review.micDenied);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      const startedAt = Date.now();

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setRecording(false);
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        const elapsedSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
        const saved = await alfiyaStore.saveAudioBlob(blob, elapsedSec);
        onAudioChanged?.(saved.key, elapsedSec);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecordingElapsed(0);
      timerRef.current = window.setInterval(() => {
        setRecordingElapsed((prev) => prev + 1);
      }, 1000);
    } catch {
      setMicError(t.review.micDenied);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleUploadAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const tempUrl = URL.createObjectURL(file);
    const probe = new Audio(tempUrl);
    const detectedDuration = await new Promise<number>((resolve) => {
      probe.onloadedmetadata = () => {
        const d = Number.isFinite(probe.duration) ? Math.round(probe.duration) : 0;
        URL.revokeObjectURL(tempUrl);
        resolve(d);
      };
      probe.onerror = () => {
        URL.revokeObjectURL(tempUrl);
        resolve(0);
      };
    });
    const saved = await alfiyaStore.saveAudioBlob(file, detectedDuration);
    onAudioChanged?.(saved.key, detectedDuration);
  };

  return (
    <div className="space-y-3">
      {audioUrl ? (
        <div className="rounded-2xl bg-[#F8F6F1] dark:bg-[#16101F] border border-[#E2D6F2] dark:border-[#392A56] p-3.5 space-y-3">
          <audio
            ref={audioRef}
            src={audioUrl}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => {
              if (Number.isFinite(e.currentTarget.duration)) {
                setDuration(e.currentTarget.duration);
              }
            }}
            onEnded={() => setPlaying(false)}
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? 'Pause' : 'Play'}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-[#6B4A8E] hover:bg-[#5A3B7A] text-white flex items-center justify-center transition cursor-pointer"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => seekBy(-5)}
              aria-label={t.review.back5s}
              className="min-h-[40px] px-2.5 rounded-xl border border-[#D9CBEB] dark:border-[#3E2E5E] text-xs font-medium text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.review.back5s}
            </button>

            <button
              type="button"
              onClick={() => seekBy(5)}
              aria-label={t.review.forward5s}
              className="min-h-[40px] px-2.5 rounded-xl border border-[#D9CBEB] dark:border-[#3E2E5E] text-xs font-medium text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] flex items-center gap-1 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              {t.review.forward5s}
            </button>

            <div className="flex-1 min-w-[140px] flex items-center gap-2">
              <span className="text-xs tabular-nums text-[#6B4A8E] dark:text-[#B79ADB] w-10 text-right">
                {formatDuration(currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={duration || 1}
                step={0.1}
                value={Math.min(currentTime, duration || 1)}
                aria-label="Seek audio"
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (audioRef.current) audioRef.current.currentTime = val;
                  setCurrentTime(val);
                }}
                className="flex-1 accent-[#6B4A8E] cursor-pointer"
              />
              <span className="text-xs tabular-nums text-[#6B4A8E] dark:text-[#B79ADB] w-10">
                {formatDuration(duration)}
              </span>
            </div>

            <div className="flex items-center rounded-xl bg-white dark:bg-[#211833] border border-[#D9CBEB] dark:border-[#3E2E5E] p-0.5">
              {SPEEDS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setSpeed(sp)}
                  className={`min-h-[34px] px-2 rounded-lg text-xs font-medium tabular-nums cursor-pointer ${
                    speed === sp
                      ? 'bg-[#6B4A8E] text-white'
                      : 'text-[#6B4A8E] dark:text-[#B79ADB]'
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        !readOnly && (
          <p className="text-xs text-[#6B4A8E] dark:text-[#B79ADB]">
            {t.review.noAudioAttached}
          </p>
        )
      )}

      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2">
          {!recording ? (
            <button
              type="button"
              onClick={() => void startRecording()}
              className="min-h-[44px] px-4 rounded-xl bg-[#EFE8F7] dark:bg-[#2E2147] hover:bg-[#E2D6F2] dark:hover:bg-[#3C2B5C] text-[#2D1146] dark:text-[#EDE7F6] text-sm font-medium flex items-center gap-2 cursor-pointer"
            >
              <Mic className="w-4 h-4 text-[#6B4A8E] dark:text-[#B79ADB]" />
              {audioUrl ? t.review.reRecord : t.review.recordAudio}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="min-h-[44px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
            >
              <Square className="w-4 h-4 fill-current" />
              {t.review.stopRecording} ({formatDuration(recordingElapsed)})
            </button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            onChange={(e) => void handleUploadAudio(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-4 rounded-xl border border-[#D9CBEB] dark:border-[#3E2E5E] text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] flex items-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4 text-[#6B4A8E] dark:text-[#B79ADB]" />
            {t.review.uploadAudio}
          </button>

          {audioBlobKey && (
            <button
              type="button"
              onClick={() => onAudioChanged?.(null, null)}
              className="min-h-[44px] px-3.5 rounded-xl border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 text-sm font-medium flex items-center gap-1.5 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              {t.review.removeAudio}
            </button>
          )}
        </div>
      )}

      {micError && (
        <p role="alert" className="text-xs text-red-600 dark:text-red-300">
          {micError}
        </p>
      )}
    </div>
  );
};
