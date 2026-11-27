import {z} from 'zod';

const idSchema=z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);

export async function notify(db,recipient,kind,reference) {
  await db.execute('INSERT INTO notifications (recipient_id,kind,reference_id) VALUES (?,?,?)',[recipient,kind,reference]);
}

export function registerNotifications(api,pool,requireRole) {
  const customers=requireRole('customer');
  api.get('/notifications',customers,async(req,res)=>{
    const {before}=z.object({before:idSchema.optional()}).parse(req.query);
    const recipient=req.user.id;
    const [[unread]]=await pool.execute('SELECT COUNT(*) AS count FROM notifications WHERE recipient_id=? AND read_at IS NULL',[recipient]);
    const [rows]=await pool.execute(`SELECT id,kind,reference_id AS referenceId,read_at AS readAt,created_at AS createdAt FROM notifications
      WHERE recipient_id=? ${before?'AND id<?':''} ORDER BY id DESC LIMIT 26`,before?[recipient,before]:[recipient]);
    res.json({data:{items:rows.slice(0,25),unread:Number(unread.count),next:rows.length>25?rows[24].id:null}});
  });
  api.patch('/notifications/:id/read',customers,async(req,res)=>{
    const id=idSchema.parse(req.params.id);
    const [row]=await pool.execute('UPDATE notifications SET read_at=COALESCE(read_at,UTC_TIMESTAMP()) WHERE id=? AND recipient_id=?',[id,req.user.id]);
    if(!row.affectedRows)return res.status(404).json({error:'Notification unavailable.'});
    res.json({data:{id}});
  });
}
