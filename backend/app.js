import express from 'express';
import { iniciar } from './src/db.js';
import { api } from './src/api.js';
const app = express();
app.disable('x-powered-by');
app.use(express.json({limit:'16kb'}));
app.use('/api', (req,res,next) => { res.set('Cache-Control','no-store'); next(); }, api);
app.use((req,res) => res.status(404).json({error:'Ruta inexistente'}));
app.use((err,req,res,next) => {
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({error:err.status ? err.message : 'Error interno'});
});
await iniciar();
app.listen(Number(process.env.PORT || 3001),'127.0.0.1',() => console.log('API MiBanco iniciada'));
