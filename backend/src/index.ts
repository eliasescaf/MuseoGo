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
import { prisma } from './prisma';


const app = express()
// Detrás del proxy de Render (1 salto): req.ip real para el rate-limit de la IA
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3000;

if (!process.env.GROQ_API_KEY?.trim()) {
    console.warn("GROQ_API_KEY no configurada. El evaluador usará el modo de respaldo.");
}

if (!process.env.JWT_SECRET?.trim()) {
    console.warn("JWT_SECRET no configurada. Definila en las variables de entorno (en producción el login va a fallar).");
}


// CORS restringido: las apps móviles no mandan Origin; en desarrollo se
// permite localhost/red local. Ningún origen web externo queda habilitado.
app.use(cors({
    origin: (origin, callback) => {
        if (!origin || /^https?:\/\/localhost(:\d+)?$/.test(origin) || /^https?:\/\/192\.168\.\d+\.\d+(:\d+)?$/.test(origin) || /^https?:\/\/10\.\d+\.\d+\.\d+(:\d+)?$/.test(origin)) {
            return callback(null, true);
        }
        return callback(null, false);
    }
}));
app.use(express.json());

app.get('/', (req, res) => {
    res.json({ message: 'API FUNCIONANDO!'})
})

// El ping consulta la base: mantiene despierto a Render y también despierta
// a Supabase (el workflow keep-render-alive depende de este endpoint).
app.get('/api/ping', async (req, res) => {
    try {
        await prisma.$queryRaw`SELECT 1`;
        res.json({ status: 'pong', db: 'ok', timestamp: new Date().toISOString() })
    } catch (error) {
        console.error("Ping a la base falló:", error);
        res.status(503).json({ status: 'error', db: 'down', timestamp: new Date().toISOString() })
    }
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