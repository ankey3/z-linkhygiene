import { NextResponse } from "next/server";

function isPublicHttpUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      !host.includes(".") ||
      host === "localhost" ||
      host === "0.0.0.0" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host === "[::1]"
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function runClaude(apiKey, systemPrompt, userPrompt) {
  const msgs = [{ role: "user", content: userPrompt }];
  for (let i = 0; i < 6; i++) {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 4096,
        system: systemPrompt,
        tools: [{ type: "web_search_20250305", name: "web_search" }],
        messages: msgs,
      }),
    });

    if (!res.ok) {
      const e = await res.json().catch(() => ({}));
      throw new Error(e.error?.message || `Anthropic HTTP ${res.status}`);
    }

    const data = await res.json();
    const texts = (data.content || []).filter((b) => b.type === "text").map((b) => b.text);

    if (data.stop_reason === "end_turn" && texts.length > 0) {
      const raw = texts.join("");
      const start = raw.indexOf("{");
      const end = raw.lastIndexOf("}");
      if (start >= 0 && end > start) {
        return JSON.parse(raw.slice(start, end + 1));
      }
      throw new Error("Invalid JSON returned from AI");
    }

    if (data.stop_reason === "tool_use") {
      msgs.push({ role: "assistant", content: data.content });
      const toolUses = (data.content || []).filter((b) => b.type === "tool_use");
      msgs.push({
        role: "user",
        content: toolUses.map((b) => ({
          type: "tool_result",
          tool_use_id: b.id,
          content: "Search executed.",
        })),
      });
      continue;
    }
    break;
  }
  throw new Error("Audit did not complete");
}

export async function POST(request) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "ANTHROPIC_API_KEY is not configured" }, { status: 503 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { action, url, maxPages = 25, batchUrls = [], batchNum = 1, totalBatches = 1 } = body || {};

  if (!isPublicHttpUrl(url)) {
    return NextResponse.json(
      { error: "Only public http:// and https:// URLs are allowed" },
      { status: 400 }
    );
  }

  try {
    if (action === "discover") {
      const origin = new URL(url).origin;
      const sys = `You are a web crawler assistant. Use web_search to discover internal pages linked to ${origin}. Return ONLY valid JSON: {"pages": ["${origin}/", ...]}. Include up to ${Math.min(200, Number(maxPages) || 25)} unique internal URLs.`;
      const out = await runClaude(apiKey, sys, `Discover internal pages for: ${url}`);
      return NextResponse.json(out);
    }

    if (action === "auditBatch") {
      const cleanBatch = (Array.isArray(batchUrls) ? batchUrls : [])
        .filter(isPublicHttpUrl)
        .slice(0, 10);
      if (!cleanBatch.length) {
        return NextResponse.json({ error: "No valid URLs in batch" }, { status: 400 });
      }
      const sys = `You are an expert SEO and web audit AI. Use web_search to inspect every URL in this batch (${cleanBatch.length} pages from ${url}). Return ONLY valid JSON matching the LinkHygiene schema with scanId, pagesCrawled, totalLinks, validLinks, criticalIssues, warnings, scores (seo, aeo, geo, aio, sxo), issueDistribution, seoChecks (onPage, offPage, technical), aiReadiness, content, searchEngines, perPageIssues, and brokenLinks.`;
      const out = await runClaude(
        apiKey,
        sys,
        `Audit Batch ${batchNum}/${totalBatches} for ${url}. Pages:\n${cleanBatch.join("\n")}`
      );
      return NextResponse.json(out);
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Audit failed" }, { status: 500 });
  }
}
