import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const types: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json',
};

function serveDist() {
  return createServer(async (request, response) => {
    const path = new URL(request.url!, 'http://localhost').pathname.replace(/^\/laixe\//, '') || 'index.html';
    await new Promise((resolve) => setTimeout(resolve, 100)); // a real host is not instant
    try {
      const body = await readFile(join(dist, normalize(path)));
      response.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
}

/** Airplane mode, tested the hard way: the server is really gone. */
test('a session works with the server gone, including every figure', async ({ page }) => {
  const server = serveDist();
  await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve));
  const url = `http://localhost:${(server.address() as { port: number }).port}/laixe/`;
  const stop = () => {
    server.close();
    server.closeAllConnections();
  };
  try {
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
    await page.goto(url);
    await page.getByRole('button', { name: 'Đã hiểu' }).click();
    await expect(page.getByText('Học được khi không có mạng')).toBeVisible({ timeout: 15_000 });

    stop();
    await expect.poll(() => fetch(url).then(() => true, () => false)).toBe(false);
    // First launch, not restarted since: the figure must already come from the offline store.
    await page.getByRole('button', { name: 'Học hôm nay' }).click();
    for (let i = 0; i < 9 && (await page.locator('.figure img').count()) === 0; i++) {
      await page.getByRole('button', { name: 'Không biết' }).click();
      await page.getByRole('button', { name: 'Câu tiếp' }).click();
      await expect(page.getByRole('button', { name: 'Không biết' })).toBeVisible();
    }
    await expect.poll(() => page.locator('.figure img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
    await page.reload();
    await page.getByRole('button', { name: 'Học tiếp' }).or(page.getByRole('button', { name: 'Học hôm nay' })).click();
    await page.getByRole('button', { name: 'Không biết' }).click();
    await expect(page.locator('.options .right')).toBeVisible();

    const broken = await page.evaluate(async () => {
      const pack = await (await fetch('/laixe/packs/csgt-2025/pack.json')).json();
      const files: string[] = pack.questions.flatMap((q: { images: string[] }) => q.images);
      const results = await Promise.all(files.map((f) =>
        fetch(`/laixe/packs/csgt-2025/images/${f}`).then((r) => r.ok, () => false)));
      return { total: files.length, broken: results.filter((ok) => !ok).length };
    });
    expect(broken).toEqual({ total: 318, broken: 0 });
  } finally {
    stop();
  }
});
