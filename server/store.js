import {z} from 'zod';

const id=z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const productInput=z.object({
  slug:z.string().max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name:z.string().trim().min(2).max(160),
  description:z.string().trim().min(2).max(4000),
  imageUrl:z.url({protocol:/^https$/}).max(500).nullable(),
  visible:z.boolean(),
  category:z.string().trim().max(80).optional(),
  gallery:z.array(z.url({protocol:/^https$/}).max(500)).max(6).optional()
}).strict();
const variantInput=z.object({
  sku:z.string().trim().min(2).max(60),
  label:z.string().trim().min(2).max(120),
  pricePaise:z.number().int().min(1).max(100_000_000),
  gst:z.number().min(0).max(100),
  stock:z.number().int().min(0).max(1_000_000),
  lowStock:z.number().int().min(0).max(100_000),
  active:z.boolean()
}).strict();
const columns=`p.id,p.slug,p.name,p.description,p.image_url AS imageUrl,p.visible,COALESCE(m.category,'') AS category,m.gallery`;
const products='products p LEFT JOIN product_presentation m ON m.product_id=p.id';
const variantColumns='v.id,v.product_id AS productId,v.sku,v.label,v.price_paise AS pricePaise,v.gst_percent AS gst,v.stock,v.low_stock AS lowStock,v.active';
const error=(status,publicMessage)=>Object.assign(new Error(publicMessage),{status,publicMessage});
const isDuplicate=err=>err.code==='ER_DUP_ENTRY';

export function registerStore(api,pool,requireRole) {
  const managers=requireRole('admin','superadmin');
  const customer=requireRole('customer');

  api.get('/store/categories',async(_req,res)=>{
    const [rows]=await pool.query("SELECT DISTINCT m.category FROM product_presentation m JOIN products p ON p.id=m.product_id WHERE p.visible AND m.category<>'' ORDER BY m.category");
    res.json({data:rows.map(row=>row.category)});
  });
  api.get('/store/products',async (req,res)=>{
    const {page,category}=z.object({page:z.coerce.number().int().min(1).max(10000).default(1),category:z.string().trim().max(80).default('')}).parse(req.query);
    const [rows]=await pool.execute(`SELECT ${columns},(
      SELECT MIN(v.price_paise) FROM product_variants v WHERE v.product_id=p.id AND v.active=TRUE
      ) AS pricePaise FROM ${products} WHERE p.visible=TRUE ${category?'AND m.category=?':''} ORDER BY p.id DESC LIMIT 25 OFFSET ?`,[...(category?[category]:[]),(page-1)*24]);
    res.json({data:rows.slice(0,24),hasMore:rows.length>24});
  });
  api.get('/store/products/:slug',async (req,res)=>{
    const slug=productInput.shape.slug.parse(req.params.slug);
    const [[product]]=await pool.execute(`SELECT ${columns} FROM ${products} WHERE p.slug=? AND p.visible=TRUE`,[slug]);
    if(!product)throw error(404,'Product unavailable.');
    const [variants]=await pool.execute('SELECT id,label,price_paise AS pricePaise,gst_percent AS gst,stock>0 AS inStock FROM product_variants WHERE product_id=? AND active=TRUE ORDER BY id',[product.id]);
    res.json({data:{...product,variants}});
  });
  api.get('/inventory/products',managers,async (_req,res)=>{
    const [rows]=await pool.query(`SELECT ${columns} FROM ${products} ORDER BY p.id DESC LIMIT 200`);
    res.json({data:rows});
  });
  async function saveProduct(row,productId) {
    const connection=await pool.getConnection();
    try {
      await connection.beginTransaction();
      const args=[row.slug,row.name,row.description,row.imageUrl,row.visible];
      if(productId===undefined){
        const [insert]=await connection.execute('INSERT INTO products (slug,name,description,image_url,visible) VALUES (?,?,?,?,?)',args);
        productId=insert.insertId;
      }else{
        const [update]=await connection.execute('UPDATE products SET slug=?,name=?,description=?,image_url=?,visible=? WHERE id=?',[...args,productId]);
        if(!update.affectedRows)throw error(404,'Product unavailable.');
      }
      if(row.category!==undefined||row.gallery!==undefined){
        const [[previous]]=await connection.execute('SELECT category,gallery FROM product_presentation WHERE product_id=?',[productId]);
        const category=row.category??previous?.category??'';
        const gallery=JSON.stringify([...new Set(row.gallery??previous?.gallery??[])]);
        await connection.execute('INSERT INTO product_presentation (product_id,category,gallery) VALUES (?,?,?) ON DUPLICATE KEY UPDATE category=?,gallery=?',
          [productId,category,gallery,category,gallery]);
      }
      await connection.commit();
      return productId;
    }catch(err){
      await connection.rollback();
      if(isDuplicate(err))throw error(409,'This product URL is already in use.');
      throw err;
    }finally{connection.release();}
  }
  api.post('/inventory/products',managers,async (req,res)=>{
    const id=await saveProduct(productInput.parse(req.body));
    res.status(201).json({data:{id}});
  });
  api.put('/inventory/products/:id',managers,async (req,res)=>{
    const product=await saveProduct(productInput.parse(req.body),id.parse(req.params.id));
    res.json({data:{id:product}});
  });
  api.get('/inventory/products/:id/variants',managers,async (req,res)=>{
    const product=id.parse(req.params.id);
    const [rows]=await pool.execute(`SELECT ${variantColumns} FROM product_variants v WHERE v.product_id=? ORDER BY v.id`,[product]);
    res.json({data:rows});
  });
  api.post('/inventory/products/:id/variants',managers,async (req,res)=>{
    const product=id.parse(req.params.id);
    const row=variantInput.parse(req.body);
    const args=[row.sku,row.label,row.pricePaise,row.gst,row.stock,row.lowStock,row.active];
    try{
      const [result]=await pool.execute(`INSERT INTO product_variants (product_id,sku,label,price_paise,gst_percent,stock,low_stock,active)
        SELECT id,?,?,?,?,?,?,? FROM products WHERE id=?`,[...args,product]);
      if(!result.affectedRows)throw error(404,'Product unavailable.');
      res.status(201).json({data:{id:result.insertId}});
    }catch(err){if(isDuplicate(err))throw error(409,'This SKU is already in use.');throw err;}
  });
  api.put('/inventory/variants/:id',managers,async (req,res)=>{
    const variant=id.parse(req.params.id);
    const row=variantInput.parse(req.body);
    try{
      const [result]=await pool.execute('UPDATE product_variants SET sku=?,label=?,price_paise=?,gst_percent=?,stock=?,low_stock=?,active=? WHERE id=?',
        [row.sku,row.label,row.pricePaise,row.gst,row.stock,row.lowStock,row.active,variant]);
      if(!result.affectedRows)throw error(404,'Variation unavailable.');
      res.json({data:{id:variant}});
    }catch(err){if(isDuplicate(err))throw error(409,'This SKU is already in use.');throw err;}
  });
  api.get('/cart',customer,async (req,res)=>{
    const [rows]=await pool.execute(`SELECT c.variant_id AS id,c.quantity,p.name,p.slug,v.label,v.price_paise AS pricePaise,
      v.gst_percent AS gst, (p.visible AND v.active AND v.stock>=c.quantity) AS available
      FROM cart_items c JOIN product_variants v ON v.id=c.variant_id JOIN products p ON p.id=v.product_id
      WHERE c.customer_id=? ORDER BY c.updated_at DESC,c.variant_id`,[req.user.id]);
    const lines=rows.map(row=>{
      const subtotal=row.quantity*row.pricePaise;
      return {...row,subtotal,tax:Math.round(subtotal*Number(row.gst)/100)};
    });
    const total=lines.reduce((sum,line)=>line.available?{subtotal:sum.subtotal+line.subtotal,tax:sum.tax+line.tax}:sum,{subtotal:0,tax:0});
    res.json({data:{lines,...total}});
  });
  api.put('/cart/:variant',customer,async (req,res)=>{
    const variant=id.parse(req.params.variant);
    const {quantity}=z.object({quantity:z.number().int().min(0).max(99)}).strict().parse(req.body);
    if(!quantity){
      await pool.execute('DELETE FROM cart_items WHERE customer_id=? AND variant_id=?',[req.user.id,variant]);
    }else{
      const [result]=await pool.execute(`INSERT INTO cart_items (customer_id,variant_id,quantity)
        SELECT ?,v.id,? FROM product_variants v JOIN products p ON p.id=v.product_id
        WHERE v.id=? AND v.active=TRUE AND p.visible=TRUE AND v.stock>=?
        ON DUPLICATE KEY UPDATE quantity=?`,[req.user.id,quantity,variant,quantity,quantity]);
      if(!result.affectedRows)throw error(409,'The selected quantity is currently unavailable.');
    }
    res.json({data:{id:variant,quantity}});
  });
}
