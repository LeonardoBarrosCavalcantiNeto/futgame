import { z } from "zod";
import { CODIGO_PACK_REGEX } from "./codigo-externo";

/**
 * Manifesto do pack (Marco 8, 8.1a) — ver `Documentação/CONTRATO_DE_DADOS_PACK.md`.
 * Declara qual pack é, sua versão e suas dependências; o save registra
 * pack+versão da criação (8.1c) e o checksum é calculado pelo importador
 * único (8.5). Campo opcional no pack: formato 1/2 antigos seguem válidos.
 */
/**
 * Uma fonte de dados do pack (IA-2, estratégico §10): de onde vieram os dados
 * e em que termos podem ser usados. Opcional e aditivo — pack sem `fontes`
 * segue válido; fonte sem licença declarada não é presumida como livre.
 */
export const fonteDoManifestoSchema = z.strictObject({
  nome: z.string().min(1),
  url: z.string().min(1).optional(),
  conjunto: z.string().min(1).optional(),
  licenca: z.string().min(1).optional(),
  dataConsulta: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "a data da consulta deve ser AAAA-MM-DD")
    .optional(),
});

export const manifestoPackSchema = z
  .strictObject({
    id: z.string().regex(CODIGO_PACK_REGEX, "o id do pack deve ter o formato pack:<pais>:<slug>"),
    versao: z
      .string()
      .regex(/^\d+\.\d+\.\d+$/, "a versão do pack deve ser MAIOR.MENOR.CORRECAO (ex.: 1.0.0)"),
    nome: z.string().min(1),
    fontes: z.array(fonteDoManifestoSchema).optional(),
    dependencias: z
      .array(
        z
          .string()
          .regex(CODIGO_PACK_REGEX, "a dependência deve ser um id de pack (pack:<pais>:<slug>)"),
      )
      .optional(),
    checksum: z
      .string()
      .regex(/^[a-f0-9]{64}$/, "o checksum deve ser um sha256 hexadecimal (64 caracteres)")
      .optional(),
  })
  .superRefine((manifesto, ctx) => {
    const dependencias = manifesto.dependencias ?? [];
    if (dependencias.includes(manifesto.id)) {
      ctx.addIssue({
        code: "custom",
        message: "o pack não pode depender de si mesmo",
        path: ["dependencias"],
      });
    }
    if (new Set(dependencias).size !== dependencias.length) {
      ctx.addIssue({
        code: "custom",
        message: "há dependência repetida no manifesto",
        path: ["dependencias"],
      });
    }
  });

export type ManifestoPack = z.infer<typeof manifestoPackSchema>;
export type FonteDoManifesto = z.infer<typeof fonteDoManifestoSchema>;
