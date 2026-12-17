VINELAND3_INSTRUMENT_CODE = "vineland3"
VINELAND3_INSTRUMENT_NAME = "Vineland-3"
RIAS2_INSTRUMENT_CODE = "rias2"
RIAS2_INSTRUMENT_NAME = "RIAS-2"
RAVLT_INSTRUMENT_CODE = "ravlt"
RAVLT_INSTRUMENT_NAME = "RAVLT"

INSTRUMENT_NAMES = {
    VINELAND3_INSTRUMENT_CODE: VINELAND3_INSTRUMENT_NAME,
    RIAS2_INSTRUMENT_CODE: RIAS2_INSTRUMENT_NAME,
    RAVLT_INSTRUMENT_CODE: RAVLT_INSTRUMENT_NAME,
}

PRIMARY_SCORE_LABELS = {
    VINELAND3_INSTRUMENT_CODE: "ABC",
    RIAS2_INSTRUMENT_CODE: "CIX",
    RAVLT_INSTRUMENT_CODE: "Total (A1-A5)",
}

INTERVIEW_COMPREHENSIVE = "interview_comprehensive"

VINELAND3_FORMS = (
    "interview_comprehensive",
    "interview_domains",
    "parent_caregiver_comprehensive",
    "parent_caregiver_domains",
    "teacher_comprehensive",
    "teacher_domains",
)

REQUIRED_SUBDOMAIN_CODES = frozenset(
    {
        "communication_receptive",
        "communication_expressive",
        "communication_written",
        "daily_living_personal",
        "daily_living_domestic",
        "daily_living_community",
        "socialization_interpersonal",
        "socialization_play_leisure",
        "socialization_coping",
    }
)

OPTIONAL_SUBDOMAIN_CODES = frozenset({"motor_gross", "motor_fine"})

ALL_SUBDOMAIN_CODES = REQUIRED_SUBDOMAIN_CODES | OPTIONAL_SUBDOMAIN_CODES

REQUIRED_DOMAIN_CODES = frozenset({"communication", "daily_living", "socialization"})
OPTIONAL_DOMAIN_CODES = frozenset({"motor"})
ALL_DOMAIN_CODES = REQUIRED_DOMAIN_CODES | OPTIONAL_DOMAIN_CODES

DOMAIN_LEVEL_FORMS = frozenset(
    {
        "interview_domains",
        "parent_caregiver_domains",
        "teacher_domains",
    }
)
COMPREHENSIVE_FORMS = frozenset(VINELAND3_FORMS) - DOMAIN_LEVEL_FORMS

RIAS2_FULL_BATTERY_FORM = "full_battery"
RIAS2_FORMS = (RIAS2_FULL_BATTERY_FORM,)

RIAS2_REQUIRED_SUBTEST_CODES = frozenset(
    {
        "verbal_reasoning",
        "guess_what",
        "odd_item_out",
        "what_is_missing",
    }
)

RIAS2_MEMORY_SUBTEST_CODES = frozenset({"verbal_memory", "nonverbal_memory"})

RIAS2_SPEEDED_SUBTEST_CODES = frozenset(
    {
        "speeded_processing_verbal",
        "speeded_processing_nonverbal",
    }
)

RIAS2_ALL_SUBTEST_CODES = (
    RIAS2_REQUIRED_SUBTEST_CODES | RIAS2_MEMORY_SUBTEST_CODES | RIAS2_SPEEDED_SUBTEST_CODES
)

RIAS2_REQUIRED_INDEX_CODES = frozenset({"cix", "vix", "nix"})
RIAS2_MEMORY_INDEX_CODES = frozenset({"cmx"})
RIAS2_SPEEDED_INDEX_CODES = frozenset({"spi"})
RIAS2_ALL_INDEX_CODES = (
    RIAS2_REQUIRED_INDEX_CODES | RIAS2_MEMORY_INDEX_CODES | RIAS2_SPEEDED_INDEX_CODES
)

RAVLT_FULL_FORM = "full_form"
RAVLT_FORMS = (RAVLT_FULL_FORM,)

RAVLT_TRIAL_CODES = ("a1", "a2", "a3", "a4", "a5", "b1", "a6", "a7")
RAVLT_INDICATOR_ORDER = (
    "a1",
    "a2",
    "a3",
    "a4",
    "a5",
    "b1",
    "a6",
    "a7",
    "r",
    "total",
    "alt",
    "ve",
    "ip",
    "ir",
)
RAVLT_CHART_LABELS = (
    "A1",
    "A2",
    "A3",
    "A4",
    "A5",
    "B1",
    "A6",
    "A7",
    "R",
    "ALT",
    "VE",
    "IP",
    "IR",
)
RAVLT_CHART_CODES = (
    "a1",
    "a2",
    "a3",
    "a4",
    "a5",
    "b1",
    "a6",
    "a7",
    "r",
    "alt",
    "ve",
    "ip",
    "ir",
)

RAVLT_INDICATOR_LABELS = {
    "a1": "A1",
    "a2": "A2",
    "a3": "A3",
    "a4": "A4",
    "a5": "A5",
    "b1": "B1",
    "a6": "A6",
    "a7": "A7",
    "r": "R",
    "total": "Total",
    "alt": "ALT",
    "ve": "VE",
    "ip": "IP",
    "ir": "IR",
}

# Nomes completos e função cognitiva reproduzidos da planilha licenciada (colunas A e F).
RAVLT_INDICATOR_FULL_NAMES = {
    "total": "Escore total",
    "alt": "Aprendizagem ao longo das tentativas",
    "ve": "Velocidade de esquecimento",
    "ip": "Interferência proativa",
    "ir": "Interferência retroativa",
}

RAVLT_INDICATOR_COGNITIVE_FUNCTIONS = {
    "a1": "Memória episódica verbal",
    "a2": "Memória episódica verbal",
    "a3": "Memória episódica verbal",
    "a4": "Memória episódica verbal",
    "a5": "Memória episódica verbal",
    "b1": "Lista de interferência (distrator)",
    "a6": "Memória episódica — evocação após interferência (retenção)",
    "a7": "Memória episódica — evocação tardia após 20 min (armazenamento)",
    "r": "Memória episódica de reconhecimento após 20 min",
    "total": "Memória episódica imediata",
    "alt": "Capacidade de reter e recuperar conteúdo",
    "ve": "Quanto conteúdo se mantém entre A6 e A7",
    "ip": "Influência do conteúdo anterior sobre o novo",
    "ir": "Influência do novo conteúdo sobre o anterior",
}

RAVLT_DERIVED_CODES = ("total", "alt", "ve", "ip", "ir")
RAVLT_RATIO_CODES = ("ve", "ip", "ir")

RAVLT_PERCENTILE_CLASSIFICATIONS = {
    "<5": "Inferior",
    "5": "Médio inferior",
    ">5/<25": "Médio inferior",
    "25": "Médio inferior",
    ">25/<50": "Médio",
    "50": "Médio",
    ">50/<75": "Médio",
    "75": "Médio superior",
    ">75/<95": "Médio superior",
    "95": "Superior",
    ">95": "Superior",
}

RAVLT_MIN_AGE_YEARS = 6
RAVLT_OPEN_AGE_NOTE = (
    "Idade de 80 anos ou mais: confirmar o limite superior de aplicação no manual licenciado."
)
RAVLT_CHART_NOTE = (
    "Séries Esperado (P50) e Mínimo (P25) reproduzidas da planilha, incluindo divergências "
    "conhecidas; use apenas como referência visual e confira no material licenciado."
)
RAVLT_STRUCTURAL_WARNING = (
    "Esta faixa etária preserva particularidades estruturais da planilha original, como células "
    "vazias, limites fora de ordem ou duplicados. A consulta reproduz a busca aproximada e os "
    "resultados devem ser conferidos no material licenciado."
)
