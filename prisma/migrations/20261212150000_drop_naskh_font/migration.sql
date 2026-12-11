-- The Naskh card font was removed: shops that picked it move to the default.
UPDATE "Program" SET "cardFont" = 'modern' WHERE "cardFont" = 'naskh';
