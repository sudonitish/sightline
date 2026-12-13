// Adds the "Can AI read it?" data to public/samples/sample.json using the app's real analyzer.
// robots.txt is authored (robots.txt next to this file); llms.txt is absent; the bot probe is not run.
import { readFileSync, writeFileSync } from "node:fs";
import { analyzeAiPage, assessLlms, buildAiReadiness, parseRobotsTxt, robotsDecision } from "../../src/lib/aiReadiness.ts";

const dir = new URL("./", import.meta.url);
const samplePath = new URL("../../public/samples/sample.json", import.meta.url);
const sample = JSON.parse(readFileSync(samplePath, "utf8"));
const html = readFileSync(new URL("index.html", dir), "utf8");
const robots = readFileSync(new URL("robots.txt", dir), "utf8");

const page = analyzeAiPage(html, { rendered: sample.rendered, xRobotsTag: null, lastModified: null });
sample.aiReadiness = buildAiReadiness({
  page,
  robotsText: robots,
  path: "/",
  llms: assessLlms("http://brightcrumb.example/llms.txt", 404, "", null),
  probe: { checked: false, baseline: null, results: [] },
});
const parsed = parseRobotsTxt(robots);
sample.robotsTxt = {
  fetched: true,
  allowed: robotsDecision(parsed.groups, "googlebot", "/").allowed,
  sitemaps: parsed.sitemaps,
  sitemapCheck: null,
};
writeFileSync(samplePath, JSON.stringify(sample));
console.log(JSON.stringify({ bots: sample.aiReadiness.bots.map((b: any) => `${b.id}:${b.robots}`), content: sample.aiReadiness.content, entity: sample.aiReadiness.entity }, null, 1));
