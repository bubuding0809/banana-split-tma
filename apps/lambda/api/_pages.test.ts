import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createPagesRouter } from "./_pages.js";

const app = express().use(createPagesRouter("https://banana.test"));

describe("public pages", () => {
  it.each(["/privacy", "/support", "/docs/claude"])(
    "%s opens",
    async (path) => {
      const res = await request(app).get(path);
      expect(res.status).toBe(200);
      expect(res.type).toBe("text/html");
    }
  );

  it.each(["/privacy", "/support"])("%s shows the email", async (path) => {
    const res = await request(app).get(path);
    expect(res.text).toContain("mailto:bananasplitzsg@gmail.com");
  });

  it("shows the link to paste into Claude", async () => {
    const res = await request(app).get("/docs/claude");
    expect(res.text).toContain("https://banana.test/mcp");
    expect(res.text).toContain("https://claude.ai/directory/banana-splitz");
  });
});
