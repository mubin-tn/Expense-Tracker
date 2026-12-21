"use client";

import { useState } from "react";
import SettingsFab from "../components/SettingsFab";
import { hijriLabel, type FastDay } from "../lib/fasting";
import { COUNTRIES, countryOf, DEFAULT_LOCATION, savePrayerLocation, sameLocation, type PrayerLocation } from "../lib/prayerLocation";

const OTHER = "__other";
const signed = (days: number) => (days === 0 ? "Same as Saudi Arabia" : `Saudi ${days > 0 ? "+" : "−"}${Math.abs(days)} day${Math.abs(days) > 1 ? "s" : ""}`);

/**
 * The prayer page's ⚙ settings: the country and city the times are for, and
 * how the Hijri date here differs from Saudi Arabia's.
 */
export default function PrayerSettings({ location, hijri, todayHijri }: {
  location: PrayerLocation;
  hijri: { offset: number; defaultOffset: number; setOffset: (value: number) => void; failed: boolean };
  todayHijri?: FastDay;
}) {
  const country = countryOf(location.country);
  const listed = country.cities.some((city) => city.toLowerCase() === location.city.toLowerCase());
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const showOther = typing || !listed;

  const applyCity = (city: string) => {
    const name = city.trim();
    if (name) savePrayerLocation({ country: location.country, city: name });
  };

  return (
    <SettingsFab title="Prayer settings" active={!sameLocation(location, DEFAULT_LOCATION) || hijri.offset !== hijri.defaultOffset}>
      <label>
        Country
        <select
          value={location.country}
          onChange={(e) => {
            setTyping(false);
            savePrayerLocation({ country: e.target.value, city: countryOf(e.target.value).cities[0] });
          }}
        >
          {COUNTRIES.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
        </select>
      </label>
      <label>
        City
        <select
          value={showOther ? OTHER : country.cities.find((city) => city.toLowerCase() === location.city.toLowerCase())}
          onChange={(e) => {
            if (e.target.value === OTHER) {
              setTyping(true);
              setDraft("");
              return;
            }
            setTyping(false);
            applyCity(e.target.value);
          }}
        >
          {country.cities.map((city) => <option key={city} value={city}>{city}</option>)}
          <option value={OTHER}>{listed ? "Other city…" : `Other: ${location.city}`}</option>
        </select>
      </label>
      {showOther && (
        <form
          className="prayerOtherCity"
          onSubmit={(e) => {
            e.preventDefault();
            applyCity(draft);
            setTyping(false);
          }}
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={listed ? `A city in ${country.name}` : location.city}
            aria-label={`City in ${country.name}`}
            autoFocus={typing}
          />
          <button type="submit" className="secondaryButton" disabled={!draft.trim()}>Use</button>
        </form>
      )}
      {hijri.failed && <p className="prayerSettingsError">Couldn&apos;t load times for {location.city}. Check the spelling or the connection.</p>}
      <label>
        Hijri date
        <select value={hijri.offset} onChange={(e) => hijri.setOffset(Number(e.target.value))}>
          {[-2, -1, 0, 1, 2].map((days) => (
            <option key={days} value={days}>{signed(days)}{days === hijri.defaultOffset ? ` (usual in ${country.name})` : ""}</option>
          ))}
        </select>
      </label>
      {todayHijri && <p className="prayerSettingsNote">Today here: ☾ {hijriLabel(todayHijri.hijri)}. Change it if the moon was sighted a day earlier or later.</p>}
    </SettingsFab>
  );
}
