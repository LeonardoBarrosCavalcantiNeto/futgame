use tauri_plugin_sql::{Migration, MigrationKind};

const QUANTIDADE_SLOTS: u32 = 3;

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

fn migracoes() -> Vec<Migration> {
    vec![
        Migration {
            version: 1,
            description: "schema_inicial",
            sql: include_str!("../migrations/001_schema_inicial.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "clube_competicao",
            sql: include_str!("../migrations/002_clube_competicao.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 3,
            description: "atributos_opcionais",
            sql: include_str!("../migrations/003_atributos_opcionais.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 4,
            description: "escalacao",
            sql: include_str!("../migrations/004_escalacao.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 5,
            description: "lesao_gravidade",
            sql: include_str!("../migrations/005_lesao_gravidade.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 6,
            description: "taticas",
            sql: include_str!("../migrations/006_taticas.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 7,
            description: "emprestimos",
            sql: include_str!("../migrations/007_emprestimos.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 8,
            description: "financas_operacional",
            sql: include_str!("../migrations/008_financas_operacional.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 9,
            description: "sistema_mundial",
            sql: include_str!("../migrations/009_sistema_mundial.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 10,
            description: "competicao_etapas_json",
            sql: include_str!("../migrations/010_competicao_etapas_json.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 11,
            description: "identidade_externa",
            sql: include_str!("../migrations/011_identidade_externa.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 12,
            description: "identidade_basica_clube",
            sql: include_str!("../migrations/012_identidade_basica_clube.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 13,
            description: "acesso_competicao",
            sql: include_str!("../migrations/013_acesso_competicao.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 14,
            description: "etapa_suico",
            sql: include_str!("../migrations/014_etapa_suico.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 15,
            description: "titulos",
            sql: include_str!("../migrations/015_titulos.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 16,
            description: "grupos_fixos",
            sql: include_str!("../migrations/016_grupos_fixos.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 17,
            description: "origem_jogador",
            sql: include_str!("../migrations/017_origem_jogador.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 18,
            description: "propostas_cpu",
            sql: include_str!("../migrations/018_propostas_cpu.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 19,
            description: "instrucoes_jogador",
            sql: include_str!("../migrations/019_instrucoes_jogador.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 20,
            description: "base",
            sql: include_str!("../migrations/020_base.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 21,
            description: "patrocinios",
            sql: include_str!("../migrations/021_patrocinios.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 22,
            description: "estadio_categoria",
            sql: include_str!("../migrations/022_estadio_categoria.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 23,
            description: "evento_assistencia",
            sql: include_str!("../migrations/023_evento_assistencia.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 24,
            description: "competicao_estadual",
            sql: include_str!("../migrations/024_competicao_estadual.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 25,
            description: "clube_estadual",
            sql: include_str!("../migrations/025_clube_estadual.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 26,
            description: "negociacoes",
            sql: include_str!("../migrations/026_negociacoes.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 27,
            description: "competicao_modelo_calendario",
            sql: include_str!("../migrations/027_competicao_modelo_calendario.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 28,
            description: "competicao_rodadas_meio_semana",
            sql: include_str!("../migrations/028_competicao_rodadas_meio_semana.sql"),
            kind: MigrationKind::Up,
        },
    ]
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut sql = tauri_plugin_sql::Builder::new();
    for slot in 1..=QUANTIDADE_SLOTS {
        sql = sql.add_migrations(&format!("sqlite:futgame-slot{slot}.db"), migracoes());
    }

    tauri::Builder::default()
        .plugin(sql.build())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![greet])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
