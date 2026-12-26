import { expect, test } from "vitest";
import { componentKeywords, pluginKeywords } from "./keywords.ts";

test("plugin keywords are a union in lower case without repeats", () => {
  expect(pluginKeywords(["React", "zod"], ["zod", "testing"])).toEqual(["react", "zod", "testing"]);
  expect(pluginKeywords(undefined, undefined)).toEqual([]);
});

test("a component gets only the plugin keywords it mentions", () => {
  expect(componentKeywords(["react", "postgresql"], "Rules for React components.", undefined)).toEqual(["react"]);
});

test("case, dots and hyphens do not matter", () => {
  const text = "Next.js best practices for PostgreSQL-specific schemas";
  expect(componentKeywords(["nextjs", "best-practices", "postgresql"], text, undefined)).toEqual([
    "nextjs",
    "best-practices",
    "postgresql",
  ]);
});

test("a keyword must match whole words", () => {
  expect(componentKeywords(["react"], "A reactive stream", undefined)).toEqual([]);
});

test("tags can be a comma-separated string or a list", () => {
  expect(componentKeywords([], "", "Fastify, api")).toEqual(["fastify", "api"]);
  expect(componentKeywords(["api"], "An API", ["api", "http"])).toEqual(["api", "http"]);
});
