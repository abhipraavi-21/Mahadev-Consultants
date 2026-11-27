'use client';
import {useState} from 'react';
import Link from 'next/link';
import {api} from './ui.jsx';
import {CheckoutAvailability} from './checkout.jsx';
import {useEndpoint} from './use-endpoint.js';

const format = new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'});
const price = value=>format.format(value/100);

export function Storefront() {
  const [page,setPage]=useState(1);
  const [category,setCategory]=useState('');
  const categories=useEndpoint('/store/categories');
  const products=useEndpoint('/store/products?'+new URLSearchParams({page,category}));
  if(!products.loading&&!products.error&&!category&&page===1&&!products.data.length)return null;
  return <section className="braceletCatalogue">
    {categories.data.length>0&&<label className="storeCategory">Bracelet category<select value={category} onChange={event=>{setCategory(event.target.value);setPage(1);}}>
      <option value="">All bracelets</option>{categories.data.map(item=><option key={item}>{item}</option>)}
    </select></label>}
    {products.loading?<p role="status">Loading bracelets…</p>:products.error?<p role="alert">{products.error}</p>:products.data.length===0?<p>No bracelets match this category.</p>:
      <div className="cardGrid">{products.data.map(product=><Link className="serviceCard" href={'/bracelets/'+product.slug} key={product.id}>
        {(product.imageUrl||product.gallery?.[0])&&<img className="productImage" src={product.imageUrl||product.gallery[0]} alt={product.name} loading="lazy"/>}
        <h3>{product.name}</h3><p>{product.pricePaise===null?'Enquire about availability':'From '+price(product.pricePaise)}</p>
      </Link>)}</div>}
    <div className="actions result">
      {page>1&&<button className="button" onClick={()=>setPage(page-1)} disabled={products.loading}>Previous</button>}
      {products.hasMore&&<button className="button" onClick={()=>setPage(page+1)}>Next</button>}
    </div>
  </section>;
}

function ProductGallery({item}) {
  const [selection,setSelection]=useState(0);
  const photos=[...new Set([item.imageUrl,...(item.gallery??[])].filter(Boolean))];
  if(!photos.length)return null;
  return <div className="productGallery">
    <img className="productImage" src={photos[selection]} alt={item.name+' · view '+(selection+1)}/>
    {photos.length>1&&<div className="galleryThumbnails" aria-label="Product photos">
      {photos.map((photo,index)=><button key={photo} type="button" aria-label={'Show product photo '+(index+1)} aria-pressed={selection===index} onClick={()=>setSelection(index)}>
        <img src={photo} alt="" loading="lazy"/>
      </button>)}
    </div>}
  </div>;
}

export function ProductDetail({slug}) {
  const product=useEndpoint('/store/products/'+encodeURIComponent(slug));
  const session=useEndpoint('/session');
  const [state,setState]=useState({});
  async function add(event) {
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    setState({busy:true});
    try {
      await api('/cart/'+data.get('variant'),{method:'PUT',body:JSON.stringify({quantity:Number(data.get('qty'))})});
      setState({success:true});
    }catch(error){setState({error:error.message});}
  }
  if(product.loading)return <p role="status">Loading bracelet…</p>;
  if(product.error)return <p role="alert">{product.error}</p>;
  const item=product.data;
  return <section className="split">
    <ProductGallery key={item.id} item={item}/>
    <div>{item.category&&<p className="eyebrow">{item.category}</p>}<h2>{item.name}</h2><p>{item.description}</p>
      {item.variants.length===0?<p>Contact the practice for available options.</p>:session.data?.role!=='customer'?<Link className="textLink" href="/login">Sign in to add a bracelet to your cart</Link>:
        <form className="form" onSubmit={add}>
          <label>Variation<select name="variant" required defaultValue=""><option value="">Choose a variation</option>{item.variants.map(variant=><option key={variant.id} value={variant.id} disabled={!variant.inStock}>
            {variant.label} · {price(variant.pricePaise)} {Number(variant.gst)?'+ '+Number(variant.gst)+'% GST':''}{variant.inStock?'':' · Out of stock'}
          </option>)}</select></label>
          <label>Quantity<input type="number" name="qty" min="1" max="99" defaultValue="1" required/></label>
          <button className="button" disabled={state.busy}>Save to cart</button>
        </form>}
      {state.success&&<p role="status">Quantity saved. <Link className="textLink" href="/cart">View cart</Link>.</p>}
      {state.error&&<p role="alert">{state.error}</p>}
    </div>
  </section>;
}

export function Cart() {
  const session=useEndpoint('/session');
  const cart=useEndpoint(session.data?.role==='customer'?'/cart':null);
  const [state,setState]=useState({});
  async function update(id,quantity) {
    setState({busy:true});
    try {
      await api('/cart/'+id,{method:'PUT',body:JSON.stringify({quantity})});
      cart.reload();
      setState({});
    }catch(error){setState({error:error.message});}
  }
  if(session.loading||session.data?.role==='customer'&&cart.loading)return <p className="cartNotice" role="status">Loading your cart…</p>;
  if(session.error||cart.error)return <p className="cartNotice" role="alert">{session.error||cart.error}</p>;
  if(session.data?.role!=='customer')return <div className="cartNotice">
    <Link className="button" href="/login">Sign in to see your cart</Link>
    <Link className="textLink" href="/bracelets">Browse bracelets</Link>
  </div>;
  const {lines=[],subtotal,tax}=cart.data;
  if(!lines.length)return <div className="cartNotice"><p>Your cart is empty.</p><Link className="button" href="/bracelets">Browse bracelets</Link></div>;
  return <section>
    {state.error&&<p role="alert">{state.error}</p>}
      <div className="tableScroll"><table><thead><tr><th>Bracelet</th><th>Unit price</th><th>Quantity</th><th>Subtotal</th></tr></thead><tbody>
        {lines.map(line=><tr key={line.id}><td><Link className="textLink" href={'/bracelets/'+line.slug}>{line.name}</Link><small>{line.label}</small>{!line.available&&<small>Currently unavailable in this quantity.</small>}</td>
          <td>{price(line.pricePaise)}</td><td><form className="quickForm" onSubmit={event=>{event.preventDefault();update(line.id,Number(new FormData(event.currentTarget).get('qty')));}}>
            <input aria-label={'Quantity for '+line.name+' '+line.label} type="number" name="qty" min="1" max="99" defaultValue={line.quantity} required/>
            <button className="button" disabled={state.busy}>Update</button>
            <button type="button" disabled={state.busy} onClick={()=>update(line.id,0)}>Remove</button>
          </form></td><td>{price(line.subtotal)}</td></tr>)}
      </tbody></table></div>
      <p>Available items {price(subtotal)} · GST {price(tax)}</p>
      <p><strong>Total before shipping {price(subtotal+tax)}</strong></p>
      <CheckoutAvailability hasItems={lines.every(line=>line.available)}/>
    <Link className="button" href="/bracelets">Browse bracelets</Link>
  </section>;
}

function VariantEditor({productId}) {
  const variants=useEndpoint('/inventory/products/'+productId+'/variants');
  const [selection,setSelection]=useState('');
  const [state,setState]=useState({});
  const item=variants.data.find(variant=>String(variant.id)===selection);
  async function submit(event) {
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    setState({busy:true});
    try{
      const {data}=await api(item?'/inventory/variants/'+item.id:'/inventory/products/'+productId+'/variants',{
        method:item?'PUT':'POST',body:JSON.stringify({
          sku:form.get('sku'),label:form.get('label'),pricePaise:Math.round(Number(form.get('price'))*100),
          gst:Number(form.get('gst')),stock:Number(form.get('stock')),lowStock:Number(form.get('low')),active:form.get('active')==='on'
        })
      });
      setSelection(String(data.id));
      variants.reload();
      setState({message:'Variation saved.'});
    }catch(error){setState({error:error.message});}
  }
  return <div className="result">
    <h3>Variations and stock</h3>
    {variants.error&&<p role="alert">{variants.error}</p>}
    <label>SKU<select value={selection} onChange={event=>{setSelection(event.target.value);setState({});}} disabled={variants.loading}>
      <option value="">New variation</option>{variants.data.map(variant=><option key={variant.id} value={variant.id}>{variant.sku} · {variant.stock} in stock{variant.stock<=variant.lowStock?' · Low stock':''}</option>)}
    </select></label>
    {!variants.loading&&<form key={item?.id??'new'} className="form result" onSubmit={submit}>
      <div className="formColumns">
        <label>SKU code<input name="sku" required maxLength={60} defaultValue={item?.sku}/></label>
        <label>Variation label<input name="label" required maxLength={120} defaultValue={item?.label} placeholder="Bead size, wrist size or finish"/></label>
        <label>Price (₹)<input type="number" name="price" min=".01" max="1000000" step=".01" defaultValue={item&&item.pricePaise/100} required/></label>
        <label>GST (%)<input type="number" name="gst" min="0" max="100" step=".01" defaultValue={item?.gst??0} required/></label>
        <label>Stock quantity<input type="number" name="stock" min="0" max="1000000" defaultValue={item?.stock??0} required/></label>
        <label>Low-stock threshold<input type="number" name="low" min="0" max="100000" defaultValue={item?.lowStock??0} required/></label>
      </div>
      <label className="checkbox"><input type="checkbox" name="active" defaultChecked={item?Boolean(item.active):true}/> Available for sale</label>
      <button className="button" disabled={state.busy}>Save variation</button>
    </form>}
    {state.message&&<p role="status">{state.message}</p>}
    {state.error&&<p role="alert">{state.error}</p>}
  </div>;
}

export function InventoryManager() {
  const products=useEndpoint('/inventory/products');
  const [selection,setSelection]=useState('');
  const [state,setState]=useState({});
  const item=products.data.find(product=>String(product.id)===selection);
  async function submit(event) {
    event.preventDefault();
    const fields=new FormData(event.currentTarget);
    setState({busy:true});
    try{
      const {data}=await api('/inventory/products'+(item?'/'+item.id:''),{method:item?'PUT':'POST',body:JSON.stringify({
        name:fields.get('name'),slug:fields.get('slug'),description:fields.get('description'),
        imageUrl:fields.get('image')||null,visible:fields.get('visible')==='on',category:fields.get('category'),gallery:fields.get('gallery').split(/\r?\n/).map(line=>line.trim()).filter(Boolean)
      })});
      products.reload();
      setSelection(String(data.id));
      setState({message:'Product saved.'});
    }catch(error){setState({error:error.message});}
  }
  return <section id="inventory" className="rule">
    <h2>Bracelet inventory</h2>
    {products.error&&<p role="alert">{products.error}</p>}
    <label>Catalogue product<select value={selection} onChange={event=>{setSelection(event.target.value);setState({});}} disabled={products.loading}>
      <option value="">New product</option>{products.data.map(product=><option key={product.id} value={product.id}>{product.name}{product.visible?'':' · Draft'}</option>)}
    </select></label>
    {!products.loading&&<form key={item?.id??'new'} className="form result" onSubmit={submit}>
      <label>Product name<input required name="name" maxLength={160} defaultValue={item?.name}/></label>
      <label>URL slug<input required name="slug" maxLength={120} defaultValue={item?.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="bracelet-name"/></label>
      <label>Description<textarea name="description" required maxLength={4000} defaultValue={item?.description}/></label>
      <label>Category<input name="category" maxLength={80} defaultValue={item?.category??''}/></label>
      <label>Approved cover image URL<input name="image" type="url" maxLength={500} defaultValue={item?.imageUrl??''}/></label>
      <label>Additional photo URLs <small>Up to six HTTPS URLs, one per line.</small><textarea name="gallery" rows={4} maxLength={3006} defaultValue={item?.gallery?.join('\n')??''}/></label>
      <label className="checkbox"><input type="checkbox" name="visible" defaultChecked={Boolean(item?.visible)}/> Publish to bracelet catalogue</label>
      <button className="button" disabled={state.busy}>Save product</button>
    </form>}
    {state.message&&<p role="status">{state.message}</p>}
    {state.error&&<p role="alert">{state.error}</p>}
    {item&&<VariantEditor key={item.id} productId={item.id}/>}
  </section>;
}
