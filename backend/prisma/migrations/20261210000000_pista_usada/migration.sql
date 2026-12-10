-- PistaUsada (S6): el uso de pista lo registra el servidor contra el token
-- del visitante; la evaluación ya no le cree el usoPista al cuerpo del pedido.
CREATE TABLE IF NOT EXISTS "PistaUsada" (
    "id" SERIAL NOT NULL,
    "visitanteId" INTEGER NOT NULL,
    "misionId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PistaUsada_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "PistaUsada_visitanteId_misionId_idx"
    ON "PistaUsada"("visitanteId", "misionId");

DO $$ BEGIN
    ALTER TABLE "PistaUsada" ADD CONSTRAINT "PistaUsada_visitanteId_fkey"
        FOREIGN KEY ("visitanteId") REFERENCES "Visitante"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "PistaUsada" ADD CONSTRAINT "PistaUsada_misionId_fkey"
        FOREIGN KEY ("misionId") REFERENCES "Mision"("id")
        ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
