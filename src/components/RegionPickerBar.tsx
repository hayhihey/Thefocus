import React, { useState } from 'react';
import { Globe, LocateFixed } from 'lucide-react';
import type { PrayerSettings } from '../types';
import {
  detectUserRegionPreset,
  findNearestCityByCoords,
  getRegionalClockParts,
  getUniqueCountries,
  REGION_CATALOG,
  type RegionalClockParts,
} from '../utils/regionTime';

interface RegionPickerBarProps {
  prayerSettings: PrayerSettings;
  regionalClock: RegionalClockParts;
  onSelectRegion: (next: PrayerSettings) => void;
}

export const RegionPickerBar: React.FC<RegionPickerBarProps> = ({
  prayerSettings,
  regionalClock,
  onSelectRegion,
}) => {
  const [detectStatus, setDetectStatus] = useState<string | null>(null);
  const countries = getUniqueCountries();

  const currentCountry =
    prayerSettings.countryName ||
    REGION_CATALOG.find((c) => c.city === prayerSettings.cityName)?.country ||
    'Nigeria';

  const citiesInCountry = REGION_CATALOG.filter((c) => c.country === currentCountry);

  const applyPreset = (presetId: string) => {
    const preset = REGION_CATALOG.find((c) => c.id === presetId);
    if (!preset) return;
    const clock = getRegionalClockParts(new Date(), preset.ianaTimeZone, 1);
    onSelectRegion({
      ...prayerSettings,
      countryName: preset.country,
      cityName: preset.city,
      ianaTimeZone: preset.ianaTimeZone,
      latitude: preset.latitude,
      longitude: preset.longitude,
      timezoneOffsetHours: clock.utcOffsetHours,
      method: preset.recommendedMethod,
    });
    setDetectStatus(null);
  };

  const handleCountryChange = (country: string) => {
    const firstCity = REGION_CATALOG.find((c) => c.country === country);
    if (firstCity) applyPreset(firstCity.id);
  };

  const handleAutoDetect = () => {
    setDetectStatus('Detecting your region...');
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const nearest = findNearestCityByCoords(pos.coords.latitude, pos.coords.longitude);
          const clock = getRegionalClockParts(new Date(), nearest.ianaTimeZone, 1);
          onSelectRegion({
            ...prayerSettings,
            countryName: nearest.country,
            cityName: nearest.city,
            ianaTimeZone: nearest.ianaTimeZone,
            latitude: Number(pos.coords.latitude.toFixed(4)),
            longitude: Number(pos.coords.longitude.toFixed(4)),
            timezoneOffsetHours: clock.utcOffsetHours,
            method: nearest.recommendedMethod,
          });
          setDetectStatus(`Synced via GPS to ${nearest.city}, ${nearest.country} (${clock.tzAbbr}).`);
        },
        () => {
          const preset = detectUserRegionPreset();
          applyPreset(preset.id);
          setDetectStatus(`Synced via device timezone to ${preset.city}, ${preset.country} (${preset.tzLabel}).`);
        },
        { timeout: 5000 }
      );
    } else {
      const preset = detectUserRegionPreset();
      applyPreset(preset.id);
      setDetectStatus(`Synced via device timezone to ${preset.city}, ${preset.country} (${preset.tzLabel}).`);
    }
  };

  const selectedCityObj =
    citiesInCountry.find((c) => c.city === prayerSettings.cityName) ?? citiesInCountry[0];

  const utcSign = regionalClock.utcOffsetHours >= 0 ? '+' : '';

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-[#232B3D] bg-[#121722] px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex items-start gap-3">
        <Globe className="mt-0.5 h-4 w-4 shrink-0 text-[#E5A93C]" />
        <div>
          <p className="text-xs font-medium text-[#8C9BB5]">
            Active Region & Local Time · {regionalClock.formattedDate}
          </p>
          <p className="mt-0.5 text-sm font-semibold text-[#F8FAFC]">
            {prayerSettings.cityName}, {currentCountry}{' '}
            <span className="font-mono-tabular font-normal text-[#E5A93C]">
              · {regionalClock.formattedTimeWithSeconds} {regionalClock.tzAbbr} (UTC{utcSign}
              {regionalClock.utcOffsetHours})
            </span>
          </p>
          {detectStatus && <p className="mt-0.5 text-xs text-[#38BDF8]">{detectStatus}</p>}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <label htmlFor="region-country-select" className="sr-only">
          Select Country or Region
        </label>
        <select
          id="region-country-select"
          value={currentCountry}
          onChange={(e) => handleCountryChange(e.target.value)}
          className="rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-xs font-medium text-[#F8FAFC] focus:border-[#E5A93C] focus:outline-none"
        >
          {countries.map((country) => (
            <option key={country} value={country}>
              {country}
            </option>
          ))}
        </select>

        <label htmlFor="region-city-select" className="sr-only">
          Select City
        </label>
        <select
          id="region-city-select"
          value={selectedCityObj?.id ?? ''}
          onChange={(e) => applyPreset(e.target.value)}
          className="rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-xs font-medium text-[#F8FAFC] focus:border-[#E5A93C] focus:outline-none"
        >
          {citiesInCountry.map((c) => (
            <option key={c.id} value={c.id}>
              {c.city} ({c.tzLabel})
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={handleAutoDetect}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3 py-2 text-xs font-medium text-[#E6ECF5] transition-colors hover:border-[#E5A93C]/50 hover:bg-[#1E273B] whitespace-nowrap shrink-0"
        >
          <LocateFixed className="h-3.5 w-3.5 text-[#38BDF8]" />
          Auto-Detect Region
        </button>
      </div>
    </div>
  );
};
