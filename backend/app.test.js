const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const app = require("./app");

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test("rejects text requests without text", async () => {
  const response = await fetch(`${baseUrl}/api/summarize/text`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({}),
  });

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: "No text provided" });
});

test("rejects PDF requests without a file", async () => {
  const response = await fetch(`${baseUrl}/api/summarize/pdf`, {
    method: "POST",
  });

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: "No file part" });
});

test("rejects invalid YouTube URLs", async () => {
  const response = await fetch(`${baseUrl}/api/summarize/youtube`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: "https://example.com/video" }),
  });

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: "Invalid YouTube URL" });
});

test("rejects invalid JSON payloads", async () => {
  const response = await fetch(`${baseUrl}/api/summarize/text`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{",
  });

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: "Invalid JSON payload" });
});
