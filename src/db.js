import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, '..');
const schemaPath = join(rootDir, 'db', 'schema.sql');
const defaultDbPath = join(rootDir, 'data', 'app.sqlite');

export function openDatabase(dbPath = process.env.DB_PATH || defaultDbPath) {
  mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(readFileSync(schemaPath, 'utf8'));
  seedDatabase(db);
  return db;
}

function seedDatabase(db) {
  const artistCount = db.prepare('SELECT COUNT(*) AS count FROM artists').get().count;
  if (artistCount === 0) {
    db.prepare(`
      INSERT INTO artists (
        name, profile_image_url, intro, career_history, awards_history,
        exhibition_history, contact_email, contact_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'Min Seo Kim',
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=900&q=80',
      '빛과 사람 사이의 이야기를 기록하는 사진작가입니다. 인물, 풍경, 웨딩, 브랜드 캠페인까지 장면의 감정을 오래 남기는 작업을 합니다.',
      '2017 Studio Lumen 어시스턴트\n2019 독립 사진작가 활동 시작\n2023 Seoul Visual Collective 멤버',
      '2020 Korea Photo Review 신진작가상\n2022 Wedding Image Awards 파이널리스트',
      '2021 개인전 “Quiet Light”\n2023 단체전 “Urban Frames”\n2024 브랜드 협업 쇼케이스 “Still Moments”',
      'hello@example.com',
      'mailto:hello@example.com'
    );
  }

  const categories = [
    ['Portrait', 'portrait', '인물의 분위기와 성격을 담은 사진', 1],
    ['Landscape', 'landscape', '여행과 자연, 도시의 넓은 장면', 2],
    ['Wedding', 'wedding', '결혼식과 커플 스토리', 3],
    ['Commercial', 'commercial', '브랜드와 제품 캠페인', 4]
  ];
  for (const category of categories) {
    db.prepare(`
      INSERT OR IGNORE INTO portfolio_categories (name, slug, description, display_order)
      VALUES (?, ?, ?, ?)
    `).run(...category);
  }

  const itemCount = db.prepare('SELECT COUNT(*) AS count FROM portfolio_items').get().count;
  if (itemCount === 0) {
    const artistId = db.prepare('SELECT id FROM artists ORDER BY id LIMIT 1').get().id;
    const categoryIds = Object.fromEntries(
      db.prepare('SELECT slug, id FROM portfolio_categories').all().map((row) => [row.slug, row.id])
    );
    const insert = db.prepare(`
      INSERT INTO portfolio_items (
        category_id, artist_id, title, description, image_url, shot_date, location, featured
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insert.run(categoryIds.portrait, artistId, 'Morning Portrait', '부드러운 아침 창가 빛으로 완성한 자연스러운 프로필.', 'https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?auto=format&fit=crop&w=1200&q=80', '2025-03-12', 'Seoul, Korea', 1);
    insert.run(categoryIds.landscape, artistId, 'Blue Ridge', '해질녘 능선과 안개의 레이어를 기록한 풍경 사진.', 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=80', '2024-10-04', 'Gangwon, Korea', 0);
    insert.run(categoryIds.wedding, artistId, 'Garden Vows', '야외 정원의 작은 결혼식에서 포착한 서약의 순간.', 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=80', '2025-05-24', 'Jeju, Korea', 1);
    insert.run(categoryIds.commercial, artistId, 'Ceramic Campaign', '핸드메이드 세라믹 브랜드의 계절 캠페인 이미지.', 'https://images.unsplash.com/photo-1494438639946-1ebd1d20bf85?auto=format&fit=crop&w=1200&q=80', '2025-01-18', 'Busan, Korea', 0);
  }
}
