export function getArtist(db) {
  return db.prepare('SELECT * FROM artists ORDER BY id LIMIT 1').get();
}

export function upsertArtist(db, payload) {
  const existing = getArtist(db);
  const values = [
    payload.name,
    payload.profile_image_url,
    payload.intro,
    payload.career_history,
    payload.awards_history,
    payload.exhibition_history,
    payload.contact_email,
    payload.contact_url
  ];

  if (existing) {
    db.prepare(`
      UPDATE artists
      SET name = ?, profile_image_url = ?, intro = ?, career_history = ?, awards_history = ?,
          exhibition_history = ?, contact_email = ?, contact_url = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(...values, existing.id);
    return existing.id;
  }

  return db.prepare(`
    INSERT INTO artists (
      name, profile_image_url, intro, career_history, awards_history,
      exhibition_history, contact_email, contact_url
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(...values).lastInsertRowid;
}

export function listCategories(db) {
  return db.prepare('SELECT * FROM portfolio_categories ORDER BY display_order, name').all();
}

export function createCategory(db, payload) {
  return db.prepare(`
    INSERT INTO portfolio_categories (name, slug, description, display_order)
    VALUES (?, ?, ?, ?)
  `).run(payload.name, payload.slug, payload.description, Number(payload.display_order || 0)).lastInsertRowid;
}

export function updateCategory(db, id, payload) {
  db.prepare(`
    UPDATE portfolio_categories
    SET name = ?, slug = ?, description = ?, display_order = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(payload.name, payload.slug, payload.description, Number(payload.display_order || 0), id);
}

export function deleteCategory(db, id) {
  db.prepare('DELETE FROM portfolio_categories WHERE id = ?').run(id);
}

export function listPortfolioItems(db, categorySlug = '') {
  const sql = `
    SELECT items.*, categories.name AS category_name, categories.slug AS category_slug,
           artists.name AS artist_name
    FROM portfolio_items items
    JOIN portfolio_categories categories ON categories.id = items.category_id
    LEFT JOIN artists ON artists.id = items.artist_id
    ${categorySlug ? 'WHERE categories.slug = ?' : ''}
    ORDER BY items.shot_date DESC, items.id DESC
  `;
  return categorySlug ? db.prepare(sql).all(categorySlug) : db.prepare(sql).all();
}

export function getPortfolioItem(db, id) {
  return db.prepare(`
    SELECT items.*, categories.name AS category_name, categories.slug AS category_slug,
           artists.name AS artist_name
    FROM portfolio_items items
    JOIN portfolio_categories categories ON categories.id = items.category_id
    LEFT JOIN artists ON artists.id = items.artist_id
    WHERE items.id = ?
  `).get(id);
}

export function createPortfolioItem(db, payload) {
  return db.prepare(`
    INSERT INTO portfolio_items (
      category_id, artist_id, title, description, image_url, shot_date, location, featured
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    Number(payload.category_id),
    payload.artist_id ? Number(payload.artist_id) : null,
    payload.title,
    payload.description,
    payload.image_url,
    payload.shot_date,
    payload.location,
    payload.featured ? 1 : 0
  ).lastInsertRowid;
}

export function updatePortfolioItem(db, id, payload) {
  db.prepare(`
    UPDATE portfolio_items
    SET category_id = ?, artist_id = ?, title = ?, description = ?, image_url = ?,
        shot_date = ?, location = ?, featured = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(
    Number(payload.category_id),
    payload.artist_id ? Number(payload.artist_id) : null,
    payload.title,
    payload.description,
    payload.image_url,
    payload.shot_date,
    payload.location,
    payload.featured ? 1 : 0,
    id
  );
}

export function deletePortfolioItem(db, id) {
  db.prepare('DELETE FROM portfolio_items WHERE id = ?').run(id);
}
