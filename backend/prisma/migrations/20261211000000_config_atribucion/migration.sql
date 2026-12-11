-- Atribución del último cambio de configuración (quién/cuándo), para que dos
-- administradores no se pisen los valores (ej. el mensaje post-misión) en silencio.
ALTER TABLE "Configuracion" ADD COLUMN IF NOT EXISTS "actualizadoPor" TEXT;
ALTER TABLE "Configuracion" ADD COLUMN IF NOT EXISTS "actualizadoEn" TIMESTAMP(3);
