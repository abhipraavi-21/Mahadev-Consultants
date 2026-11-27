import {z} from 'zod';

export function registerActivity(api,pool,requireRole) {
  api.get('/activity',requireRole('admin','superadmin'),async(req,res)=>{
    const {before,action}=z.object({
      before:z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
      action:z.string().trim().max(60).regex(/^[a-z_.-]*$/i).default('')
    }).parse(req.query);
    const [rows]=await pool.execute(`SELECT a.id,a.action,a.entity_id AS entityId,u.name AS actor,a.created_at AS createdAt
      FROM audit_logs a JOIN users u ON u.id=a.actor_id WHERE (?='' OR LEFT(a.action,CHAR_LENGTH(?))=?)
      ${before?'AND a.id<?':''} ORDER BY a.id DESC LIMIT 26`,[action,action,action,...(before?[before]:[])]);
    res.json({data:{items:rows.slice(0,25),next:rows.length>25?rows[24].id:null}});
  });
}
