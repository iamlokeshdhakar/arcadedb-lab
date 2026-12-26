"use client";

import { useSyncExternalStore } from "react";
import { readSetting, settings, type SettingName, type SettingValue } from "./settings";

const changed = "lab:setting";

/** Another tab changed a choice, so this one follows. */
function follow({ key, newValue }: StorageEvent) {
  for (const name of Object.keys(settings) as SettingName[])
    if (settings[name].key === key) document.documentElement.dataset[name] = readSetting(name, newValue);
}

function subscribe(listener: () => void) {
  const other = (event: StorageEvent) => {
    follow(event);
    listener();
  };
  window.addEventListener(changed, listener);
  window.addEventListener("storage", other);
  return () => {
    window.removeEventListener(changed, listener);
    window.removeEventListener("storage", other);
  };
}

export function useSetting<Name extends SettingName>(name: Name): SettingValue<Name> {
  return useSyncExternalStore(
    subscribe,
    () => readSetting(name, document.documentElement.dataset[name]),
    () => readSetting(name, null),
  );
}

export function setSetting<Name extends SettingName>(name: Name, value: SettingValue<Name>) {
  document.documentElement.dataset[name] = value;
  try {
    localStorage.setItem(settings[name].key, value);
  } catch {
    // Without storage the choice holds until the page is closed.
  }
  window.dispatchEvent(new Event(changed));
}
