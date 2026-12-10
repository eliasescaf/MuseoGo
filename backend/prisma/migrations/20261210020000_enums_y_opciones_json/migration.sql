-- M3/M4: enums de Prisma para los estados/tipos que eran texto libre,
-- y opciones de trivia como JSONB en vez de texto serializado.
-- Los valores existentes ya son miembros válidos (verificado antes de migrar).

CREATE TYPE "TipoMision" AS ENUM ('QR_OBJETO', 'TRIVIA', 'EXPLICACION', 'ACERTIJO');
ALTER TABLE "Mision" ALTER COLUMN "tipo" TYPE "TipoMision" USING "tipo"::"TipoMision";

CREATE TYPE "EstadoSala" AS ENUM ('ESPERANDO', 'EN_JUEGO', 'FINALIZADA');
ALTER TABLE "Sala" ALTER COLUMN "estado" DROP DEFAULT;
ALTER TABLE "Sala" ALTER COLUMN "estado" TYPE "EstadoSala" USING "estado"::"EstadoSala";
ALTER TABLE "Sala" ALTER COLUMN "estado" SET DEFAULT 'ESPERANDO';

CREATE TYPE "TipoInsignia" AS ENUM ('SIN_PISTAS', 'PERFECTO', 'SIN_FALLOS');
ALTER TABLE "Insignia" ALTER COLUMN "tipo" TYPE "TipoInsignia" USING "tipo"::"TipoInsignia";

ALTER TABLE "Mision" ALTER COLUMN "opciones" TYPE JSONB
    USING (CASE WHEN "opciones" IS NULL THEN NULL ELSE "opciones"::jsonb END);
