import { ativarSlot, getDb, getSlotAtivo } from "./db";
import { importarPackOrquestrado } from "./orquestrador-de-pack";
import { saveRepositorio, VERSAO_SCHEMA } from "./repositorios/save-repositorio";
import type { Pack } from "../core/pack/schema-pack";
import type { Save } from "../core/modelos/save";

const DATA_INICIAL = "2027-01-01";
const DATA_INICIAL_EUROPEIA = "2027-08-01";

/** Estreia da carreira (9.48): pack europeu começa em 1/ago; demais, 1/jan. */
export function dataInicialDoPack(pack: Pack): string {
  return pack.paises?.some((pais) => pais.modelo === "europeia")
    ? DATA_INICIAL_EUROPEIA
    : DATA_INICIAL;
}

/** Mensagem amigável para erros de save (slot vazio/corrompido/versão), sem jargão de banco. */
export function mensagemAmigavelDeSave(erro: unknown): string {
  const mensagem = erro instanceof Error ? erro.message : String(erro);
  if (mensagem.includes("está vazio")) return "Este slot está vazio.";
  if (mensagem.includes("versão mais nova")) return mensagem;
  if (mensagem.includes("não tem clube")) {
    return "Este save está incompleto (sem clube). Apague o slot e comece uma nova carreira.";
  }
  return "Não foi possível carregar este save. Ele pode estar corrompido — apague o slot e comece uma nova carreira.";
}

export async function novoJogo(
  slot: number,
  pack: Pack,
  nomeTreinador: string,
  nomeClube: string,
): Promise<Save> {
  if (!pack.clubes.some((c) => c.nome === nomeClube)) {
    throw new Error(`O clube "${nomeClube}" não existe no pack.`);
  }

  await ativarSlot(slot);
  if (await saveRepositorio.buscarDoSlotAtivo()) {
    throw new Error(`O slot ${slot} já está ocupado.`);
  }

  try {
    // Criação de carreira passa pelo orquestrador (8.5): manifesto,
    // estrutura e checksum validados antes de qualquer escrita.
    await importarPackOrquestrado(await getDb(), pack);
    const db = await getDb();
    const clubes = await db.select<{ id: number }[]>("SELECT id FROM clubes WHERE nome = $1", [
      nomeClube,
    ]);
    await saveRepositorio.criar({
      slot,
      nomeTreinador,
      clubeId: clubes[0].id,
      dataJogo: dataInicialDoPack(pack),
      versaoSchema: VERSAO_SCHEMA,
    });
  } catch (erro) {
    await saveRepositorio.apagarSlot(slot);
    throw erro;
  }

  const save = await saveRepositorio.buscarDoSlotAtivo();
  if (!save) throw new Error("Falha ao criar o save.");
  return save;
}

export async function carregarJogo(slot: number): Promise<Save> {
  await ativarSlot(slot);
  const save = await saveRepositorio.buscarDoSlotAtivo();
  if (!save) throw new Error(`O slot ${slot} está vazio.`);
  if (save.versaoSchema > VERSAO_SCHEMA) {
    throw new Error("Este save foi criado por uma versão mais nova do jogo.");
  }
  return save;
}

export async function salvarJogo(dataJogo: string): Promise<void> {
  if (getSlotAtivo() === null) throw new Error("Nenhum jogo carregado.");
  await saveRepositorio.atualizarDataJogo(dataJogo);
}

/** Cria um jogo novo no slot, apagando antes qualquer save que já esteja nele. */
export async function recomecarJogo(
  slot: number,
  pack: Pack,
  nomeTreinador: string,
  nomeClube: string,
): Promise<Save> {
  await ativarSlot(slot);
  // Limpeza incondicional: um recomeço anterior que falhou no meio pode ter
  // apagado o save mas deixado o resto das tabelas — importar por cima disso
  // duplicaria clubes/competições.
  await saveRepositorio.apagarSlot(slot);
  return novoJogo(slot, pack, nomeTreinador, nomeClube);
}
