import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/db.js';
import { createApp } from '../src/server.js';
import { getArtist, listPortfolioItems } from '../src/repository.js';

function testServer() {
  const dir = mkdtempSync(join(tmpdir(), 'artist-portfolio-'));
  const db = openDatabase(join(dir, 'test.sqlite'));
  const server = createServer(createApp(db));
  return new Promise((resolve) => {
    server.listen(0, () => {
      const { port } = server.address();
      resolve({
        db,
        url: `http://127.0.0.1:${port}`,
        close() {
          server.close();
          db.close();
          rmSync(dir, { recursive: true, force: true });
        }
      });
    });
  });
}

test('renders public about and portfolio pages from SQLite data', async () => {
  const app = await testServer();
  try {
    const about = await fetch(`${app.url}/about`);
    const aboutHtml = await about.text();
    assert.equal(about.status, 200);
    assert.match(aboutHtml, /About the Artist/);
    assert.match(aboutHtml, /문의하기/);

    const portfolio = await fetch(`${app.url}/portfolio?category=portrait`);
    const portfolioHtml = await portfolio.text();
    assert.equal(portfolio.status, 200);
    assert.match(portfolioHtml, /Morning Portrait/);
    assert.match(portfolioHtml, /촬영일/);
    assert.match(portfolioHtml, /장소/);
  } finally {
    app.close();
  }
});

test('admin forms update artist profile and create portfolio items', async () => {
  const app = await testServer();
  try {
    const artistForm = new URLSearchParams({
      name: 'Updated Artist',
      profile_image_url: 'https://example.com/profile.jpg',
      intro: '새로운 작가 소개입니다.',
      career_history: '2026 New Career',
      awards_history: '2026 New Award',
      exhibition_history: '2026 New Exhibition',
      contact_email: 'updated@example.com',
      contact_url: 'mailto:updated@example.com'
    });
    const artistResponse = await fetch(`${app.url}/admin/artist`, { method: 'POST', body: artistForm });
    assert.equal(artistResponse.status, 200);
    assert.equal(getArtist(app.db).name, 'Updated Artist');

    const categoryId = app.db.prepare('SELECT id FROM portfolio_categories WHERE slug = ?').get('commercial').id;
    const itemForm = new URLSearchParams({
      category_id: String(categoryId),
      title: 'Admin Created Work',
      description: '관리자에서 등록한 작품입니다.',
      image_url: 'https://example.com/work.jpg',
      shot_date: '2026-04-01',
      location: 'Seoul Studio',
      featured: 'on'
    });
    const itemResponse = await fetch(`${app.url}/admin/portfolio`, { method: 'POST', body: itemForm });
    assert.equal(itemResponse.status, 200);
    assert.ok(listPortfolioItems(app.db).some((item) => item.title === 'Admin Created Work'));
  } finally {
    app.close();
  }
});
