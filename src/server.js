import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { openDatabase } from './db.js';
import {
  createCategory,
  createPortfolioItem,
  deleteCategory,
  deletePortfolioItem,
  getArtist,
  getPortfolioItem,
  listCategories,
  listPortfolioItems,
  updateCategory,
  updatePortfolioItem,
  upsertArtist
} from './repository.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, '..');
const publicDir = join(rootDir, 'public');

export function createApp(db = openDatabase()) {
  return async function app(req, res) {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname.startsWith('/public/')) return serveStatic(res, url.pathname);
      if (req.method === 'GET' && url.pathname === '/') return redirect(res, '/about');
      if (req.method === 'GET' && url.pathname === '/about') return render(res, aboutPage(db));
      if (req.method === 'GET' && url.pathname === '/portfolio') return render(res, portfolioPage(db, url.searchParams.get('category') || ''));
      if (req.method === 'GET' && url.pathname.startsWith('/portfolio/')) return renderPortfolioDetail(res, db, url.pathname);
      if (req.method === 'GET' && url.pathname === '/admin') return render(res, adminPage(db));
      if (req.method === 'POST') return handlePost(req, res, db, url.pathname);
      return notFound(res);
    } catch (error) {
      res.writeHead(500, { 'content-type': 'text/html; charset=utf-8' });
      res.end(layout('오류', `<section class="card"><h1>오류가 발생했습니다</h1><pre>${escapeHtml(error.message)}</pre></section>`));
    }
  };
}

function renderPortfolioDetail(res, db, pathname) {
  const id = Number(pathname.split('/').pop());
  const item = getPortfolioItem(db, id);
  if (!item) return notFound(res);
  return render(res, portfolioDetailPage(item));
}

async function handlePost(req, res, db, pathname) {
  const form = await parseForm(req);
  if (pathname === '/admin/artist') {
    upsertArtist(db, form);
    return redirect(res, '/admin#artist');
  }
  if (pathname === '/admin/categories') {
    createCategory(db, form);
    return redirect(res, '/admin#categories');
  }
  if (pathname.startsWith('/admin/categories/') && pathname.endsWith('/update')) {
    updateCategory(db, Number(pathname.split('/')[3]), form);
    return redirect(res, '/admin#categories');
  }
  if (pathname.startsWith('/admin/categories/') && pathname.endsWith('/delete')) {
    deleteCategory(db, Number(pathname.split('/')[3]));
    return redirect(res, '/admin#categories');
  }
  if (pathname === '/admin/portfolio') {
    createPortfolioItem(db, form);
    return redirect(res, '/admin#portfolio');
  }
  if (pathname.startsWith('/admin/portfolio/') && pathname.endsWith('/update')) {
    updatePortfolioItem(db, Number(pathname.split('/')[3]), form);
    return redirect(res, '/admin#portfolio');
  }
  if (pathname.startsWith('/admin/portfolio/') && pathname.endsWith('/delete')) {
    deletePortfolioItem(db, Number(pathname.split('/')[3]));
    return redirect(res, '/admin#portfolio');
  }
  return notFound(res);
}

function aboutPage(db) {
  const artist = getArtist(db);
  if (!artist) return layout('작가소개', '<section class="card"><h1>등록된 작가 정보가 없습니다.</h1></section>');
  return layout('작가소개', `
    <section class="hero about-hero">
      <img class="profile-photo" src="${escapeAttr(artist.profile_image_url)}" alt="${escapeAttr(artist.name)} 프로필 사진">
      <div>
        <p class="eyebrow">About the Artist</p>
        <h1>${escapeHtml(artist.name)}</h1>
        <p class="lead">${escapeHtml(artist.intro)}</p>
        <a class="button" href="${escapeAttr(artist.contact_url || `mailto:${artist.contact_email}`)}">문의하기</a>
      </div>
    </section>
    <section class="history-grid">
      ${historyCard('경력', artist.career_history)}
      ${historyCard('수상', artist.awards_history)}
      ${historyCard('전시 이력', artist.exhibition_history)}
      <article class="card"><h2>연락처</h2><p>${escapeHtml(artist.contact_email)}</p><a href="${escapeAttr(artist.contact_url || `mailto:${artist.contact_email}`)}">${escapeHtml(artist.contact_url || artist.contact_email)}</a></article>
    </section>
  `);
}

function portfolioPage(db, categorySlug) {
  const categories = listCategories(db);
  const items = listPortfolioItems(db, categorySlug);
  const categoryLinks = ['<a class="pill" href="/portfolio">All</a>'].concat(categories.map((category) =>
    `<a class="pill ${category.slug === categorySlug ? 'active' : ''}" href="/portfolio?category=${escapeAttr(category.slug)}">${escapeHtml(category.name)}</a>`
  )).join('');
  return layout('포트폴리오', `
    <section class="page-heading"><p class="eyebrow">Portfolio</p><h1>카테고리별 작품</h1><p>작품을 선택하면 상세 페이지에서 제목, 설명, 촬영일, 장소, 카테고리를 확인할 수 있습니다.</p></section>
    <nav class="category-filter">${categoryLinks}</nav>
    <section class="portfolio-grid">
      ${items.map(portfolioCard).join('') || '<p>등록된 작품이 없습니다.</p>'}
    </section>
  `);
}

function portfolioDetailPage(item) {
  return layout(item.title, `
    <article class="detail card">
      <img src="${escapeAttr(item.image_url)}" alt="${escapeAttr(item.title)}">
      <div>
        <p class="eyebrow">${escapeHtml(item.category_name)}</p>
        <h1>${escapeHtml(item.title)}</h1>
        <p class="lead">${escapeHtml(item.description)}</p>
        <dl class="meta-list">
          <dt>촬영일</dt><dd>${escapeHtml(item.shot_date)}</dd>
          <dt>장소</dt><dd>${escapeHtml(item.location)}</dd>
          <dt>카테고리</dt><dd>${escapeHtml(item.category_name)}</dd>
          <dt>작가</dt><dd>${escapeHtml(item.artist_name || '미지정')}</dd>
        </dl>
        <a class="button secondary" href="/portfolio?category=${escapeAttr(item.category_slug)}">목록으로</a>
      </div>
    </article>
  `);
}

function adminPage(db) {
  const artist = getArtist(db) || {};
  const categories = listCategories(db);
  const items = listPortfolioItems(db);
  return layout('관리자', `
    <section class="page-heading"><p class="eyebrow">Admin</p><h1>작가소개와 포트폴리오 관리</h1><p>작가 정보, 카테고리, 작품을 등록·수정·삭제할 수 있습니다.</p></section>
    <section id="artist" class="card"><h2>작가소개 수정</h2>${artistForm('/admin/artist', artist)}</section>
    <section id="categories" class="card"><h2>카테고리 관리</h2>${categoryCreateForm()}<div class="admin-list">${categories.map(categoryEditForm).join('')}</div></section>
    <section id="portfolio" class="card"><h2>포트폴리오 등록</h2>${portfolioForm('/admin/portfolio', { artist_id: artist.id }, categories, '등록')}<h3>작품 목록</h3><div class="admin-list">${items.map((item) => portfolioEditBlock(item, categories)).join('')}</div></section>
  `);
}

function historyCard(title, text) {
  const lines = String(text || '').split('\n').filter(Boolean);
  return `<article class="card"><h2>${escapeHtml(title)}</h2><ul>${lines.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ul></article>`;
}

function portfolioCard(item) {
  return `<article class="portfolio-card">
    <a href="/portfolio/${item.id}"><img src="${escapeAttr(item.image_url)}" alt="${escapeAttr(item.title)}"></a>
    <div><span>${escapeHtml(item.category_name)}</span><h2><a href="/portfolio/${item.id}">${escapeHtml(item.title)}</a></h2><p>${escapeHtml(item.description)}</p><dl><dt>촬영일</dt><dd>${escapeHtml(item.shot_date)}</dd><dt>장소</dt><dd>${escapeHtml(item.location)}</dd></dl></div>
  </article>`;
}

function artistForm(action, artist) {
  return `<form method="post" action="${action}" class="form-grid">
    ${input('작가명', 'name', artist.name, true)}
    ${input('프로필 사진 URL', 'profile_image_url', artist.profile_image_url, true)}
    ${textarea('소개 문구', 'intro', artist.intro, true)}
    ${textarea('경력', 'career_history', artist.career_history)}
    ${textarea('수상', 'awards_history', artist.awards_history)}
    ${textarea('전시 이력', 'exhibition_history', artist.exhibition_history)}
    ${input('연락처 이메일', 'contact_email', artist.contact_email)}
    ${input('문의 링크', 'contact_url', artist.contact_url)}
    <button class="button" type="submit">저장</button>
  </form>`;
}

function categoryCreateForm() {
  return `<form method="post" action="/admin/categories" class="inline-form">
    ${input('이름', 'name', '', true)}${input('슬러그', 'slug', '', true)}${input('설명', 'description')}${input('순서', 'display_order', '0')}
    <button class="button" type="submit">카테고리 추가</button>
  </form>`;
}

function categoryEditForm(category) {
  return `<form method="post" action="/admin/categories/${category.id}/update" class="inline-form bordered">
    ${input('이름', 'name', category.name, true)}${input('슬러그', 'slug', category.slug, true)}${input('설명', 'description', category.description)}${input('순서', 'display_order', category.display_order)}
    <button class="button" type="submit">수정</button>
    <button class="button danger" formmethod="post" formaction="/admin/categories/${category.id}/delete">삭제</button>
  </form>`;
}

function portfolioEditBlock(item, categories) {
  return `<div class="bordered"><h4>${escapeHtml(item.title)}</h4>${portfolioForm(`/admin/portfolio/${item.id}/update`, item, categories, '수정')}<form method="post" action="/admin/portfolio/${item.id}/delete"><button class="button danger">삭제</button></form></div>`;
}

function portfolioForm(action, item, categories, buttonText) {
  return `<form method="post" action="${action}" class="form-grid">
    ${select('카테고리', 'category_id', categories, item.category_id)}
    <input type="hidden" name="artist_id" value="${escapeAttr(item.artist_id || '')}">
    ${input('제목', 'title', item.title, true)}
    ${textarea('설명', 'description', item.description, true)}
    ${input('이미지 URL', 'image_url', item.image_url, true)}
    ${input('촬영일', 'shot_date', item.shot_date, true, 'date')}
    ${input('장소', 'location', item.location, true)}
    <label class="checkbox"><input type="checkbox" name="featured" ${item.featured ? 'checked' : ''}> 대표 작품</label>
    <button class="button" type="submit">${buttonText}</button>
  </form>`;
}


function input(label, name, value = '', required = false, type = 'text') {
  return `<label>${label}<input type="${type}" name="${name}" value="${escapeAttr(value ?? '')}" ${required ? 'required' : ''}></label>`;
}

function textarea(label, name, value = '', required = false) {
  return `<label>${label}<textarea name="${name}" ${required ? 'required' : ''}>${escapeHtml(value ?? '')}</textarea></label>`;
}

function select(label, name, options, selected) {
  return `<label>${label}<select name="${name}" required>${options.map((option) => `<option value="${option.id}" ${Number(selected) === option.id ? 'selected' : ''}>${escapeHtml(option.name)}</option>`).join('')}</select></label>`;
}

function layout(title, body) {
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)}</title><link rel="stylesheet" href="/public/styles.css"></head><body><header class="site-header"><a class="brand" href="/about">Artist Portfolio</a><nav><a href="/about">작가소개</a><a href="/portfolio">포트폴리오</a><a href="/admin">관리자</a></nav></header><main>${body}</main></body></html>`;
}

function parseForm(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      const params = new URLSearchParams(body);
      const form = Object.fromEntries(params.entries());
      form.featured = params.has('featured');
      resolve(form);
    });
  });
}

function serveStatic(res, pathname) {
  const filePath = join(publicDir, pathname.replace('/public/', ''));
  const type = extname(filePath) === '.css' ? 'text/css; charset=utf-8' : 'text/plain; charset=utf-8';
  res.writeHead(200, { 'content-type': type });
  res.end(readFileSync(filePath));
}

function render(res, html) {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(html);
}

function redirect(res, location) {
  res.writeHead(303, { location });
  res.end();
}

function notFound(res) {
  res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
  res.end(layout('404', '<section class="card"><h1>페이지를 찾을 수 없습니다.</h1></section>'));
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);
}

function escapeAttr(value = '') {
  return escapeHtml(value).replace(/'/g, '&#39;');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 3000);
  createServer(createApp()).listen(port, () => {
    console.log(`Artist portfolio app listening on http://localhost:${port}`);
  });
}
