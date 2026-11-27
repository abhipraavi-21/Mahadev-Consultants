import {createApp} from './app.js';

const app=await createApp();
app.listen(Number(process.env.PORT??4000),process.env.HOST??'127.0.0.1');
