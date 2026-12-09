import 'dotenv/config';
import {PrismaClient} from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
    console.log("Iniciando carga de datos");

    // La contraseña del admin NUNCA va hardcodeada: se lee desde ADMIN_PASSWORD.
    // Definila en backend/.env (ver .env.example). Volver a correr el seed
    // actualiza la contraseña del administrador existente.
    const adminPassword = process.env.ADMIN_PASSWORD?.trim();
    if (!adminPassword || adminPassword.length < 8) {
        throw new Error("Definí ADMIN_PASSWORD (mínimo 8 caracteres) en backend/.env antes de correr el seed");
    }

    const saltosRound = 10;
    const hashedPassword = await bcrypt.hash(adminPassword, saltosRound);

    const adminExiste = await prisma.administrador.findUnique({
        where: {email: "admin@museo.com"}
    });

    if(!adminExiste){
        await prisma.administrador.create({
            data: {
                nombre: 'admin',
                email: 'admin@museo.com',
                password: hashedPassword
            }
        });
        console.log("Administrador creado");
    }else {
        await prisma.administrador.update({
            where: {id: adminExiste.id},
            data: {password: hashedPassword}
        });
        console.log("Administrador existente: contraseña actualizada desde ADMIN_PASSWORD");
    }
}

main()
    .catch((e) => {
        console.error("Error en el seed: ", e);
        process.exit(1);
    })
    .finally( async () => {
        await prisma.$disconnect();
    })
