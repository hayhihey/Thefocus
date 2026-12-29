import React, { useEffect, useMemo, useState } from 'react';
import { AlarmClock, CheckCircle2, Circle, Compass, Moon, Plane, Volume2 } from 'lucide-react';
import type { AdhanVoiceProfile, PrayerSettings } from '../types';
import {
  ADHAN_VOICE_PROFILES,
  calculateQiblaDirection,
  getHijriDateInfo,
  POST_SALAH_ADHKAR,
} from '../utils/islamicSuite';
import { playAdhanProfile } from '../utils/soundscapes';

interface QiblaHijriPanelProps {
  prayerSettings: PrayerSettings;
  adhkarChecked: Record<string, boolean>;
  fajrChallengeEnabled: boolean;
  onUpdatePrayerSettings: (next: PrayerSettings) => void;
  onToggleAdhkar: (id: string) => void;
  onToggleFajrChallenge: (enabled: boolean) => void;
}

export const QiblaHijriPanel: React.FC<QiblaHijriPanelProps> = ({
  prayerSettings,
  adhkarChecked,
  fajrChallengeEnabled,
  onUpdatePrayerSettings,
  onToggleAdhkar,
  onToggleFajrChallenge,
}) => {
  const [deviceHeading, setDeviceHeading] = useState<number | null>(null);
  const [sensorActive, setSensorActive] = useState(false);
  const [showFajrChallenge, setShowFajrChallenge] = useState(false);
  const [challengeInput, setChallengeInput] = useState('');
  const [challengeSolved, setChallengeSolved] = useState(false);

  const qibla = useMemo(
    () => calculateQiblaDirection(prayerSettings.latitude, prayerSettings.longitude),
    [prayerSettings.latitude, prayerSettings.longitude]
  );

  const hijri = useMemo(
    () => getHijriDateInfo(new Date(), prayerSettings.ianaTimeZone),
    [prayerSettings.ianaTimeZone]
  );

  useEffect(() => {
    if (!sensorActive) return;
    const onOrient = (e: DeviceOrientationEvent) => {
      const webkit = (e as unknown as { webkitCompassHeading?: number }).webkitCompassHeading;
      if (typeof webkit === 'number') {
        setDeviceHeading(Math.round(webkit));
      } else if (typeof e.alpha === 'number') {
        setDeviceHeading(Math.round((360 - e.alpha) % 360));
      }
    };
    window.addEventListener('deviceorientation', onOrient);
    return () => window.removeEventListener('deviceorientation', onOrient);
  }, [sensorActive]);

  const needleRotation =
    deviceHeading !== null ? (qibla.bearingDegrees - deviceHeading + 360) % 360 : qibla.bearingDegrees;

  return (
    <div className="space-y-6">
      {/* Row 1: Qibla Compass (#1) + Hijri Calendar & Spiritual Modes (#2, #3, #5, #6, #8) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
                <Compass className="h-4 w-4 text-[#E5A93C]" />
                Qibla Compass · {prayerSettings.cityName}
              </h3>
              <p className="mt-1 text-xs text-[#8C9BB5]">
                Great-circle bearing to Kaaba, Makkah: <span className="font-mono-tabular text-[#E5A93C]">{qibla.bearingDegrees}° {qibla.compassLabel}</span> · {qibla.distanceKm.toLocaleString()} km
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSensorActive((s) => !s)}
              className="rounded-lg border border-[#2A354D] bg-[#171D2B] px-3 py-1.5 text-[11px] font-medium text-[#CBD5E1] hover:border-[#E5A93C]/60"
            >
              {sensorActive ? 'Live Sensor On' : 'Enable Live Sensor'}
            </button>
          </div>

          <div className="mt-5 flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:justify-around">
            <svg viewBox="0 0 180 180" className="h-40 w-40 shrink-0" aria-label={`Qibla compass pointing ${qibla.bearingDegrees} degrees`}>
              <circle cx="90" cy="90" r="80" fill="#0B0E14" stroke="#232B3D" strokeWidth="2" />
              <circle cx="90" cy="90" r="64" fill="none" stroke="#1E2636" strokeDasharray="3 4" />
              <text x="90" y="22" textAnchor="middle" fill="#8C9BB5" fontSize="10" fontWeight="600">N</text>
              <text x="160" y="94" textAnchor="middle" fill="#8C9BB5" fontSize="10">E</text>
              <text x="90" y="168" textAnchor="middle" fill="#8C9BB5" fontSize="10">S</text>
              <text x="20" y="94" textAnchor="middle" fill="#8C9BB5" fontSize="10">W</text>
              <g transform={`rotate(${needleRotation} 90 90)`}>
                <polygon points="90,26 98,90 90,82 82,90" fill="#E5A93C" />
                <polygon points="90,152 95,90 90,96 85,90" fill="#334155" />
                <circle cx="90" cy="90" r="6" fill="#F8FAFC" />
              </g>
            </svg>

            <div className="space-y-2 text-xs text-[#9AA8C1] max-w-xs">
              <p className="font-medium text-[#E6ECF5]">
                {deviceHeading !== null
                  ? `Device heading: ${deviceHeading}° · Rotate phone until amber arrow points straight up.`
                  : `Point the top of your device to ${qibla.bearingDegrees}° (${qibla.compassLabel}) from True North.`}
              </p>
              <p className="text-[11px] text-[#7D8CA8]">
                Coordinates: {prayerSettings.latitude.toFixed(3)}°, {prayerSettings.longitude.toFixed(3)}°
              </p>
            </div>
          </div>
        </section>

        {/* Hijri Calendar + Ramadan / Jumu'ah / Travel Qasr / Jama'ah Modes */}
        <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
                <Moon className="h-4 w-4 text-[#E5A93C]" />
                Hijri Calendar & Adaptive Salah Modes
              </h3>
              <p className="font-mono-tabular mt-1 text-xs text-[#E5A93C]">
                {hijri.formatted} {hijri.isWhiteDay ? '· White Day Sunnah Fast' : ''}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <button
              type="button"
              aria-pressed={Boolean(prayerSettings.ramadanMode)}
              onClick={() =>
                onUpdatePrayerSettings({ ...prayerSettings, ramadanMode: !prayerSettings.ramadanMode })
              }
              className={`rounded-lg border px-3 py-2 text-left text-xs ${
                prayerSettings.ramadanMode
                  ? 'border-[#E5A93C] bg-[#E5A93C]/12 text-[#F5CB74]'
                  : 'border-[#232B3D] bg-[#0B0E14] text-[#CBD5E1]'
              }`}
            >
              <p className="font-semibold">Ramadan Mode</p>
              <p className="mt-0.5 text-[10px] text-[#8C9BB5]">Anchors Suhoor & Tarawih</p>
            </button>

            <button
              type="button"
              aria-pressed={Boolean(prayerSettings.jumuahMode)}
              onClick={() =>
                onUpdatePrayerSettings({ ...prayerSettings, jumuahMode: !prayerSettings.jumuahMode })
              }
              className={`rounded-lg border px-3 py-2 text-left text-xs ${
                prayerSettings.jumuahMode
                  ? 'border-[#E5A93C] bg-[#E5A93C]/12 text-[#F5CB74]'
                  : 'border-[#232B3D] bg-[#0B0E14] text-[#CBD5E1]'
              }`}
            >
              <p className="font-semibold">Jumu’ah Template</p>
              <p className="mt-0.5 text-[10px] text-[#8C9BB5]">Khutbah + Al-Kahf window</p>
            </button>

            <button
              type="button"
              aria-pressed={Boolean(prayerSettings.travelQasrMode)}
              onClick={() =>
                onUpdatePrayerSettings({ ...prayerSettings, travelQasrMode: !prayerSettings.travelQasrMode })
              }
              className={`rounded-lg border px-3 py-2 text-left text-xs ${
                prayerSettings.travelQasrMode
                  ? 'border-[#38BDF8] bg-[#38BDF8]/12 text-[#7DD3FC]'
                  : 'border-[#232B3D] bg-[#0B0E14] text-[#CBD5E1]'
              }`}
            >
              <p className="flex items-center gap-1 font-semibold">
                <Plane className="h-3 w-3" /> Travel / Qasr
              </p>
              <p className="mt-0.5 text-[10px] text-[#8C9BB5]">Shortened prayer buffers</p>
            </button>
          </div>

          {/* #5 Jama'ah Iqamah Offset + #4 Regional Adhan Voice Library */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="jamaah-offset" className="block text-[11px] font-medium text-[#CBD5E1]">
                Jama’ah / Masjid Commute Offset (min)
              </label>
              <input
                id="jamaah-offset"
                type="number"
                min={0}
                max={30}
                value={prayerSettings.jamaahOffsetMinutes ?? 0}
                onChange={(e) =>
                  onUpdatePrayerSettings({
                    ...prayerSettings,
                    jamaahOffsetMinutes: Math.max(0, Math.min(30, Number(e.target.value) || 0)),
                  })
                }
                className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-1.5 text-xs text-[#F8FAFC]"
              />
            </div>

            <div>
              <label htmlFor="adhan-voice-profile" className="block text-[11px] font-medium text-[#CBD5E1]">
                Regional Adhan Audio Profile
              </label>
              <div className="mt-1 flex gap-1.5">
                <select
                  id="adhan-voice-profile"
                  value={prayerSettings.adhanVoiceProfile ?? 'makkah'}
                  onChange={(e) =>
                    onUpdatePrayerSettings({
                      ...prayerSettings,
                      adhanVoiceProfile: e.target.value as AdhanVoiceProfile,
                    })
                  }
                  className="min-w-0 flex-1 rounded-lg border border-[#232B3D] bg-[#0B0E14] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
                >
                  {ADHAN_VOICE_PROFILES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  aria-label="Preview Adhan voice profile"
                  onClick={() => playAdhanProfile(prayerSettings.adhanVoiceProfile ?? 'makkah')}
                  className="rounded-lg border border-[#E5A93C]/45 bg-[#E5A93C]/12 px-2.5 py-1.5 text-xs text-[#F5CB74] hover:bg-[#E5A93C]/22"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-1.5 border-t border-[#1E2636] pt-3">
            {hijri.upcomingMilestones.map((m) => (
              <p key={m.name} className="text-[11px] text-[#8C9BB5]">
                <span className="font-medium text-[#CBD5E1]">{m.name}:</span> {m.note}
              </p>
            ))}
          </div>
        </section>
      </div>

      {/* Row 2: Post-Salah Adhkar & Sunnah Tracker (#7) + Adaptive Fajr Wake-Up Challenge (#11) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-5">
          <h3 className="text-sm font-semibold text-[#F8FAFC]">Post-Salah Adhkar & Sunnah Buffer Checklist</h3>
          <p className="mt-0.5 text-xs text-[#8C9BB5]">
            Complete inside your +{prayerSettings.postBufferMinutes}m post-Salah buffer before resuming work.
          </p>
          <ul className="mt-3 space-y-2">
            {POST_SALAH_ADHKAR.map((item) => {
              const done = Boolean(adhkarChecked[item.id]);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onToggleAdhkar(item.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left ${
                      done ? 'border-[#22C55E]/35 bg-[#22C55E]/8' : 'border-[#1E2636] bg-[#0B0E14]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {done ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22C55E]" />
                      ) : (
                        <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#4B5873]" />
                      )}
                      <div>
                        <p className={`text-xs font-medium ${done ? 'text-[#86EFAC] line-through' : 'text-[#E6ECF5]'}`}>
                          {item.title}
                        </p>
                        <p className="text-[11px] text-[#7D8CA8]">{item.virtue}</p>
                      </div>
                    </div>
                    <span className="font-arabic text-sm text-[#E5A93C]" dir="rtl">
                      {item.arabic}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
                <AlarmClock className="h-4 w-4 text-[#E5A93C]" />
                Adaptive Fajr Wake-Up Challenge Alarm
              </h3>
              <p className="mt-1 text-xs text-[#8C9BB5]">
                Requires solving a quick cognitive/flashcard check to silence the Fajr wake-up alarm so you never oversleep.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onToggleFajrChallenge(!fajrChallengeEnabled)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                fajrChallengeEnabled
                  ? 'border-[#22C55E]/40 bg-[#22C55E]/12 text-[#86EFAC]'
                  : 'border-[#232B3D] bg-[#0B0E14] text-[#9AA8C1]'
              }`}
            >
              {fajrChallengeEnabled ? 'Armed' : 'Disabled'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowFajrChallenge((v) => !v);
              setChallengeSolved(false);
              setChallengeInput('');
            }}
            className="rounded-lg border border-[#E5A93C]/45 bg-[#E5A93C]/12 px-3.5 py-2 text-xs font-semibold text-[#F5CB74] hover:bg-[#E5A93C]/22"
          >
            {showFajrChallenge ? 'Hide Wake-Up Challenge Preview' : 'Test Fajr Dismissal Challenge'}
          </button>

          {showFajrChallenge && (
            <div className="rounded-lg border border-[#E5A93C]/35 bg-[#0B0E14] p-4 space-y-3">
              <p className="text-xs font-semibold text-[#F8FAFC]">
                Fajr Wake-Up Gate: Solve to silence alarm — What is <span className="font-mono-tabular text-[#E5A93C]">17 × 4 + 9</span>?
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  aria-label="Fajr wake-up challenge answer"
                  value={challengeInput}
                  onChange={(e) => setChallengeInput(e.target.value)}
                  placeholder="Enter number..."
                  className="font-mono-tabular flex-1 rounded-lg border border-[#232B3D] bg-[#121722] px-3 py-2 text-xs text-[#F8FAFC]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (challengeInput.trim() === '77') {
                      setChallengeSolved(true);
                    }
                  }}
                  className="rounded-lg bg-[#E5A93C] px-3.5 py-2 text-xs font-semibold text-[#0B0E14]"
                >
                  Dismiss Alarm
                </button>
              </div>
              {challengeSolved && (
                <p className="text-xs font-medium text-[#22C55E]">
                  Verified (77). Fajr alarm dismissed — BarakAllahu feek, morning barakah window started!
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
