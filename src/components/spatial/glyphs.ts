/**
 * Original glyphs for the toolbox (24 x 24, line style), drawn from what each tool's name means or what it does.
 * They are the fallback when there is no logo file for a tool in src/assets/tools/.
 * ink: strokes in the text colour · mark: accent strokes · fill: accent fills
 */
export interface Glyph {
  ink: string;
  mark: string;
  fill: string;
}

export const glyphs: Record<string, Glyph> = {
  // .NET: a platform, drawn as stacked layers
  dotnet: { ink: "M3.5 12 12 16.5 20.5 12M3.5 16 12 20.5 20.5 16", mark: "M12 3.5 3.5 8 12 12.5 20.5 8Z", fill: "" },
  // C#: the sharp sign
  csharp: { ink: "M10 4 8 20M16 4 14 20M5.5 9.5h14M4.5 14.5h14", mark: "", fill: "" },
  // TypeScript: a type tag
  typescript: { ink: "M3.5 5v5.8c0 .5.2 1 .6 1.4l8.2 8.2c.6.6 1.6.6 2.2 0l6.1-6.1c.6-.6.6-1.6 0-2.2L12.4 3.9c-.4-.4-.9-.6-1.4-.6H5.2c-.9 0-1.7.8-1.7 1.7zM6.2 7.3a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0", mark: "M10 12h5.5M12.75 12v5.5", fill: "" },
  // Angular: an angle
  angular: { ink: "M4 19.5h16M4 19.5 14.5 5", mark: "M10 19.5A6 6 0 0 0 7.5 14.6", fill: "" },
  // NestJS: a nest with two eggs
  nestjs: { ink: "M3.5 12.5h17c-.4 4.3-4 7.5-8.5 7.5s-8.1-3.2-8.5-7.5zM6.5 15.5h11M9 18h6", mark: "", fill: "M7.5 10a2 2.6 0 1 0 4 0a2 2.6 0 1 0 -4 0M12.5 10a2 2.6 0 1 0 4 0a2 2.6 0 1 0 -4 0" },
  // NodeJS: a node in a network
  nodejs: { ink: "M9.4 12a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0M12 9.4V6.2M9.8 13.3 6.5 15.3M14.2 13.3 17.5 15.3M10.4 4.6a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0M3.5 16.1a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0M17.3 16.1a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0", mark: "", fill: "M10.4 12a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0" },
  // Flutter: an app on a phone
  flutter: { ink: "M9.5 3h5a2.5 2.5 0 0 1 2.5 2.5v13a2.5 2.5 0 0 1 -2.5 2.5h-5a2.5 2.5 0 0 1 -2.5 -2.5v-13a2.5 2.5 0 0 1 2.5 -2.5zM10.5 5.6h3", mark: "M9.6 10h4.8M9.6 13h3", fill: "" },
  // Dart: a dart in a bullseye
  dart: { ink: "M3 13.5a7.5 7.5 0 1 0 15 0a7.5 7.5 0 1 0 -15 0M6.7 13.5a3.8 3.8 0 1 0 7.6 0a3.8 3.8 0 1 0 -7.6 0M10.5 13.5 20 4M16.5 4H20v3.5", mark: "", fill: "M9.1 13.5a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0 -2.8 0" },
  // Postgres: a database
  postgres: { ink: "M5 6v12c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6V6M5 12c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6", mark: "M5 6a7 2.6 0 1 0 14 0a7 2.6 0 1 0 -14 0", fill: "" },
  // MySQL: a table
  mysql: { ink: "M6 4.5h12a2.5 2.5 0 0 1 2.5 2.5v10a2.5 2.5 0 0 1 -2.5 2.5h-12a2.5 2.5 0 0 1 -2.5 -2.5v-10a2.5 2.5 0 0 1 2.5 -2.5zM3.5 9.5h17M9.5 9.5v10", mark: "", fill: "M12.8 12h4.4a1.3 1.3 0 0 1 1.3 1.3v0a1.3 1.3 0 0 1 -1.3 1.3h-4.4a1.3 1.3 0 0 1 -1.3 -1.3v0a1.3 1.3 0 0 1 1.3 -1.3z" },
  // Redis: data in memory, drawn as a chip
  redis: { ink: "M8 6h8a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2v-8a2 2 0 0 1 2 -2zM9.5 3v3M14.5 3v3M9.5 18v3M14.5 18v3M3 9.5h3M3 14.5h3M18 9.5h3M18 14.5h3", mark: "", fill: "M10.5 9.5h3a1 1 0 0 1 1 1v3a1 1 0 0 1 -1 1h-3a1 1 0 0 1 -1 -1v-3a1 1 0 0 1 1 -1z" },
  // Kafka: events in a stream
  kafka: { ink: "M3.5 7h11M3.5 12h14M3.5 17h9", mark: "M12.5 5 14.5 7 12.5 9M15.5 10 17.5 12 15.5 14M10.5 15 12.5 17 10.5 19", fill: "" },
  // AWS: an upload to the cloud
  aws: { ink: "M7.5 18.5h9.5a4 4 0 0 0 .6-7.95A5.75 5.75 0 0 0 6.6 9.2 4.65 4.65 0 0 0 7.5 18.5z", mark: "M12 16v-5M9.8 13.2 12 11l2.2 2.2", fill: "" },
  // Docker: a container on a crane hook
  docker: { ink: "M4.5 7.5h15a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1 -1.5 1.5h-15a1.5 1.5 0 0 1 -1.5 -1.5v-8a1.5 1.5 0 0 1 1.5 -1.5zM7 10v6M10.3 10v6M13.7 10v6M17 10v6", mark: "M12 7.5V4.5M9.5 4.5h5", fill: "" },
  // Firebase: data in sync
  firebase: { ink: "M19.5 11A7.5 7.5 0 0 0 6.2 6.8M4.5 13a7.5 7.5 0 0 0 13.3 4.2", mark: "M5.8 3.2V7h3.8M18.2 20.8V17h-3.8", fill: "" },
  // Stripe: a card and its stripe
  stripe: { ink: "M5.5 5.5h13a2.5 2.5 0 0 1 2.5 2.5v8a2.5 2.5 0 0 1 -2.5 2.5h-13a2.5 2.5 0 0 1 -2.5 -2.5v-8a2.5 2.5 0 0 1 2.5 -2.5zM7 15h4", mark: "", fill: "M3 8.6h18v2.6H3z" },
  // DataDog: a monitor's pulse
  datadog: { ink: "M3 12.5h4l2.5-6.5 4 13 2.5-6.5H20", mark: "", fill: "M19 12.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0" },
  // Claude: an assistant's reply
  claude: { ink: "M5 4.5h14a2 2 0 0 1 2 2V15a2 2 0 0 1-2 2h-7.5L7 20.5V17H5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z", mark: "M7.5 9h9M7.5 12.5h6", fill: "" },
  // Gemini: two voices in a conversation
  gemini: { ink: "M6 8h6a3 3 0 0 1 3 3v3a3 3 0 0 1 -3 3h-6a3 3 0 0 1 -3 -3v-3a3 3 0 0 1 3 -3zM6.5 17v2.8L9.3 17M10 8V6.5A2.5 2.5 0 0 1 12.5 4h6A2.5 2.5 0 0 1 21 6.5v4a2.5 2.5 0 0 1-2.5 2.5H15M18 13v2.6L15.4 13", mark: "", fill: "M5.6 12.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0M8 12.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0M10.4 12.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" },
};

/** A plain module mark for any tool without a glyph of its own. */
export const fallbackGlyph: Glyph = { ink: "M8 4h8a4 4 0 0 1 4 4v8a4 4 0 0 1 -4 4h-8a4 4 0 0 1 -4 -4v-8a4 4 0 0 1 4 -4z", mark: "", fill: "M10 12a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" };
