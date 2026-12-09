import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import caminosRoutes from './routes/caminos.routes';
import objetosRoutes from './routes/objetos.routes';
import misionesRoutes from './routes/misiones.routes';
import iaRoutes from './routes/ia.routes';
import visitantesRoutes from './routes/visitantes.routes';
import adminsRoutes from './routes/admins.routes';
import insigniasRoutes from './routes/insignias.routes';
import configuracionRoutes from './routes/configuracion.routes';
import salasRoutes from './routes/salas.routes';


const app = express()
const PORT = process.env.PORT || 3000;

if (!process.env.GROQ_API_KEY?.trim()) {
    console.warn("GROQ_API_KEY no configurada. El evaluador usará el modo de respaldo.");
}

if (!process.env.JWT_SECRET?.trim()) {
    console.warn("JWT_SECRET no configurada. Definila en las variables de entorno (en producción el login va a fallar).");
}


app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
    res.json({ message: 'API FUNCIONANDO!'})
})

app.get('/api/ping', (req, res) => {
    res.json({ status: 'pong', timestamp: new Date().toISOString() })
})

app.use('/api/caminos', caminosRoutes);
app.use('/api/objetos', objetosRoutes);
app.use('/api/misiones', misionesRoutes);
app.use('/api/ia', iaRoutes);
app.use('/api/visitantes', visitantesRoutes);
app.use('/api/admin', adminsRoutes);
app.use('/api/insignias', insigniasRoutes);
app.use('/api/config', configuracionRoutes);
app.use('/api/salas', salasRoutes);


app.listen(PORT, ()=> {
    console.log(`Servidor funcionando en el puerto ${PORT}`);
})