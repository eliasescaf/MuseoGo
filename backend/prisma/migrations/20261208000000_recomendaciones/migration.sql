-- Recomendaciones del informe (diciembre 2026):
-- 1. Borrados seguros: Restrict donde hay historial de visitantes.
-- 2. Camino: imagen de portada y dificultad opcional.
-- 3. CaminoMision: un orden por misión dentro de cada camino.
-- 4. IntentoMision: modelo/prompt/latencia de la evaluación con IA.

-- Mision.objeto: CASCADE -> RESTRICT
ALTER TABLE "Mision" DROP CONSTRAINT IF EXISTS "Mision_objetoId_fkey";
ALTER TABLE "Mision" ADD CONSTRAINT "Mision_objetoId_fkey"
    FOREIGN KEY ("objetoId") REFERENCES "Objeto"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- IntentoMision.mision: CASCADE -> RESTRICT
ALTER TABLE "IntentoMision" DROP CONSTRAINT IF EXISTS "IntentoMision_misionId_fkey";
ALTER TABLE "IntentoMision" ADD CONSTRAINT "IntentoMision_misionId_fkey"
    FOREIGN KEY ("misionId") REFERENCES "Mision"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- CaminoCompletado.camino: CASCADE -> RESTRICT
ALTER TABLE "CaminoCompletado" DROP CONSTRAINT IF EXISTS "CaminoCompletado_caminoId_fkey";
ALTER TABLE "CaminoCompletado" ADD CONSTRAINT "CaminoCompletado_caminoId_fkey"
    FOREIGN KEY ("caminoId") REFERENCES "Camino"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- Camino: imagen y dificultad opcional
ALTER TABLE "Camino" ADD COLUMN IF NOT EXISTS "imagenUrl" TEXT;
ALTER TABLE "Camino" ADD COLUMN IF NOT EXISTS "dificultad" TEXT;

-- IntentoMision: trazabilidad de la IA
ALTER TABLE "IntentoMision" ADD COLUMN IF NOT EXISTS "modeloIA" TEXT;
ALTER TABLE "IntentoMision" ADD COLUMN IF NOT EXISTS "versionPrompt" TEXT;
ALTER TABLE "IntentoMision" ADD COLUMN IF NOT EXISTS "latenciaMs" INTEGER;

-- CaminoMision: orden único por camino
CREATE UNIQUE INDEX IF NOT EXISTS "CaminoMision_caminoId_orden_key"
    ON "CaminoMision"("caminoId", "orden");
