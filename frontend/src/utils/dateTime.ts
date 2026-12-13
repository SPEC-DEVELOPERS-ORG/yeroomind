export function timeFormatter(language: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(language, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function dateFormatter(language: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(language, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}
