import { types } from "@neondatabase/serverless";

/*
 * Por padrão o driver do Neon converte colunas DATE em objetos Date (meia-noite UTC).
 * Toda a API e o frontend tratam datas como texto "YYYY-MM-DD" (comparações, recorrência,
 * contratos), então devolvemos o valor original do Postgres. Importado por auth.ts e pelo Worker.
 */
const DATE_OID = 1082;
types.setTypeParser(DATE_OID, (value: string) => value);

export const DATE_AS_TEXT = true;
