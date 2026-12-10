-- Recorrido (M1): vueltas de visitantes por camino, con sala opcional.
-- Aditivo: los intentos previos quedan con recorridoId NULL (la lógica por
-- ventanas de tiempo sigue siendo el respaldo para el historial anterior).
CREATE TABLE IF NOT EXISTS "Recorrido" (
    "id" SERIAL NOT NULL,
    "visitanteId" INTEGER NOT NULL,
    "caminoId" INTEGER NOT NULL,
    "salaId" INTEGER,
    "estado" TEXT NOT NULL DEFAULT 'EN_CURSO',
    "inicio" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fin" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Recorrido_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "Recorrido_visitanteId_caminoId_estado_idx"
    ON "Recorrido"("visitanteId", "caminoId", "estado");

DO $$ BEGIN
    ALTER TABLE "Recorrido" ADD CONSTRAINT "Recorrido_visitanteId_fkey"
        FOREIGN KEY ("visitanteId") REFERENCES "Visitante"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "Recorrido" ADD CONSTRAINT "Recorrido_caminoId_fkey"
        FOREIGN KEY ("caminoId") REFERENCES "Camino"("id")
        ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "Recorrido" ADD CONSTRAINT "Recorrido_salaId_fkey"
        FOREIGN KEY ("salaId") REFERENCES "Sala"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "IntentoMision" ADD COLUMN IF NOT EXISTS "recorridoId" INTEGER;

DO $$ BEGIN
    ALTER TABLE "IntentoMision" ADD CONSTRAINT "IntentoMision_recorridoId_fkey"
        FOREIGN KEY ("recorridoId") REFERENCES "Recorrido"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
