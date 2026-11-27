import {groups,serviceSlug} from '../lib/catalogue.js';

export async function seedCatalogue(connection) {
  for (const [category,,description,services] of groups) {
    for (const [name,price=null,gst=null,note=null] of services) {
      await connection.execute(
        'INSERT INTO services (category,slug,name,description,price_rupees,gst_percent,pricing_note) VALUES (?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE id=id',
        [category,serviceSlug(name),name,description,price,gst,note]
      );
    }
  }
}
