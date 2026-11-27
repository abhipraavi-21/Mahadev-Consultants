export function visibleServices(db) {
  return db.query('SELECT id,category,slug,name,description,price_rupees,gst_percent,pricing_note,available FROM services WHERE available=TRUE ORDER BY id').then(([rows])=>rows);
}

export function visibleContent(db,locale,slugs) {
  const placeholders=slugs.map(()=>'?').join(',');
  return db.execute(`SELECT slug,locale,published AS document FROM content_pages WHERE locale IN ('en',?) AND published IS NOT NULL
    AND slug IN (${placeholders}) ORDER BY locale=?`,[locale,...slugs,locale]).then(([rows])=>rows);
}
