export const categories = [
  ["profile", "You and Bowl", "local profile account"],
  ["passwords", "Autofill and passwords", "credentials"],
  [
    "privacy",
    "Privacy and security",
    "browser identity user-agent compatibility history cookies clipboard notifications camera permissions cache storage site popup",
  ],
  ["performance", "Performance", "memory cpu metrics sampling"],
  [
    "appearance",
    "Appearance",
    "theme light dark system home bookmarks bar shortcuts",
  ],
  ["search", "Search engine", "default provider yandex google duckduckgo bing"],
  ["default", "Default browser", "linux desktop"],
  ["startup", "On startup", "restore session tabs homepage"],
  ["languages", "Languages", "spelling translation"],
  ["downloads", "Downloads", "location save files"],
  ["accessibility", "Accessibility", "zoom contrast motion keyboard shortcuts"],
  ["system", "System", "electron sandbox updates"],
  [
    "developer",
    "Developer tools",
    "trust project workspace dock layout inspector preset",
  ],
  ["terminal", "Terminal", "shell placement size font"],
  ["automation", "Automation", "pairing clients api server"],
  ["extensions", "Extensions", "manager installation permissions"],
  ["reset", "Reset settings", "restore defaults"],
  ["about", "About Bowl", "version license chromium help"],
] as const;
export type Section = (typeof categories)[number][0];
export function section(value: string): Section {
  return categories.find(([key]) => key === value)?.[0] ?? "profile";
}
