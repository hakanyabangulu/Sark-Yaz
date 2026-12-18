import { z } from "zod";
import { LEVELS, SONG_LANGUAGE_IDS } from "@/types";

export const songLanguageSchema = z.enum(SONG_LANGUAGE_IDS);
export const levelSchema = z.enum(LEVELS);

export const lyricLineSchema = z.object({
  time: z.number(),
  text: z.string(),
});

export const songSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  artist: z.string().min(1),
  level: levelSchema,
  file: z.string(),
  duration: z.number().positive(),
  youtubeId: z.string().min(1).optional(),
  source: z.enum(["catalog", "youtube"]).optional(),
  thumbnail: z.string().optional(),
  language: songLanguageSchema.optional(),
});

export const songCatalogSchema = z.array(songSchema);

export const youtubeSearchSongSchema = songSchema.extend({
  source: z.literal("youtube"),
  youtubeId: z.string().min(1),
});

export const youtubeSearchResponseSchema = z.object({
  results: z.array(youtubeSearchSongSchema),
  counts: z.object({
    A1: z.number(),
    A2: z.number(),
    B1: z.number(),
    B2: z.number(),
    C1: z.number(),
  }),
});

export const errorResponseSchema = z.object({
  error: z.string(),
});

export const lyricsResponseSchema = z.object({
  lyrics: z.array(lyricLineSchema),
  synced: z.boolean().optional(),
  source: z.enum(["lrclib", "youtube"]).optional(),
});
