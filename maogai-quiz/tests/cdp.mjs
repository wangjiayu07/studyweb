// Minimal Chrome DevTools Protocol helper used for local smoke tests.
// Usage: import { openPage } from "./cdp.mjs";

import fs from "node:fs";
import path from "node:path";

const DEBUG_HTTP = process.env.CDP_PORT ? `http://127.0.0.1:${process.env.CDP_PORT}` : "http://127.0.0.1:9223";

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function openPage() {
  const pages = await (await fetch(`${DEBUG_HTTP}/json/list`)).json();
  const page = pages.find((entry) => entry.type === "page");
  if (!page) throw new Error("No Chrome page target found");

  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });

  let nextId = 0;
  const pending = new Map();
  const events = new Map();
  const problems = [];

  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(JSON.stringify(message.error)));
      else resolve(message.result);
      return;
    }
    if (message.method === "Runtime.exceptionThrown") {
      const details = message.params.exceptionDetails;
      problems.push(`exception: ${details.text} ${details.exception?.description || ""}`.trim());
    }
    if (message.method === "Log.entryAdded" && message.params.entry.level === "error") {
      problems.push(`console/log error: ${message.params.entry.text}`);
    }
    const listeners = events.get(message.method) || [];
    listeners.forEach((callback) => callback(message.params));
  });

  function send(method, params = {}) {
    const id = ++nextId;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }

  function once(method, timeoutMs = 10000) {
    return new Promise((resolve, reject) => {
      const list = events.get(method) || [];
      const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${method}`)), timeoutMs);
      const callback = (params) => {
        clearTimeout(timer);
        events.set(
          method,
          (events.get(method) || []).filter((entry) => entry !== callback)
        );
        resolve(params);
      };
      list.push(callback);
      events.set(method, list);
    });
  }

  async function evaluate(expression) {
    const result = await send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (result.exceptionDetails) {
      const detail = result.exceptionDetails;
      throw new Error(`Page evaluation failed: ${detail.text} ${detail.exception?.description || ""}`);
    }
    return result.result.value;
  }

  async function nextPaint(ms = 160) {
    await delay(ms);
    await evaluate("new Promise(requestAnimationFrame)");
  }

  async function goto(url) {
    const loaded = once("Page.loadEventFired", 15000).catch(() => null);
    await send("Page.navigate", { url });
    await loaded;
    for (let i = 0; i < 80; i += 1) {
      const ready = await evaluate(
        "document.readyState === 'complete' && !!document.getElementById('main') && document.getElementById('main').children.length > 0"
      );
      if (ready) break;
      await delay(100);
    }
    await nextPaint(480);
  }

  async function viewport(width, height, mobile = false) {
    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile,
      screenWidth: width,
      screenHeight: height,
    });
    await nextPaint(120);
  }

  async function screenshot(filePath, fullPage = false) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    let params = { format: "png", fromSurface: true, captureBeyondViewport: false };
    if (fullPage) {
      const metrics = await send("Page.getLayoutMetrics");
      const size = metrics.cssContentSize;
      params = {
        format: "png",
        fromSurface: true,
        captureBeyondViewport: true,
        clip: { x: 0, y: 0, width: size.width, height: size.height, scale: 1 },
      };
    }
    const result = await send("Page.captureScreenshot", params);
    fs.writeFileSync(filePath, Buffer.from(result.data, "base64"));
    return filePath;
  }

  async function click(selector) {
    const clicked = await evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      el.click();
      return true;
    })()`);
    if (!clicked) throw new Error(`Selector not found: ${selector}`);
    await nextPaint();
    return clicked;
  }

  async function typeInto(selector, value) {
    const changed = await evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      el.focus();
      el.value = ${JSON.stringify(value)};
      el.dispatchEvent(new Event('input', {bubbles: true}));
      el.dispatchEvent(new Event('change', {bubbles: true}));
      return true;
    })()`);
    if (!changed) throw new Error(`Input not found: ${selector}`);
    await nextPaint();
  }

  async function clearStorage() {
    await evaluate("localStorage.removeItem('xinghuo-maogai-quiz-v1')");
  }

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Log.enable");

  return {
    send,
    evaluate,
    goto,
    viewport,
    screenshot,
    click,
    typeInto,
    clearStorage,
    nextPaint,
    delay,
    problems,
    close: () => socket.close(),
  };
}
