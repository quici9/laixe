import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const pack = JSON.parse(readFileSync(new URL('../../data/packs/csgt-2025/pack.json', import.meta.url), 'utf8'));
type Q = { number: number; correct: number; options: { key: number; text: string }[]; images: string[] };

/** Pretend the page was opened from the home screen, as the installed app is. */
async function installed(page: Page) {
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
}

async function open(page: Page) {
  await installed(page);
  await page.goto('./');
  await page.getByRole('button', { name: 'Đã hiểu' }).click();
}

const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name }).click();

async function currentQuestion(page: Page): Promise<Q> {
  const label = await page.locator('.question > .hint').textContent();
  const number = Number(/Câu (\d+)/.exec(label!)![1]);
  return pack.questions[number - 1];
}

const optionText = (q: Q, right: boolean) => q.options.find((o) => (o.key === q.correct) === right)!.text;

async function answer(page: Page, right: boolean) {
  const q = await currentQuestion(page);
  await page.locator('.options button').filter({ hasText: optionText(q, right) }).first().click();
  return q;
}

/** Press a result button and wait until the next question (or the summary) is on screen. */
async function proceed(page: Page, name: 'Chắc' | 'Đoán' | 'Câu tiếp') {
  await page.getByRole('button', { name, exact: true }).click();
  await expect(page.getByRole('button', { name: 'Không biết' }).or(page.getByRole('heading', { name: 'Xong phiên' }))).toBeVisible();
}

/** Taps are ignored briefly after the buttons change; wait until they count again. */
async function settled(page: Page, state: 'question' | 'result') {
  await expect(page.locator('.verdict')).toHaveCount(state === 'result' ? 1 : 0);
  await expect(page.locator('.actions button').first()).toBeVisible();
  await expect(page.locator('.actions [aria-disabled]')).toHaveCount(0);
}

/** Resume a stored session at a chosen question. */
async function jumpTo(page: Page, number: number) {
  await page.evaluate((id) => new Promise<void>((resolve) => {
    const request = indexedDB.open('laixe');
    request.onsuccess = () => {
      const d = new Date();
      const p = (n: number) => String(n).padStart(2, '0');
      const day = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
      const t = request.result.transaction('meta', 'readwrite');
      t.objectStore('meta').put({ key: 'session', value: {
        day, minutes: 12, elapsed: 0, queue: [], retry: [], retried: {}, answered: 0, correct: 0, current: id } });
      t.oncomplete = () => { request.result.close(); resolve(); };
    };
  }), `csgt-2025:${number}`);
  await page.reload();
  await page.getByRole('button', { name: 'Học tiếp' }).click();
}

const count = (page: Page) => page.evaluate(() => new Promise<number>((resolve, reject) => {
  const request = indexedDB.open('laixe');
  request.onerror = () => reject(request.error);
  request.onsuccess = () => {
    const all = request.result.transaction('reviews').objectStore('reviews').count();
    all.onsuccess = () => { request.result.close(); resolve(all.result); };
  };
}));

test('whole session, with wrong answers asked again', async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page);
  await expect(page.getByText('10 câu mới.')).toBeVisible();
  await page.getByRole('button', { name: 'Học hôm nay' }).click();

  const missed = await answer(page, false);
  await expect(page.locator('.verdict')).toContainText('Sai');
  await proceed(page, 'Câu tiếp');
  await page.getByRole('button', { name: 'Không biết' }).click();
  await expect(page.locator('.options .right')).toBeVisible();
  await proceed(page, 'Câu tiếp');
  for (let i = 0; i < 8; i++) {
    await answer(page, true);
    await proceed(page, i % 2 ? 'Đoán' : 'Chắc');
  }
  await expect(page.getByText('Hỏi lại')).toBeVisible();
  expect((await currentQuestion(page)).number).toBe(missed.number);
  await answer(page, true);
  await proceed(page, 'Chắc');
  await answer(page, true);
  await proceed(page, 'Chắc');

  await expect(page.getByText('Đúng 10 trên 12 lượt trả lời.')).toBeVisible();
  expect(await count(page)).toBe(12);
  await page.getByRole('button', { name: 'Về trang chính' }).click();
  await expect(page.locator('.overall')).toContainText('10 trên 600');
  expect(errors).toEqual([]);
});

test('closing the app mid-session loses nothing', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Học hôm nay' }).click();
  await answer(page, true);
  await proceed(page, 'Chắc');
  const second = await answer(page, true);
  await expect(page.getByRole('button', { name: 'Đoán' })).toBeVisible();
  await page.reload(); // killed before choosing a confidence

  await expect(page.getByText('Đã trả lời 2 câu')).toBeVisible();
  expect(await count(page)).toBe(2);
  await page.getByRole('button', { name: 'Học tiếp' }).click();
  expect((await currentQuestion(page)).number).not.toBe(second.number);
});

test('backup restores into an empty profile, and importing twice adds nothing', async ({ page, browser }, info) => {
  await open(page);
  // Behaves like Chrome on Mac: says it can share, then refuses.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => true });
    Object.defineProperty(navigator, 'share', { value: () => Promise.reject(new DOMException('no', 'NotAllowedError')) });
  });
  await page.getByRole('button', { name: 'Học hôm nay' }).click();
  for (let i = 0; i < 3; i++) {
    await answer(page, true);
    await proceed(page, 'Chắc');
  }
  await page.getByRole('button', { name: 'Dừng', exact: true }).click();
  await page.getByRole('button', { name: 'Cài đặt và sao lưu' }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Sao lưu', exact: true }).click(),
  ]);
  const path = info.outputPath('backup.json');
  await download.saveAs(path);

  const other = await (await browser.newContext()).newPage();
  await other.goto(info.project.use.baseURL!);
  const skip = other.getByRole('button', { name: 'Vẫn học trong trình duyệt' });
  if (info.project.name.includes('iphone')) await skip.click();
  await other.getByRole('button', { name: 'Đã hiểu' }).click();
  await other.getByRole('button', { name: 'Cài đặt và sao lưu' }).click();
  await other.locator('input[type=file]').setInputFiles(path);
  await expect(other.getByText('Đã thêm 3 lượt trả lời, 0 lượt đã có sẵn.')).toBeVisible();
  await other.locator('input[type=file]').setInputFiles(path);
  await expect(other.getByText('Đã thêm 0 lượt trả lời, 3 lượt đã có sẵn.')).toBeVisible();
  await other.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(other.getByText('không phải bản sao lưu')).toBeVisible();
  await other.getByRole('button', { name: 'Trang chính' }).click();
  await expect(other.locator('.overall')).toContainText('3 trên 600');
});

test('Safari tab on iPhone is told to install first', async ({ page }, info) => {
  test.skip(!info.project.name.includes('iphone'));
  await page.goto('./');
  await expect(page.getByRole('heading', { name: /Thêm vào màn hình chính/ })).toBeVisible();
});

test('figure opens large, and a report is stored', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Học hôm nay' }).click();
  while ((await currentQuestion(page)).images.length === 0) {
    await answer(page, true);
    await proceed(page, 'Chắc');
  }
  await page.getByRole('button', { name: 'Phóng to hình' }).click();
  await expect(page.getByRole('dialog').getByRole('img')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Đóng' }).click();
  await page.getByRole('button', { name: 'Báo lỗi câu này' }).click();
  await page.getByLabel('Lỗi gì?').fill('hình mờ');
  await page.getByRole('button', { name: 'Ghi lại' }).click();
  await expect(page.getByText('Đã ghi lại trên máy')).toBeVisible();
});

test('keyboard: 0, digits and Enter', async ({ page }, info) => {
  test.skip(info.project.name.includes('iphone'));
  await open(page);
  await page.getByRole('button', { name: 'Học hôm nay' }).click();
  await expect(page.getByRole('button', { name: 'Không biết' })).toBeVisible();
  await settled(page, 'question');
  await page.keyboard.press('0');
  await expect(page.locator('.verdict')).toContainText('Chưa biết');
  await settled(page, 'result');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Không biết' })).toBeVisible();
  await settled(page, 'question');
  await page.keyboard.press('1');
  await expect(page.locator('.options .right')).toBeVisible();
  await settled(page, 'result');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Không biết' })).toBeVisible();
  expect(await count(page)).toBe(2);
});

test('a double tap on "Chắc" does not answer the next question', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Học hôm nay' }).click();
  await answer(page, true);
  await settled(page, 'result');
  const box = (await page.getByRole('button', { name: 'Chắc' }).boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(200);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(600);
  await expect(page.getByRole('button', { name: 'Không biết' })).toBeVisible();
  expect(await count(page)).toBe(1);
});

test('Enter on a focused button does what the button says', async ({ page }, info) => {
  test.skip(info.project.name.includes('iphone'));
  await open(page);
  await page.getByRole('button', { name: 'Học hôm nay' }).click();
  await answer(page, true);
  await settled(page, 'result');
  await page.getByRole('button', { name: 'Đoán' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Không biết' })).toBeVisible();
  const confidence = await page.evaluate(() => new Promise((resolve) => {
    const request = indexedDB.open('laixe');
    request.onsuccess = () => {
      const all = request.result.transaction('reviews').objectStore('reviews').getAll();
      all.onsuccess = () => { request.result.close(); resolve(all.result[0].confidence); };
    };
  }));
  expect(confidence).toBe('guess');
});

test('the correct option stays visible after answering on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 647 });
  await open(page);
  for (const number of [14, 150, 154, 172]) {
    await jumpTo(page, number);
    await page.getByRole('button', { name: 'Không biết' }).click();
    await expect(page.locator('.options .right .key')).toBeInViewport();
  }
});

test('explains the answer, shows the quoted law, and marks what is not verified', async ({ page }) => {
  await open(page);
  await jumpTo(page, 478);
  await expect(page.getByRole('region', { name: 'Giải thích' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Không biết' }).click();
  const explanation = page.getByRole('region', { name: 'Giải thích' });
  const note = pack.questions[477].explanation;
  await expect(explanation).toContainText(note.why);
  await expect(explanation).not.toContainText('Chưa xác minh');
  await expect(page.locator('blockquote')).toBeHidden();
  await explanation.locator('summary').first().click();
  await expect(page.locator('blockquote').first()).toHaveText(note.citations[0].quote);
  await page.getByRole('button', { name: 'Xem lại hình' }).click();
  await expect(page.getByRole('dialog').getByRole('img')).toBeVisible();

  await jumpTo(page, 550);
  await page.getByRole('button', { name: 'Không biết' }).click();
  await expect(explanation).toContainText(`Chưa xác minh. ${pack.questions[549].explanation.caveat}`);
});

test('Enter on a citation opens it instead of moving on', async ({ page }) => {
  await open(page);
  await jumpTo(page, 478);
  await page.getByRole('button', { name: 'Không biết' }).click();
  await page.locator('.explanation summary').first().press('Enter');
  await expect(page.locator('blockquote').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Câu tiếp' })).toBeVisible();
});

test('look-alikes are listed side by side', async ({ page }) => {
  await open(page);
  await tab(page, 'Luyện');
  await page.getByRole('button', { name: 'Các câu dễ nhầm' }).click();
  const group = pack.groups[0];
  await page.getByText(group.title, { exact: true }).click();
  await expect(page.getByText(group.difference)).toBeVisible();
  await expect(page.locator('details[open] li')).toHaveCount(group.members.length);
});

async function startExam(page: Page) {
  await tab(page, 'Thi thử');
  await page.getByRole('button', { name: 'Bắt đầu thi thử' }).click();
  await expect(page.getByRole('timer')).toHaveText(/^(33:00|32:5\d)$/);
  await tapsCount(page);
}

/** The exam ignores taps for a moment after each change, as a double tap would land there. */
const tapsCount = (page: Page) => page.waitForTimeout(450);

const stored = (page: Page, store: string) => page.evaluate((name) => new Promise<any[]>((resolve) => {
  const request = indexedDB.open('laixe');
  request.onsuccess = () => {
    const all = request.result.transaction(name).objectStore(name).getAll();
    all.onsuccess = () => { request.result.close(); resolve(all.result); };
  };
}), store);

test('mock exam: change an answer, resume after closing, hand in, see the mistakes', async ({ page }) => {
  await open(page);
  await startExam(page);
  await page.locator('.options button').nth(1).click();
  await page.locator('.options button').first().click();
  await expect(page.locator('.options [aria-pressed="true"]')).toHaveCount(1);
  await expect(page.getByText('Đáp án đúng')).toHaveCount(0);
  await page.getByRole('button', { name: 'Câu tiếp' }).click();
  await expect(page.getByRole('button', { name: 'Câu 2/50' })).toBeVisible();
  const saved = async () => (await stored(page, 'meta')).find((m) => m.key === 'exam').value.index;
  await expect.poll(saved).toBe(1);

  await page.reload();
  await expect(page.getByRole('button', { name: 'Câu 2/50' })).toBeVisible();
  await expect(page.getByText('Đã trả lời 1')).toBeVisible();
  await tapsCount(page);
  await page.getByRole('button', { name: 'Câu trước' }).click();
  await expect(page.locator('.options button').first()).toHaveAttribute('aria-pressed', 'true');

  await tapsCount(page);
  await page.getByRole('button', { name: 'Câu 1/50' }).click();
  await expect(page.getByRole('heading', { name: 'Còn 49 câu chưa trả lời' })).toBeVisible();
  await tapsCount(page);
  await page.getByRole('button', { name: 'Nộp bài' }).click();
  await expect(page.getByRole('heading', { name: /Chưa đạt: [01]\/50/ })).toBeVisible();
  const [exam] = await stored(page, 'exams');
  expect(exam.questionIds).toHaveLength(50);
  expect(await count(page)).toBe(2);

  await page.locator('.result > section details > summary').last().click();
  await expect(page.locator('.result .answer.right')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Giải thích' })).toBeVisible();
  await page.getByRole('button', { name: '‹ Thi thử' }).click();
  await expect(page.getByRole('button', { name: /Chưa đạt [01]\/50/ })).toBeVisible();
});

test('mock exam: time runs on in the background and the exam hands itself in', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-03-02T19:00:00') });
  await open(page);
  await startExam(page);
  await page.locator('.options button').first().click();
  // The wall clock moves without the timers running, as when iOS suspends the app.
  await page.clock.setSystemTime(new Date('2027-03-02T19:20:00'));
  await page.clock.runFor(1000);
  await expect(page.getByRole('timer')).toHaveText(/^1[23]:\d\d$/);
  await page.clock.setSystemTime(new Date('2027-03-02T21:00:00'));
  await page.clock.runFor(1000);
  await expect(page.getByText('Hết giờ, bài được tự nộp.')).toBeVisible();
  const [exam] = await stored(page, 'exams');
  expect(Date.parse(exam.finishedAt) - Date.parse(exam.startedAt)).toBe(33 * 60_000);
});

test('mock exam: an exam that ran out while the app was closed is handed in on opening', async ({ page }) => {
  await open(page);
  await startExam(page);
  await page.evaluate(() => new Promise<void>((resolve) => {
    const request = indexedDB.open('laixe');
    request.onsuccess = () => {
      const store = request.result.transaction('meta', 'readwrite').objectStore('meta');
      store.get('exam').onsuccess = (e) => {
        const row = (e.target as IDBRequest).result;
        row.value.startedAt = new Date(Date.now() - 3600_000).toISOString();
        store.put(row).onsuccess = () => { request.result.close(); resolve(); };
      };
    };
  }));
  await page.reload();
  await expect(page.getByText('Hết giờ, bài được tự nộp.')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: '12 phút hôm nay' })).toBeVisible();
  expect(await stored(page, 'exams')).toHaveLength(1);
});

test('mock exam: dropping it stores nothing', async ({ page }) => {
  await open(page);
  await startExam(page);
  await page.getByRole('button', { name: 'Câu 1/50' }).click();
  await tapsCount(page);
  await page.getByRole('button', { name: 'Bỏ đề này' }).click();
  await tapsCount(page);
  await page.getByRole('button', { name: 'Bỏ đề', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Thi thử' })).toBeVisible();
  expect([await count(page), (await stored(page, 'exams')).length]).toEqual([0, 0]);
});

test('progress shows the three conditions, and nothing is ready at the start', async ({ page }) => {
  await open(page);
  await tab(page, 'Tiến độ');
  await expect(page.getByRole('heading', { name: 'Chưa sẵn sàng đi thi' })).toBeVisible();
  await expect(page.locator('.checks .done')).toHaveCount(0);
  await expect(page.locator('.topics li')).toHaveCount(6);
});

test('mock exam: a double tap neither skips a question nor drops the exam on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await open(page);
  await startExam(page);
  const twice = async (name: string) => {
    const box = (await page.getByRole('button', { name, exact: true }).boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.click(x, y);
    await page.waitForTimeout(180);
    await page.mouse.click(x, y);
  };
  await twice('Câu tiếp');
  await expect(page.getByRole('button', { name: 'Câu 2/50' })).toBeVisible();
  await tapsCount(page);
  await page.getByRole('button', { name: 'Câu 2/50' }).click();
  await tapsCount(page);
  await page.getByRole('button', { name: /^Câu 50,/ }).click();
  await tapsCount(page);
  await twice('Nộp bài');
  await tapsCount(page);
  await expect(page.getByRole('heading', { name: 'Còn 50 câu chưa trả lời' })).toBeVisible();
  await twice('Bỏ đề này');
  await tapsCount(page);
  await expect(page.getByRole('button', { name: 'Giữ lại' }).or(page.getByRole('button', { name: 'Bỏ đề này' })).first()).toBeVisible();
  expect((await stored(page, 'meta')).find((m) => m.key === 'exam').value.answers.every((a: unknown) => a === null)).toBe(true);
});

test('mock exam: a failed hand-in says so and can be repeated', async ({ page }) => {
  await open(page);
  await startExam(page);
  await page.evaluate(() => {
    const add = IDBObjectStore.prototype.add;
    (window as any).repair = () => { IDBObjectStore.prototype.add = add; };
    IDBObjectStore.prototype.add = function (...args) {
      if (this.name === 'exams') throw new DOMException('full', 'QuotaExceededError');
      return add.apply(this, args);
    };
  });
  await page.getByRole('button', { name: 'Câu 1/50' }).click();
  await tapsCount(page);
  await page.getByRole('button', { name: 'Nộp bài' }).click();
  await expect(page.getByRole('alert')).toContainText('Chưa nộp được bài.');
  await page.evaluate(() => (window as any).repair());
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByRole('heading', { name: 'Chưa đạt: 0/50' })).toBeVisible();
});

test('law cards: the answer stays hidden until tapped, with the quoted law, marked as unofficial', async ({ page }) => {
  await open(page);
  await tab(page, 'Luyện');
  await page.getByRole('button', { name: /Luật và hậu quả/ }).click();
  await expect(page.getByText('Không phải câu hỏi chính thức')).toBeVisible();
  const card = page.locator('details').filter({ has: page.getByText('Lái ô tô vượt đèn đỏ bị phạt bao nhiêu?') }).first();
  const answer = card.getByText(/trừ 4 điểm giấy phép lái xe/).first();
  await expect(answer).toBeHidden();
  await card.locator('summary').first().click();
  await expect(answer).toBeVisible();
  await expect(card.getByText(/Nghị định 168\/2024/).first()).toBeVisible();
  await expect(page.getByText('Chưa xác minh')).toHaveCount(0);
});
