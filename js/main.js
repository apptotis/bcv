document.addEventListener('DOMContentLoaded', () => {
    
    // 1. Navbar Scroll Effect
    const navbar = document.getElementById('navbar');
    
    window.addEventListener('scroll', () => {
        if (window.scrollY > 20) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    });

    // 2. Menu Drawer Toggle & Dropdown Interaction
    const hamburgerTrigger = document.getElementById('hamburger-trigger');
    const drawerMenu = document.getElementById('drawer-menu');
    const drawerOverlay = document.getElementById('drawer-overlay');
    const dropdownToggle = document.getElementById('dropdown-toggle');
    const dropdownMenu = document.getElementById('dropdown-menu');
    const drawerCloseBtn = document.getElementById('drawer-close-btn');

    function toggleMenu() {
        if (!drawerMenu || !hamburgerTrigger || !drawerOverlay) return;
        const isOpen = drawerMenu.classList.toggle('is-open');
        hamburgerTrigger.classList.toggle('is-active');
        drawerOverlay.classList.toggle('is-open');
        
        // Accessibility updates
        hamburgerTrigger.setAttribute('aria-expanded', isOpen);
        
        if (isOpen) {
            document.body.style.overflow = 'hidden'; // Prevent background scrolling
        } else {
            document.body.style.overflow = ''; // Restore scrolling
        }
    }

    if (hamburgerTrigger) hamburgerTrigger.addEventListener('click', toggleMenu);
    if (drawerOverlay) drawerOverlay.addEventListener('click', toggleMenu);
    if (drawerCloseBtn) drawerCloseBtn.addEventListener('click', toggleMenu);

    // Dropdown toggle inside the drawer
    if (dropdownToggle && dropdownMenu) {
        dropdownToggle.addEventListener('click', (e) => {
            e.preventDefault();
            dropdownToggle.classList.toggle('is-active');
            dropdownMenu.classList.toggle('is-open');
        });
    }

    const dropdownEquipasToggle = document.getElementById('dropdown-equipas-toggle');
    const dropdownEquipasMenu = document.getElementById('dropdown-equipas-menu');
    if (dropdownEquipasToggle && dropdownEquipasMenu) {
        dropdownEquipasToggle.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropdownEquipasToggle.classList.toggle('is-active');
            dropdownEquipasMenu.classList.toggle('is-open');
        });
    }

    const dropdownAgendaToggle = document.getElementById('dropdown-agenda-toggle');
    const dropdownAgendaMenu = document.getElementById('dropdown-agenda-menu');
    if (dropdownAgendaToggle && dropdownAgendaMenu) {
        dropdownAgendaToggle.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropdownAgendaToggle.classList.toggle('is-active');
            dropdownAgendaMenu.classList.toggle('is-open');
        });
    }

    const dropdownResultadosToggle = document.getElementById('dropdown-resultados-toggle');
    const dropdownResultadosMenu = document.getElementById('dropdown-resultados-menu');
    if (dropdownResultadosToggle && dropdownResultadosMenu) {
        dropdownResultadosToggle.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropdownResultadosToggle.classList.toggle('is-active');
            dropdownResultadosMenu.classList.toggle('is-open');
        });
    }

    const dropdownClassificacoesToggle = document.getElementById('dropdown-classificacoes-toggle');
    const dropdownClassificacoesMenu = document.getElementById('dropdown-classificacoes-menu');
    if (dropdownClassificacoesToggle && dropdownClassificacoesMenu) {
        dropdownClassificacoesToggle.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropdownClassificacoesToggle.classList.toggle('is-active');
            dropdownClassificacoesMenu.classList.toggle('is-open');
        });
    }

    // Close drawer when clicking links (excluding expander targets)
    const menuLinks = document.querySelectorAll('.drawer-link, .drawer-dropdown-link');
    menuLinks.forEach(link => {
        const href = link.getAttribute('href');
        if (href === 'clube.html' || href === '#clube' || href === '/clube.html') {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                if (dropdownToggle) dropdownToggle.click();
            });
        } else {
            link.addEventListener('click', () => {
                if (drawerMenu && drawerMenu.classList.contains('is-open')) {
                    toggleMenu();
                }
            });
        }
    });

    // Close on Escape key press
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && drawerMenu && drawerMenu.classList.contains('is-open')) {
            toggleMenu();
        }
    });

    // 3. Scroll Reveal Animations
    const revealElements = document.querySelectorAll('.reveal');

    const revealFunction = () => {
        const windowHeight = window.innerHeight;
        const elementVisible = 100;

        revealElements.forEach(element => {
            const elementTop = element.getBoundingClientRect().top;
            if (elementTop < windowHeight - elementVisible) {
                element.classList.add('active');
            }
        });
    };

    // Run once on load
    revealFunction();

    // Run on scroll
    window.addEventListener('scroll', revealFunction);
    
    // 4. Carregar Destaques do Portal (Agenda e Aniversariantes), Notícias, Menu Equipas e Configurações
    if (typeof window.supabase !== 'undefined' && typeof SUPABASE_URL !== 'undefined') {
        const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        loadPortalHighlights(supabase);
        loadCompeticoesSection(supabase);
        loadNoticiasIndex(supabase);
        loadEquipasMenu(supabase);
        loadCompeticoesMenus(supabase);
        loadGlobalClubConfig(supabase);
        loadPatrocinadoresPublic(supabase);
        carregarZonasPublicidade(supabase);
    }
});

// ==========================================================================
// CATÁLOGO GLOBAL DE LOGÓTIPOS E HELPERS DE EQUIPAS (FPB)
// ==========================================================================
const FPB_CLUB_LOGOS = {
    'bc valença': 'https://sav2.fpb.pt/uploads/clubes/logotipo/CLU_6561737484866.png',
    'cb viana': 'https://sav2.fpb.pt/old_uploads/CLU/CLU_723_LOGO.jpg',
    'monção bc': 'https://sav2.fpb.pt/uploads/clubes/logotipo/CLU_8801736270009.png',
    'famalicense ac': 'https://sav2.fpb.pt/uploads/clubes/logotipo/CLU_691693656807.png',
    'famalicense ac - b': 'https://sav2.fpb.pt/uploads/clubes/logotipo/CLU_691693656807.png',
    'bc limiense': 'https://sav2.fpb.pt/old_uploads/CLU/CLU_2920_LOGO.png',
    'bc limiense - b': 'https://sav2.fpb.pt/old_uploads/CLU/CLU_2920_LOGO.png',
    'restauradores da granja': 'https://sav2.fpb.pt/uploads/clubes/logotipo/CLU_28191667463213.jpg',
    'futebol clube de vizela': 'https://sav2.fpb.pt/uploads/clubes/logotipo/CLU_33981702573447.png',
    'fc vizela': 'https://sav2.fpb.pt/uploads/clubes/logotipo/CLU_33981702573447.png',
    'caas padaria ribeiro': 'https://sav2.fpb.pt/uploads/clubes/logotipo/Centro_dos_Antigos_Alunos_Salesianos1639227568.png',
    'sc braga b': 'https://sav2.fpb.pt/uploads/clubes/logotipo/CLU_24041710324824.png',
    'sc braga': 'https://sav2.fpb.pt/uploads/clubes/logotipo/CLU_24041710324824.png',
    'barca bc': 'https://sav2.fpb.pt/uploads/clubes/logotipo/Barca_Basket_Clube1639920613.png',
    'sc maria da fonte': 'https://sav2.fpb.pt/uploads/clubes/logotipo/Sport_Clube_Maria_da_Fonte1639174733.png',
    'cdj régio': 'https://sav2.fpb.pt/uploads/clubes/logotipo/CLU_3041717586387.png',
    'uaa aroso': 'https://sav2.fpb.pt/uploads/clubes/logotipo/CLU_181.png',
    'cd aves': 'https://sav2.fpb.pt/uploads/clubes/logotipo/CLU_36571695909164.png',
    'gd bolacesto': 'https://sav2.fpb.pt/uploads/clubes/logotipo/CLU_1791790001218.png',
    'sc muya': 'https://sav2.fpb.pt/uploads/clubes/logotipo/CLU_37781788717225.png',
    'gdb leça': 'https://sav2.fpb.pt/uploads/clubes/logotipo/Grupo_Desportivo_Basquete_de_Leca1602618188.png',
    'mirandela bc / o cerdoura': 'https://sav2.fpb.pt/uploads/clubes/logotipo/Mirandela_Basquete_Clube1600936996.png',
    'mirandela bc': 'https://sav2.fpb.pt/uploads/clubes/logotipo/Mirandela_Basquete_Clube1600936996.png',
    'acr vigorosa': 'https://sav2.fpb.pt/uploads/clubes/logotipo/CLU_24051677937068.png',
    'acr vigoroso': 'https://sav2.fpb.pt/uploads/clubes/logotipo/CLU_24051677937068.png',
    'ncr valongo/comida c amor': 'https://sav2.fpb.pt/uploads/clubes/logotipo/CLU_1721693497331.png',
    'ncr valongo': 'https://sav2.fpb.pt/uploads/clubes/logotipo/CLU_1721693497331.png',
    'maia basket b': 'https://sav2.fpb.pt/uploads/clubes/logotipo/CLU_7141746203247.png',
    'maia basket': 'https://sav2.fpb.pt/uploads/clubes/logotipo/CLU_7141746203247.png'
};

function obterLogoEquipa(nomeEquipa, dbLogo) {
    if (dbLogo && typeof dbLogo === 'string' && dbLogo.trim().startsWith('http')) {
        return dbLogo.trim();
    }
    if (!nomeEquipa) return '';
    const norm = nomeEquipa.toLowerCase().trim();
    if (FPB_CLUB_LOGOS[norm]) return FPB_CLUB_LOGOS[norm];

    for (const [chave, url] of Object.entries(FPB_CLUB_LOGOS)) {
        if (norm.includes(chave) || chave.includes(norm)) {
            return url;
        }
    }
    return '';
}

function compararEquipasSimples(eq1, eq2) {
    if (!eq1 || !eq2) return false;
    const norm = (s) => s.toLowerCase().trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
    const n1 = norm(eq1);
    const n2 = norm(eq2);
    if (n1 === n2) return true;
    const isBcv1 = n1.includes('valenca') || n1.includes('bcv');
    const isBcv2 = n2.includes('valenca') || n2.includes('bcv');
    if (isBcv1 && isBcv2) return true;
    const isVig1 = n1.includes('vigoros');
    const isVig2 = n2.includes('vigoros');
    if (isVig1 && isVig2) return true;
    return (n1.length >= 4 && n2.includes(n1)) || (n2.length >= 4 && n1.includes(n2));
}

// Exportar explicitamente para o objeto window
window.FPB_CLUB_LOGOS = FPB_CLUB_LOGOS;
window.obterLogoEquipa = obterLogoEquipa;
window.compararEquipasSimples = compararEquipasSimples;

async function loadPortalHighlights(supabase) {
    const sectionHighlights = document.getElementById('portal-highlights');
    const cardAgenda = document.getElementById('card-agenda-desportiva');
    const cardResultados = document.getElementById('card-resultados-desportivos');
    const agendaContainer = document.getElementById('agenda-list');
    const resultadosContainer = document.getElementById('resultados-list');
    const highlightsGrid = document.querySelector('.portal-highlights-grid');

    let hasAgenda = false;
    let hasResultados = false;

    function extrairEscalaoCompleto(jogo) {
        if (!jogo) return 'BCV';
        const compStr = (jogo.competicao || '').trim();
        const escStr = (jogo.escalao || '').trim();
        const compLower = compStr.toLowerCase();
        const escLower = escStr.toLowerCase();

        // Se for Campeonato Nacional da 2ª Divisão Masculina / CN2
        if (/2ª\s*div|2a\s*div|cn2/i.test(compLower) || /2ª\s*div|2a\s*div|cn2/i.test(escLower)) {
            return '2ª Divisão Masc (CN2)';
        }

        if (compStr.includes('|')) {
            const primeiraParte = compStr.split('|')[0].trim();
            if (primeiraParte) return primeiraParte;
        }

        let esc = escStr || 'BCV';
        const isFem = compLower.includes('fem') || compLower.includes('feminino') || escLower.includes('fem') || /\bf\b/i.test(escLower);
        const isMasc = compLower.includes('masc') || compLower.includes('masculino') || escLower.includes('masc') || /\bm\b/i.test(escLower);
        if (isFem && !esc.toLowerCase().includes('fem')) return esc.replace(/\s*f\b/i, '').trim() + ' Feminino';
        if (isMasc && !esc.toLowerCase().includes('masc')) return esc.replace(/\s*m\b/i, '').trim() + ' Masculino';
        return esc;
    }

    function formatDataAgenda(dateStr) {
        if (!dateStr) return '';
        try {
            const parts = dateStr.split('-');
            if (parts.length === 3) {
                const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
                return d.toLocaleDateString('pt-PT', { weekday: 'short', day: 'numeric', month: 'short' });
            }
            return new Date(dateStr).toLocaleDateString('pt-PT', { weekday: 'short', day: 'numeric', month: 'short' });
        } catch (e) {
            return dateStr;
        }
    }

    function gerarLinkGoogleMaps(local, customUrl) {
        if (customUrl && typeof customUrl === 'string' && customUrl.trim().startsWith('http')) {
            return customUrl.trim();
        }
        const localLimpo = (local || '').trim();
        if (!localLimpo) {
            return 'https://www.google.com/maps/search/?api=1&query=Pavilh%C3%A3o+Municipal+de+Valen%C3%A7a';
        }
        let queryBusca = localLimpo;
        const lower = localLimpo.toLowerCase();
        if (!lower.includes('valença') && !lower.includes('portugal') && !lower.includes('espanha')) {
            queryBusca += ', Portugal';
        }
        return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(queryBusca)}`;
    }
    window.gerarLinkGoogleMaps = gerarLinkGoogleMaps;

    function verificarSeTorneio(jogo) {
        if (!jogo) return false;
        if (jogo.tipo_evento === 'torneio') return true;
        if (jogo.nome_evento && String(jogo.nome_evento).trim()) return true;
        if (jogo.equipas_participantes && String(jogo.equipas_participantes).trim()) return true;

        const casa = String(jogo.equipa_casa || '').trim();
        const fora = String(jogo.equipa_fora || '').trim();

        const regexMultiplas = /m[úu]ltiplas equipas|v[áa]rias equipas|diversas equipas|multiplas|v[áa]rias/i;
        const regexTermosTorneio = /tourn[ée]e|torneio|concentra[çc][ãa]o|circuito|festival|conv[íi]vio|encontro|festa|etapa/i;

        if (regexMultiplas.test(casa) || regexMultiplas.test(fora)) return true;
        if (regexTermosTorneio.test(casa) || regexTermosTorneio.test(fora)) return true;

        return false;
    }
    window.verificarSeTorneio = verificarSeTorneio;

    function extrairTituloTorneio(jogo) {
        if (!jogo) return 'Torneio / Concentração';
        if (jogo.nome_evento && String(jogo.nome_evento).trim()) {
            return String(jogo.nome_evento).trim();
        }
        const casa = String(jogo.equipa_casa || '').trim();
        const fora = String(jogo.equipa_fora || '').trim();
        const regexMultiplas = /m[úu]ltiplas equipas|v[áa]rias equipas|diversas equipas|multiplas|v[áa]rias/i;
        const regexTermosTorneio = /tourn[ée]e|torneio|concentra[çc][ãa]o|circuito|festival|conv[íi]vio|encontro|festa|etapa/i;

        if (regexTermosTorneio.test(casa)) return casa;
        if (regexTermosTorneio.test(fora)) return fora;
        if (regexMultiplas.test(fora) && casa) return casa;
        if (regexMultiplas.test(casa) && fora) return fora;

        return casa || fora || 'Torneio / Concentração';
    }
    window.extrairTituloTorneio = extrairTituloTorneio;

    try {
        const hoje = new Date();
        const ano = hoje.getFullYear();
        const mes = String(hoje.getMonth() + 1).padStart(2, '0');
        const dia = String(hoje.getDate()).padStart(2, '0');
        const hojeStr = `${ano}-${mes}-${dia}`;

        // Data limite: hoje + 6 dias (janela de 7 dias incluindo hoje)
        const dataLimite = new Date(hoje);
        dataLimite.setDate(hoje.getDate() + 6);
        const anoLim = dataLimite.getFullYear();
        const mesLim = String(dataLimite.getMonth() + 1).padStart(2, '0');
        const diaLim = String(dataLimite.getDate()).padStart(2, '0');
        const dataLimiteStr = `${anoLim}-${mesLim}-${diaLim}`;

        // Carregar Agenda, Resultados e Séries em paralelo
        const [resAgenda, resResultados, resConfig] = await Promise.all([
            agendaContainer ? supabase
                .from('agenda_bcv')
                .select('*')
                .gte('data_jogo', hojeStr)
                .lte('data_jogo', dataLimiteStr)
                .order('data_jogo', { ascending: true }) : Promise.resolve({ data: [] }),
            supabase
                .from('resultados_bcv')
                .select('*')
                .order('data_jogo', { ascending: false })
                .limit(100),
            supabase
                .from('clube_config')
                .select('dados')
                .eq('chave', 'competicoes')
                .maybeSingle()
        ]);

        const rawResultados = resResultados?.data || [];
        const mesmoEscalaoItem = (a, b) => {
            const txtA = `${a?.escalao || ''} ${a?.competicao || ''}`.toLowerCase();
            const txtB = `${b?.escalao || ''} ${b?.competicao || ''}`.toLowerCase();
            const mA = txtA.match(/sub\s*(\d+)/);
            const mB = txtB.match(/sub\s*(\d+)/);
            if (mA && mB && mA[1] !== mB[1]) return false;
            if ((txtA.includes('fem') && txtB.includes('mas') && !txtB.includes('fem')) ||
                (txtB.includes('fem') && txtA.includes('mas') && !txtA.includes('fem'))) return false;
            return true;
        };

        let listaResultados = [];
        // Deduplicar registos vindos da BD por segurança
        rawResultados.forEach(r => {
            const dup = listaResultados.some(u => {
                const mesmoConfronto = compararEquipasSimples(u.equipa_casa, r.equipa_casa) &&
                                       compararEquipasSimples(u.equipa_fora, r.equipa_fora);
                if (!mesmoConfronto) return false;
                if (!mesmoEscalaoItem(u, r)) return false;
                const mesmaData = (u.data_jogo === r.data_jogo);
                const mesmosPontos = (Number(u.pontos_casa) === Number(r.pontos_casa) && Number(u.pontos_fora) === Number(r.pontos_fora));
                return mesmaData || mesmosPontos;
            });
            if (!dup) listaResultados.push(r);
        });

        // 1. Integrar jogos com resultado registados nas Séries das Competições (ex: CN2, Sub 14, Sub 16, etc.)
        if (resConfig?.data?.dados && Array.isArray(resConfig.data.dados)) {
            resConfig.data.dados.forEach(comp => {
                const isCN2Comp = comp.sigla === 'CN2' || /cn2|2ª\s*div/i.test(comp.nome || '');
                if (Array.isArray(comp.jogos_serie)) {
                    comp.jogos_serie.forEach(j => {
                        // Se for série CN2, rejeitar jogos de outros escalões (ex: Maria da Fonte de Sub 18)
                        if (isCN2Comp) {
                            const cNome = (j.equipa_casa || '').toLowerCase();
                            const fNome = (j.equipa_fora || '').toLowerCase();
                            if (cNome.includes('maria da fonte') || fNome.includes('maria da fonte')) return;
                        }

                        const isCasaBCV = /valen[cç]a|bcv/i.test(j.equipa_casa || '');
                        const isForaBCV = /valen[cç]a|bcv/i.test(j.equipa_fora || '');
                        if (!isCasaBCV && !isForaBCV) return;

                        const pCasa = parseInt(j.pontos_casa, 10);
                        const pFora = parseInt(j.pontos_fora, 10);
                        if (isNaN(pCasa) || isNaN(pFora)) return;

                        // Verificar se já existe na lista de resultados (exigindo o mesmo escalão)
                        const isCN2 = comp.sigla === 'CN2' || /cn2|2ª\s*div/i.test(comp.nome || '');
                        const escalaoJogoComp = isCN2 ? 'Seniores' : (comp.escalao || 'Sub 14');
                        const competicaoJogoComp = isCN2 ? 'Sénior Masculino | 2ª Divisão Masculina' : `${comp.escalao || ''} ${comp.sexo || ''} | ${comp.nome || comp.sigla || 'Oficial FPB'}`.trim();
                        const jaExiste = listaResultados.some(r => {
                            const mesmoConfronto = compararEquipasSimples(r.equipa_casa, j.equipa_casa) &&
                                                   compararEquipasSimples(r.equipa_fora, j.equipa_fora);
                            if (!mesmoConfronto) return false;
                            if (!mesmoEscalaoItem(r, { escalao: escalaoJogoComp, competicao: competicaoJogoComp })) return false;
                            const mesmaData = (r.data_jogo === j.data);
                            const mesmosPontos = (Number(r.pontos_casa) === pCasa && Number(r.pontos_fora) === pFora);
                            return mesmaData || mesmosPontos;
                        });

                        if (!jaExiste) {
                            const isCN2 = comp.sigla === 'CN2' || /cn2|2ª\s*div/i.test(comp.nome || '');
                            const escalaoJogo = isCN2 ? 'Seniores' : (comp.escalao || 'Sub 14');
                            const competicaoJogo = isCN2 ? 'Sénior Masculino | 2ª Divisão Masculina' : `${comp.escalao || ''} ${comp.sexo || ''} | ${comp.nome || comp.sigla || 'Oficial FPB'}`.trim();
                            const novoRes = {
                                id: j.id,
                                data_jogo: j.data,
                                equipa_casa: j.equipa_casa,
                                equipa_fora: j.equipa_fora,
                                pontos_casa: pCasa,
                                pontos_fora: pFora,
                                escalao: escalaoJogo,
                                competicao: competicaoJogo,
                                publicado: true,
                                logo_casa: j.logo_casa || obterLogoEquipa(j.equipa_casa),
                                logo_fora: j.logo_fora || obterLogoEquipa(j.equipa_fora)
                            };
                            listaResultados.push(novoRes);
                        }
                    });
                }
            });
        }

        // 1.B) Integrar resultados e próximos jogos em tempo real do Inforcentro (para competições configuradas)
        let icUpcomingHome = [];
        if (resConfig?.data?.dados && Array.isArray(resConfig.data.dados)) {
            const icJobs = resConfig.data.dados
                .filter(c => c.ativo !== false)
                .map(c => {
                    const stage = (c.inforcentro_stage || '').trim() ||
                        ((c.id === 'cn2' || c.sigla === 'CN2' || /cn2|2\.?ª\s*div/i.test(c.nome || '')) ? 'fpb-11443-2-divisao-masculina-1-fase-serie-a-33450' : '');
                    if (!stage) return null;
                    const team = (c.inforcentro_team || 'BC Valença').trim();
                    const isCN2Comp = c.sigla === 'CN2' || /cn2|2\.?ª\s*div/i.test(c.nome || '');
                    const escLabel = isCN2Comp ? 'Seniores' : `${c.escalao || ''} ${c.sexo || ''}`.trim();
                    return { comp: c, stage, team, escLabel, isCN2Comp };
                })
                .filter(Boolean);

            if (icJobs.length > 0) {
                const icDataList = await Promise.all(icJobs.map(async job => {
                    try {
                        const r = await fetch(`https://inforcentro.digitalizar-desporto.workers.dev/api/public/stages/${encodeURIComponent(job.stage)}?limit=100`);
                        if (!r.ok) return { results: [], upcoming: [] };
                        const data = await r.json();
                        const tLow = (job.team || 'BC Valença').trim().toLowerCase();
                        const matchTeam = (m) => !tLow ||
                            (m.home_team?.name || '').toLowerCase().includes(tLow) ||
                            (m.away_team?.name || '').toLowerCase().includes(tLow);
                        return {
                            results: (data.results || []).filter(matchTeam).map(m => ({
                                id: 'ic_' + m.id,
                                data_jogo: (m.scheduled_at || '').slice(0, 10),
                                hora_jogo: m.match_time_label || '',
                                equipa_casa: m.home_team?.name || '',
                                equipa_fora: m.away_team?.name || '',
                                logo_casa: m.home_team?.logo_url || obterLogoEquipa(m.home_team?.name),
                                logo_fora: m.away_team?.logo_url || obterLogoEquipa(m.away_team?.name),
                                pontos_casa: Number(m.home_score),
                                pontos_fora: Number(m.away_score),
                                local: m.venue || '',
                                escalao: job.escLabel || 'BCV',
                                competicao: job.isCN2Comp ? '2ª Divisão Masculina' : (job.comp.nome || 'Oficial FPB'),
                                publicado: true
                            })),
                            upcoming: (data.upcoming || []).filter(matchTeam).map(m => ({
                                id: 'ic_' + m.id,
                                data_jogo: (m.scheduled_at || '').slice(0, 10),
                                hora_jogo: m.match_time_label || '',
                                equipa_casa: m.home_team?.name || '',
                                equipa_fora: m.away_team?.name || '',
                                logo_casa: m.home_team?.logo_url || obterLogoEquipa(m.home_team?.name),
                                logo_fora: m.away_team?.logo_url || obterLogoEquipa(m.away_team?.name),
                                local: m.venue || '',
                                escalao: job.isCN2Comp ? '2ª Divisão Masc (CN2)' : (job.escLabel || 'BCV'),
                                competicao: job.comp.nome || 'Oficial FPB',
                                publicado: true
                            })).filter(g => g.data_jogo >= hojeStr && g.data_jogo <= dataLimiteStr)
                        };
                    } catch (_) {
                        return { results: [], upcoming: [] };
                    }
                }));

                icDataList.forEach(item => {
                    (item.results || []).forEach(icGame => {
                        if (!icGame.equipa_casa || !icGame.equipa_fora || isNaN(icGame.pontos_casa) || isNaN(icGame.pontos_fora)) return;
                        const jaExiste = listaResultados.some(r => {
                            const mesmoConfronto = compararEquipasSimples(r.equipa_casa, icGame.equipa_casa) &&
                                                   compararEquipasSimples(r.equipa_fora, icGame.equipa_fora);
                            if (!mesmoConfronto) return false;
                            if (!mesmoEscalaoItem(r, icGame)) return false;
                            return r.data_jogo === icGame.data_jogo || (Number(r.pontos_casa) === icGame.pontos_casa && Number(r.pontos_fora) === icGame.pontos_fora);
                        });
                        if (!jaExiste) listaResultados.push(icGame);
                    });
                    (item.upcoming || []).forEach(g => icUpcomingHome.push(g));
                });
            }
        }

        // 2. Renderizar Agenda (filtrando e removendo automaticamente da agenda jogos que já tenham resultado)
        if (agendaContainer) {
            function normalizarHoraParaMinutos(horaStr) {
                if (!horaStr || typeof horaStr !== 'string') return 9999;
                const limpo = horaStr.trim().toLowerCase();
                if (limpo.includes('definir') || limpo === '-') return 9999;
                const match = limpo.match(/(\d{1,2})[:hH](\d{2})/);
                if (match) {
                    return parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
                }
                return 9999;
            }

            const rawAgenda = [...icUpcomingHome];
            (resAgenda?.data || []).forEach(a => {
                const dupIc = rawAgenda.some(ic =>
                    ic.data_jogo === a.data_jogo &&
                    compararEquipasSimples(ic.equipa_casa, a.equipa_casa) &&
                    compararEquipasSimples(ic.equipa_fora, a.equipa_fora)
                );
                if (!dupIc) rawAgenda.push(a);
            });
            const agendaPublicada = rawAgenda
                .filter(j => {
                    if (j.publicado === false) return false;
                    if (j.data_jogo < hojeStr || j.data_jogo > dataLimiteStr) return false;

                    // Se este jogo já tem resultado final (em resultados_bcv ou nas séries), NUNCA exibir na Agenda
                    const jaConcluido = listaResultados.some(r => {
                        if (j.fpb_id && r.fpb_id && String(j.fpb_id) === String(r.fpb_id)) return true;
                        const matchData = (r.data_jogo === j.data_jogo);
                        const matchCasa = compararEquipasSimples(r.equipa_casa, j.equipa_casa);
                        const matchFora = compararEquipasSimples(r.equipa_fora, j.equipa_fora);
                        return matchData && matchCasa && matchFora;
                    });

                    if (jaConcluido) {
                        // Limpeza automática da base de dados se ainda estiver presente em agenda_bcv
                        if (j.id && !String(j.id).startsWith('ic_')) {
                            supabase.from('agenda_bcv').delete().eq('id', j.id).then(() => {}).catch(() => {});
                        }
                        return false;
                    }
                    return true;
                })
                .sort((a, b) => {
                    // Ordenar primeiramente por data crescente
                    if (a.data_jogo !== b.data_jogo) {
                        return a.data_jogo.localeCompare(b.data_jogo);
                    }
                    // No mesmo dia: ordenar pela hora do jogo (do mais cedo ao mais tarde)
                    const minA = normalizarHoraParaMinutos(a.hora_jogo);
                    const minB = normalizarHoraParaMinutos(b.hora_jogo);
                    return minA - minB;
                });

            if (agendaPublicada.length > 0) {
                hasAgenda = true;
                agendaContainer.innerHTML = '';
                
                agendaPublicada.forEach(jogo => {
                    const escalaoCompleto = extrairEscalaoCompleto(jogo);
                    const dataJogo = formatDataAgenda(jogo.data_jogo);
                    const horaJogo = jogo.hora_jogo ? jogo.hora_jogo.trim() : '';
                    const isCasaBCV = (jogo.equipa_casa || '').toLowerCase().includes('valença') || (jogo.equipa_casa || '').toLowerCase().includes('bcv');
                    const isForaBCV = (jogo.equipa_fora || '').toLowerCase().includes('valença') || (jogo.equipa_fora || '').toLowerCase().includes('bcv');
                    const logoCasa = obterLogoEquipa(jogo.equipa_casa, jogo.logo_casa);
                    const logoFora = obterLogoEquipa(jogo.equipa_fora, jogo.logo_fora);

                    const localNome = (jogo.local && jogo.local.trim()) ? jogo.local.trim() : 'Pavilhão Municipal de Valença';
                    const linkMaps = gerarLinkGoogleMaps(localNome, jogo.local_maps_url);

                    const isTorneio = verificarSeTorneio(jogo);

                    const item = document.createElement('div');
                    item.className = 'game-schedule-item' + (isTorneio ? ' is-tournament-item' : '');

                    if (isTorneio) {
                        const nomeTorneio = extrairTituloTorneio(jogo);
                        const horaFormatada = horaJogo ? `• ⏰ ${horaJogo}` : '';

                        item.innerHTML = `
                            <div class="game-schedule-top">
                                <span class="game-escalao-badge">${escalaoCompleto}</span>
                                <span class="game-date-badge">${dataJogo} ${horaFormatada}</span>
                            </div>
                            <div class="tournament-hero-body">
                                <div class="tournament-hero-icon-title">
                                    <span class="tournament-trophy-icon">🏆</span>
                                    <div class="tournament-main-title">${nomeTorneio}</div>
                                </div>
                            </div>
                            <div class="game-schedule-venue">
                                <a href="${linkMaps}" target="_blank" rel="noopener noreferrer" class="venue-maps-link" title="Abrir localização no Google Maps">
                                    <span class="venue-pin">📍</span>
                                    <span class="venue-name">${localNome}</span>
                                    <span class="venue-external-icon">↗</span>
                                </a>
                            </div>
                        `;
                    } else {
                        item.innerHTML = `
                            <div class="game-schedule-top">
                                <span class="game-escalao-badge">${escalaoCompleto}</span>
                                <span class="game-date-badge">${dataJogo} ${horaJogo ? '• ' + horaJogo : ''}</span>
                            </div>
                            <div class="matchup-row-aligned">
                                <div class="matchup-team-col team-casa ${isCasaBCV ? 'team-bcv' : ''}">
                                    <div class="team-logo-wrap">
                                        ${logoCasa ? `<img src="${logoCasa}" alt="${jogo.equipa_casa}" class="team-logo-large" onerror="this.parentElement.innerHTML='🏀'">` : '<span class="team-logo-placeholder">🏀</span>'}
                                    </div>
                                    <div class="team-name">${jogo.equipa_casa}</div>
                                </div>
                                <div class="matchup-center-badge">
                                    <span class="game-vs-tag">vs</span>
                                </div>
                                <div class="matchup-team-col team-fora ${isForaBCV ? 'team-bcv' : ''}">
                                    <div class="team-logo-wrap">
                                        ${logoFora ? `<img src="${logoFora}" alt="${jogo.equipa_fora}" class="team-logo-large" onerror="this.parentElement.innerHTML='🏀'">` : '<span class="team-logo-placeholder">🏀</span>'}
                                    </div>
                                    <div class="team-name">${jogo.equipa_fora}</div>
                                </div>
                            </div>
                            <div class="game-schedule-venue">
                                <a href="${linkMaps}" target="_blank" rel="noopener noreferrer" class="venue-maps-link" title="Abrir localização no Google Maps">
                                    <span class="venue-pin">📍</span>
                                    <span class="venue-name">${localNome}</span>
                                    <span class="venue-external-icon">↗</span>
                                </a>
                            </div>
                        `;
                    }
                    agendaContainer.appendChild(item);
                });
            }
        }

        // 3. Renderizar Resultados (Últimos jogos concluídos cobrindo todos os escalões)
        if (resultadosContainer) {
            const resultadosPublicados = listaResultados
                .filter(r => r.publicado !== false)
                .sort((a, b) => {
                    const diffData = (b.data_jogo || '').localeCompare(a.data_jogo || '');
                    if (diffData !== 0) return diffData;
                    return (Number(b.id) || 0) - (Number(a.id) || 0);
                })
                .slice(0, 8);

            if (resultadosPublicados.length > 0) {
                hasResultados = true;
                resultadosContainer.innerHTML = '';

                resultadosPublicados.forEach(resultado => {
                    const escalaoCompleto = extrairEscalaoCompleto(resultado);
                    const dataJogo = formatDataAgenda(resultado.data_jogo);
                    const ptsCasa = Number(resultado.pontos_casa) || 0;
                    const ptsFora = Number(resultado.pontos_fora) || 0;
                    const scoreFormatted = `${ptsCasa} - ${ptsFora}`;
                    const isCasaBCV = (resultado.equipa_casa || '').toLowerCase().includes('valença') || (resultado.equipa_casa || '').toLowerCase().includes('bcv');
                    const isForaBCV = (resultado.equipa_fora || '').toLowerCase().includes('valença') || (resultado.equipa_fora || '').toLowerCase().includes('bcv');
                    const logoCasa = obterLogoEquipa(resultado.equipa_casa, resultado.logo_casa);
                    const logoFora = obterLogoEquipa(resultado.equipa_fora, resultado.logo_fora);

                    const item = document.createElement('div');
                    item.className = 'game-result-item';
                    item.innerHTML = `
                        <div class="game-result-top">
                            <span class="game-escalao-badge">${escalaoCompleto}</span>
                            <span class="game-date-badge">${dataJogo}</span>
                        </div>
                        <div class="matchup-row-aligned">
                            <div class="matchup-team-col team-casa ${isCasaBCV ? 'team-bcv' : ''}">
                                <div class="team-logo-wrap">
                                    ${logoCasa ? `<img src="${logoCasa}" alt="${resultado.equipa_casa}" class="team-logo-large" onerror="this.parentElement.innerHTML='🏀'">` : '<span class="team-logo-placeholder">🏀</span>'}
                                </div>
                                <div class="team-name">${resultado.equipa_casa}</div>
                            </div>
                            <div class="matchup-center-badge">
                                <span class="game-result-score">${scoreFormatted}</span>
                            </div>
                            <div class="matchup-team-col team-fora ${isForaBCV ? 'team-bcv' : ''}">
                                <div class="team-logo-wrap">
                                    ${logoFora ? `<img src="${logoFora}" alt="${resultado.equipa_fora}" class="team-logo-large" onerror="this.parentElement.innerHTML='🏀'">` : '<span class="team-logo-placeholder">🏀</span>'}
                                </div>
                                <div class="team-name">${resultado.equipa_fora}</div>
                            </div>
                        </div>
                    `;
                    resultadosContainer.appendChild(item);
                });
            }
        }
    } catch (err) {
        console.warn("Aviso ao carregar destaques do portal:", err);
    }

    // 3. OCULTAÇÃO INTELIGENTE DE SECÇÕES VAZIAS
    if (!hasAgenda && cardAgenda) {
        cardAgenda.style.display = 'none';
    } else if (cardAgenda) {
        cardAgenda.style.display = 'flex';
    }

    if (!hasResultados && cardResultados) {
        cardResultados.style.display = 'none';
    } else if (cardResultados) {
        cardResultados.style.display = 'flex';
    }

    if (!hasAgenda && !hasResultados) {
        if (sectionHighlights) sectionHighlights.style.display = 'none';
    } else {
        if (sectionHighlights) sectionHighlights.style.display = 'block';
        if (highlightsGrid) {
            if (!hasAgenda || !hasResultados) {
                highlightsGrid.style.gridTemplateColumns = '1fr';
            } else {
                highlightsGrid.style.gridTemplateColumns = '';
            }
        }
    }

    const modal = document.getElementById('birthday-modal');
    const modalList = document.getElementById('birthday-modal-list');
    const closeBtn = document.getElementById('close-birthday');
    if (modal) {
        const closeModal = () => {
            modal.classList.remove('active');
            setTimeout(() => {
                modal.style.display = 'none';
            }, 400);
        };

        if (closeBtn) closeBtn.addEventListener('click', closeModal);
        
        // Close on clicking outside
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal();
        });

        try {
            const { data: atletas, error } = await supabase
                .from('atletasbcv')
                .select('nome, nickname, foto, equipa, data_nascimento')
                .not('data_nascimento', 'is', null);

            if (error) return;

            if (atletas) {
                const hoje = new Date();
                const diaHoje = hoje.getDate();
                const mesHoje = hoje.getMonth() + 1;

                const aniversariantesHoje = atletas.filter(atleta => {
                    const partes = atleta.data_nascimento.split('-');
                    if (partes.length !== 3) return false;
                    
                    const diaNasc = parseInt(partes[2]);
                    const mesNasc = parseInt(partes[1]);
                    
                    return diaNasc === diaHoje && mesNasc === mesHoje;
                });

                if (aniversariantesHoje.length > 0) {
                    modalList.innerHTML = '';
                    aniversariantesHoje.forEach(atleta => {
                        const item = document.createElement('div');
                        item.className = 'birthday-item';

                        const fotoHtml = atleta.foto 
                            ? `<img src="${atleta.foto}" alt="${atleta.nome}">` 
                            : '<div class="birthday-photo-placeholder" style="display:flex; align-items:center; justify-content:center; font-size: 3rem;">👤</div>';

                        const nomeParaMostrar = atleta.nickname ? atleta.nickname : atleta.nome;

                        item.innerHTML = `
                            <div style="font-size: 1.6rem; font-weight: 800; color: var(--accent-primary); margin-bottom: 15px; font-family: var(--font-heading);">
                                PARABÉNS, ${nomeParaMostrar}!
                            </div>
                            ${fotoHtml}
                        `;
                        modalList.appendChild(item);
                    });
                    
                    // Show Modal
                    modal.style.display = 'flex';
                    setTimeout(() => {
                        modal.classList.add('active');
                    }, 100);
                }
            }
        } catch (err) {
            console.error("Erro no bloco de aniversariantes:", err);
        }
    } else {
        console.warn("Elemento #birthday-modal não encontrado no DOM!");
    }
}

async function loadEquipasMenu(supabase) {
    const dropdownEquipasMenu = document.getElementById('dropdown-equipas-menu');
    if (!dropdownEquipasMenu) return;

    try {
        const { data: equipas, error } = await supabase
            .from('equipasbcv')
            .select('id, nome, escalao, sexo, epoca');
            
        if (!error && equipas && equipas.length > 0) {
            const ordemEscalao = [
                "BabyBasket", "Mini 8", "Mini 10", "Mini 12",
                "Sub 14", "Sub-14",
                "Sub 16", "Sub-16",
                "Sub 18", "Sub-18",
                "Sub 20", "Sub-20",
                "Seniores", "Veteranos"
            ];
            equipas.sort((a, b) => {
                let indexA = ordemEscalao.indexOf(a.escalao);
                let indexB = ordemEscalao.indexOf(b.escalao);
                if (indexA === -1) indexA = 999;
                if (indexB === -1) indexB = 999;
                if (indexA === indexB) return (a.nome || '').localeCompare(b.nome || '');
                return indexA - indexB;
            });
            
            dropdownEquipasMenu.innerHTML = ''; // Limpar o conteúdo anterior

            // Opção inicial para ver todas as equipas
            const liAll = document.createElement('li');
            liAll.innerHTML = `<a href="equipas.html" class="drawer-dropdown-link" style="font-weight: 700; color: #ffffff;">🏀 Ver Todas as Equipas</a>`;
            dropdownEquipasMenu.appendChild(liAll);

            equipas.forEach(equipa => {
                const li = document.createElement('li');
                let escalaoDisplay = equipa.escalao || equipa.nome;
                if (equipa.sexo && equipa.sexo !== 'Todos') {
                    escalaoDisplay += ` ${equipa.sexo}`;
                }
                li.innerHTML = `<a href="equipas.html?equipaId=${equipa.id}" class="drawer-dropdown-link">${escalaoDisplay}</a>`;
                dropdownEquipasMenu.appendChild(li);
            });

            // Adicionar evento para fechar menu ao clicar nas novas opções
            const drawerMenu = document.getElementById('drawer-menu');
            const hamburgerTrigger = document.getElementById('hamburger-trigger');
            const drawerOverlay = document.getElementById('drawer-overlay');
            const newLinks = dropdownEquipasMenu.querySelectorAll('a');
            newLinks.forEach(link => {
                link.addEventListener('click', () => {
                    if (drawerMenu && drawerMenu.classList.contains('is-open')) {
                        drawerMenu.classList.remove('is-open');
                        if (hamburgerTrigger) hamburgerTrigger.classList.remove('is-active');
                        if (drawerOverlay) drawerOverlay.classList.remove('is-open');
                        document.body.style.overflow = '';
                    }
                });
            });
        }
    } catch (error) {
        console.error("Erro ao carregar menu de equipas:", error);
    }
}

function renderCompeticoesMenusFromList(competicoes) {
    if (!Array.isArray(competicoes) || competicoes.length === 0) return;
    const ativas = competicoes
        .filter(c => c && c.ativo !== false)
        .slice()
        .sort((a, b) => (Number(a.ordem) || 99) - (Number(b.ordem) || 99));

    const configs = [
        {
            el: document.getElementById('dropdown-agenda-menu'),
            page: 'agenda.html',
            allLabel: '📅 Toda a Agenda',
            flag: 'mostrar_agenda'
        },
        {
            el: document.getElementById('dropdown-resultados-menu'),
            page: 'resultados.html',
            allLabel: '🏀 Todos os Resultados',
            flag: 'mostrar_resultados'
        },
        {
            el: document.getElementById('dropdown-classificacoes-menu'),
            page: 'classificacoes.html',
            allLabel: '🏆 Todas as Classificações',
            flag: 'mostrar_classificacoes'
        }
    ];

    const esc = (str) => String(str || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

    configs.forEach(({ el, page, allLabel, flag }) => {
        if (!el) return;
        const itens = ativas.filter(c => c[flag] !== false);
        let html = `<li><a href="${page}" class="drawer-dropdown-link" style="font-weight: 700; color: #ffffff;">${allLabel}</a></li>`;
        itens.forEach(c => {
            let label = (c.sigla || c.equipa_label || `${c.escalao || ''} ${c.sexo && c.sexo !== 'Todos' && c.sexo !== 'Misto' ? c.sexo : ''}`.trim() || c.nome || 'Equipa').trim();
            if (c.id === 'cn2' || label.toUpperCase() === 'CN2') label = 'Seniores';
            const q = `comp=${encodeURIComponent(c.id || label)}&escalao=${encodeURIComponent(label)}`;
            html += `<li><a href="${page}?${q}" class="drawer-dropdown-link">${esc(label)}</a></li>`;
        });
        el.innerHTML = html;

        const drawerMenu = document.getElementById('drawer-menu');
        const hamburgerTrigger = document.getElementById('hamburger-trigger');
        const drawerOverlay = document.getElementById('drawer-overlay');
        el.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => {
                if (drawerMenu && drawerMenu.classList.contains('is-open')) {
                    drawerMenu.classList.remove('is-open');
                    if (hamburgerTrigger) hamburgerTrigger.classList.remove('is-active');
                    if (drawerOverlay) drawerOverlay.classList.remove('is-open');
                    document.body.style.overflow = '';
                }
            });
        });
    });
}

async function loadCompeticoesMenus(supabase) {
    try {
        const cached = localStorage.getItem('bcv_competicoes_cache');
        if (cached) {
            const parsed = JSON.parse(cached);
            if (Array.isArray(parsed) && parsed.length > 0) {
                renderCompeticoesMenusFromList(parsed);
            }
        }
    } catch (_) {}

    if (!supabase) return;
    try {
        const { data, error } = await supabase
            .from('clube_config')
            .select('dados')
            .eq('chave', 'competicoes')
            .maybeSingle();

        if (!error && Array.isArray(data?.dados) && data.dados.length > 0) {
            try { localStorage.setItem('bcv_competicoes_cache', JSON.stringify(data.dados)); } catch (_) {}
            renderCompeticoesMenusFromList(data.dados);
        }
    } catch (error) {
        console.error("Erro ao carregar menus dinâmicos de competições:", error);
    }
}

async function loadGlobalClubConfig(supabase) {
    const aplicarEstadoDiretoUI = (isLive, tituloLive) => {
        const navLivePills = document.querySelectorAll('.nav-live-pill');
        const drawerBadges = document.querySelectorAll('.drawer-live-badge, .live-pill-badge');

        navLivePills.forEach(pill => {
            const txt = pill.querySelector('.live-text');
            if (txt) txt.textContent = 'BCV TV';
            if (isLive) {
                pill.classList.remove('is-offline');
                pill.classList.add('is-live');
            } else {
                pill.classList.remove('is-live');
                pill.classList.add('is-offline');
            }
        });

        drawerBadges.forEach(badge => {
            badge.textContent = 'AO VIVO';
            if (isLive) {
                badge.classList.remove('is-offline');
                badge.classList.add('is-live');
            } else {
                badge.classList.remove('is-live');
                badge.classList.add('is-offline');
            }
        });

        const isDiretoPage = window.location.pathname.toLowerCase().includes('direto');
        const homePortal = document.querySelector('.portal-main');
        const existingBanner = document.getElementById('live-broadcast-banner');
        if (isLive && !isDiretoPage && homePortal && !existingBanner) {
            const liveBanner = document.createElement('div');
            liveBanner.id = 'live-broadcast-banner';
            liveBanner.className = 'live-broadcast-banner';
            liveBanner.style.background = 'linear-gradient(135deg, #14532d 0%, #16a34a 50%, #15803d 100%)';
            liveBanner.innerHTML = `
                <div class="live-banner-content">
                    <span class="live-pulse-badge" style="color: #16a34a;">🟢 EM DIRETO</span>
                    <span class="live-banner-title">BCV TV: <strong>${escapeHtml(tituloLive || 'Transmissão ao Vivo')}</strong></span>
                </div>
                <a href="direto.html" class="live-banner-btn" style="color: #15803d;">Assistir em Direto ↗</a>
            `;
            homePortal.insertBefore(liveBanner, homePortal.firstChild);
        } else if (!isLive && existingBanner) {
            existingBanner.remove();
        }
    };

    try {
        const { data, error } = await supabase.from('clube_config').select('*');
        if (error || !data) return;

        let diretoConfig = null;

        data.forEach(item => {
            const dados = item.dados || {};
            if (item.chave === 'redes_sociais') {
                const linksFb = document.querySelectorAll('a[aria-label="Facebook"], .nav-social-btn a[href*="facebook"], .social-links a[href*="facebook"]');
                const linksIg = document.querySelectorAll('a[aria-label="Instagram"], .nav-social-btn a[href*="instagram"], .social-links a[href*="instagram"]');
                const linksYt = document.querySelectorAll('a[aria-label="YouTube"], .nav-social-btn a[href*="youtube"], .social-links a[href*="youtube"]');
                const linksTt = document.querySelectorAll('a[aria-label="TikTok"], .nav-social-btn a[href*="tiktok"], .social-links a[href*="tiktok"]');

                if (dados.facebook) linksFb.forEach(a => a.href = dados.facebook);
                if (dados.instagram) linksIg.forEach(a => a.href = dados.instagram);
                if (dados.youtube) linksYt.forEach(a => a.href = dados.youtube);
                if (dados.tiktok) linksTt.forEach(a => a.href = dados.tiktok);
            } else if (item.chave === 'geral') {
                const bannerEl = document.querySelector('.anniversary-banner');
                if (bannerEl && dados.banner_aniversario) {
                    bannerEl.innerHTML = dados.banner_aniversario;
                }
            } else if (item.chave === 'transmissao_direto') {
                diretoConfig = dados;
            }
        });

        if (diretoConfig && diretoConfig.ativo === true) {
            aplicarEstadoDiretoUI(true, diretoConfig.titulo);
        } else {
            // Deteção automática em tempo real no canal oficial @BCValenca do YouTube
            try {
                const ytResp = await fetch('/api/youtube-live');
                if (ytResp.ok) {
                    const ytData = await ytResp.json();
                    if (ytData && ytData.isLive) {
                        aplicarEstadoDiretoUI(true, ytData.title || 'Transmissão ao Vivo');
                    } else {
                        aplicarEstadoDiretoUI(false);
                    }
                }
            } catch (ytErr) {
                aplicarEstadoDiretoUI(false);
            }
        }
    } catch (e) {
        console.warn("Aviso ao carregar clube_config global:", e);
    }
}

// =========================================================================
// CARREGAMENTO DINÂMICO DE NOTÍCIAS NO INDEX (HOMEPAGE)
// =========================================================================
let publicNoticiasCache = [];

let publicSupabaseClient = null;

async function loadNoticiasIndex(supabase) {
    publicSupabaseClient = supabase;
    const sectionNoticias = document.getElementById('noticias');
    const featuredCard = document.getElementById('noticia-featured-card');
    if (!featuredCard) return;

    try {
        const { data: noticias, error } = await supabase
            .from('noticias')
            .select('*')
            .eq('publicada', true)
            .order('destaque', { ascending: false })
            .order('data_publicacao', { ascending: false })
            .limit(6);

        if (error || !noticias || noticias.length === 0) {
            if (sectionNoticias) sectionNoticias.style.display = 'none';
            return;
        }

        if (sectionNoticias) sectionNoticias.style.display = 'block';
        publicNoticiasCache = noticias;

        // 1. Notícia Principal em Destaque
        const principal = noticias[0];
        const elCat = document.getElementById('noticia-feat-cat');
        const elData = document.getElementById('noticia-feat-data');
        const elTitle = document.getElementById('noticia-feat-title');
        const elDesc = document.getElementById('noticia-feat-desc');
        const elBtn = document.getElementById('noticia-feat-btn');
        const elImg = document.getElementById('noticia-feat-img');

        if (elCat) elCat.textContent = principal.categoria || 'Clube';
        if (elData && principal.data_publicacao) {
            elData.textContent = new Date(principal.data_publicacao).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' });
        }
        if (elTitle) elTitle.textContent = principal.titulo;
        if (elDesc) elDesc.textContent = principal.subtitulo || (principal.conteudo ? principal.conteudo.substring(0, 160) + '...' : '');

        if (elImg) {
            if (principal.imagem_url) {
                elImg.style.backgroundImage = `url('${principal.imagem_url}')`;
                elImg.style.display = 'block';
            } else {
                elImg.style.display = 'none';
            }
        }

        if (elBtn) {
            elBtn.textContent = 'Ler Artigo Completo →';
            elBtn.removeAttribute('href');
            elBtn.style.cursor = 'pointer';
            elBtn.onclick = (e) => {
                e.preventDefault();
                openPublicNoticiaModal(principal.id);
            };
        }

        // 2. Notícias Secundárias (Grelha)
        const gridSecondary = document.getElementById('noticias-grid-secondary');
        if (gridSecondary && noticias.length > 1) {
            gridSecondary.innerHTML = '';
            gridSecondary.style.display = 'grid';

            for (let i = 1; i < noticias.length; i++) {
                const n = noticias[i];
                const dataFmt = n.data_publicacao ? new Date(n.data_publicacao).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
                const imgHtml = n.imagem_url 
                    ? `<img src="${n.imagem_url}" class="noticia-mini-img" alt="${n.titulo}">`
                    : `<div class="noticia-mini-img" style="display: flex; align-items: center; justify-content: center; font-size: 2rem; color: #94a3b8;">🏀</div>`;

                const card = document.createElement('div');
                card.className = 'noticia-mini-card';
                card.innerHTML = `
                    ${imgHtml}
                    <div class="noticia-mini-body">
                        <div>
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                                <span class="badge-category" style="background: rgba(126, 34, 206, 0.08); color: #7e22ce; font-weight: 700; padding: 2px 7px; border-radius: 4px; font-size: 0.72rem;">${n.categoria || 'Clube'}</span>
                                <span style="font-size: 0.75rem; color: var(--text-secondary);">${dataFmt}</span>
                            </div>
                            <h3 class="noticia-mini-title">${n.titulo}</h3>
                            <p class="noticia-mini-desc">${n.subtitulo || (n.conteudo ? n.conteudo.substring(0, 120) + '...' : '')}</p>
                        </div>
                        <button type="button" class="btn btn-secondary" style="width: 100%; padding: 8px 14px; font-size: 0.85rem; cursor: pointer;" onclick="openPublicNoticiaModal(${n.id})">
                            Ler Notícia →
                        </button>
                    </div>
                `;
                gridSecondary.appendChild(card);
            }
        }

        // 3. Verificar se há link direto na URL (?noticia=ID ou ?noticiaId=ID)
        const urlParams = new URLSearchParams(window.location.search);
        const directNoticiaId = urlParams.get('noticia') || urlParams.get('noticiaId');
        if (directNoticiaId) {
            openPublicNoticiaModal(directNoticiaId);
        }

    } catch (err) {
        console.warn("Aviso ao carregar notícias no index:", err);
    }
}

window.openPublicNoticiaModal = async function(id) {
    let n = publicNoticiasCache.find(item => String(item.id) === String(id));
    
    // Se não estiver no cache das primeiras 6 notícias, busca na BD pelo ID
    if (!n && publicSupabaseClient) {
        try {
            const { data, error } = await publicSupabaseClient
                .from('noticias')
                .select('*')
                .eq('id', id)
                .single();
            if (!error && data) n = data;
        } catch (e) {
            console.warn("Aviso ao buscar notícia por ID:", e);
        }
    }

    if (!n) return;

    const modal = document.getElementById('modal-noticia-publica');
    const content = document.getElementById('modal-noticia-publica-content');
    if (!modal || !content) return;

    // Atualizar URL no navegador suavemente para facilitar partilha
    const currentUrlParams = new URLSearchParams(window.location.search);
    if (currentUrlParams.get('noticia') !== String(n.id)) {
        const newUrl = window.location.pathname + '?noticia=' + n.id;
        try {
            window.history.pushState({ noticiaId: n.id }, '', newUrl);
        } catch (e) {}
    }

    // Gerar links de partilha
    const origin = (window.location.origin && !window.location.origin.startsWith('file:') && !window.location.origin.includes('localhost') && !window.location.origin.includes('127.0.0.1'))
        ? window.location.origin
        : 'https://bcvalenca.pt';
    const shareUrl = `${origin}/noticia.html?id=${n.id}`;
    const directHomeUrl = `${origin}/?noticia=${n.id}`;

    const dataFmt = n.data_publicacao ? new Date(n.data_publicacao).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    const imgHtml = n.imagem_url ? `<img src="${n.imagem_url}" style="width: 100%; max-height: 340px; object-fit: cover;" alt="${n.titulo}">` : '';

    const isInscricoesTopic = (n.titulo && n.titulo.toLowerCase().includes('inscriç')) || 
                              (n.subtitulo && n.subtitulo.toLowerCase().includes('inscriç')) || 
                              (n.conteudo && n.conteudo.toLowerCase().includes('inscriç')) ||
                              (n.categoria && n.categoria.toLowerCase() === 'formação');

    const ctaInscricaoHtml = isInscricoesTopic ? `
        <div style="margin-top: 25px; padding: 22px; background: linear-gradient(135deg, rgba(126, 34, 206, 0.08) 0%, rgba(217, 70, 239, 0.08) 100%); border: 1px solid rgba(126, 34, 206, 0.2); border-radius: 12px; text-align: center;">
            <div style="font-size: 2rem; margin-bottom: 6px;">🏀</div>
            <h3 style="font-size: 1.2rem; font-weight: 800; color: var(--accent-primary); margin-bottom: 6px;">Queres fazer parte da nossa equipa?</h3>
            <p style="font-size: 0.9rem; color: var(--text-secondary); margin-bottom: 16px;">Inscrições abertas para a época 2026/2027! Processo 100% online, simples e rápido.</p>
            <a href="inscricao.html" class="btn btn-primary" style="display: inline-block; padding: 12px 28px; font-weight: 800; border-radius: 8px; text-decoration: none; box-shadow: 0 4px 12px rgba(126,34,206,0.3);">
                📝 Iniciar Inscrição Online →
            </a>
        </div>
    ` : ``;

    const shareBarHtml = `
        <div class="noticia-share-box" style="margin-top: 25px; padding: 16px; background: #f8fafc; border: 1px solid var(--border-color); border-radius: 12px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px;">
            <div style="display: flex; align-items: center; gap: 8px;">
                <span style="font-size: 1.1rem;">📢</span>
                <span style="font-size: 0.88rem; font-weight: 700; color: var(--text-primary);">Partilhar esta notícia:</span>
            </div>
            <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
                <a href="https://api.whatsapp.com/send?text=${encodeURIComponent(n.titulo + ' - Basket Clube de Valença: ' + shareUrl)}" target="_blank" rel="noopener noreferrer" style="background: #25D366; color: #ffffff; padding: 7px 14px; border-radius: 8px; font-size: 0.82rem; font-weight: 700; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 2px 4px rgba(0,0,0,0.08); transition: transform 0.2s;">
                    <i class="fab fa-whatsapp" style="font-size: 1rem;"></i> WhatsApp
                </a>
                <a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl + '&fb=1')}" target="_blank" rel="noopener noreferrer" style="background: #1877F2; color: #ffffff; padding: 7px 14px; border-radius: 8px; font-size: 0.82rem; font-weight: 700; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 2px 4px rgba(0,0,0,0.08); transition: transform 0.2s;">
                    <i class="fab fa-facebook" style="font-size: 1rem;"></i> Facebook
                </a>
                <button type="button" onclick="window.copiarLinkNoticia('${shareUrl}', this)" style="background: #ffffff; color: var(--text-primary); border: 1px solid var(--border-color); padding: 7px 14px; border-radius: 8px; font-size: 0.82rem; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 2px 4px rgba(0,0,0,0.04); transition: background 0.2s;">
                    🔗 Copiar Link
                </button>
            </div>
        </div>
    `;

    content.innerHTML = `
        ${imgHtml}
        <div style="padding: 24px;">
            <div style="display: flex; gap: 8px; align-items: center; margin-bottom: 8px; flex-wrap: wrap;">
                <span class="badge-category" style="background: rgba(126, 34, 206, 0.1); color: #7e22ce; font-weight: 700; padding: 3px 8px; border-radius: 4px; font-size: 0.78rem;">${n.categoria || 'Clube'}</span>
                <span style="font-size: 0.82rem; color: var(--text-secondary);">📅 ${dataFmt}</span>
                <span style="font-size: 0.82rem; color: var(--text-secondary);">✍️ ${n.autor || 'BCV Comunicação'}</span>
            </div>
            <h1 style="font-size: 1.4rem; font-weight: 800; color: var(--text-primary); margin-bottom: 8px; line-height: 1.3;">${n.titulo}</h1>
            ${n.subtitulo ? `<p style="font-size: 1rem; color: var(--text-secondary); font-weight: 500; margin-bottom: 16px; line-height: 1.4;">${n.subtitulo}</p>` : ''}
            <hr style="border: 0; border-top: 1px solid var(--border-color); margin: 16px 0;">
            <div style="font-size: 0.95rem; line-height: 1.7; color: var(--text-primary); white-space: pre-wrap;">${n.conteudo}</div>
            ${shareBarHtml}
            ${ctaInscricaoHtml}
        </div>
    `;

    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
};

window.copiarLinkNoticia = function(url, btnEl) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(() => {
            if (btnEl) {
                const originalHtml = btnEl.innerHTML;
                btnEl.innerHTML = '✅ Link Copiado!';
                btnEl.style.borderColor = '#16a34a';
                btnEl.style.color = '#16a34a';
                setTimeout(() => {
                    btnEl.innerHTML = originalHtml;
                    btnEl.style.borderColor = '';
                    btnEl.style.color = '';
                }, 2500);
            }
        }).catch(() => {
            prompt("Copia o link da notícia para partilhar:", url);
        });
    } else {
        prompt("Copia o link da notícia para partilhar:", url);
    }
};

window.closePublicNoticiaModal = function() {
    const modal = document.getElementById('modal-noticia-publica');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = '';
        // Limpar parâmetro da URL suavemente
        const currentUrlParams = new URLSearchParams(window.location.search);
        if (currentUrlParams.has('noticia')) {
            try {
                window.history.pushState(null, '', window.location.pathname);
            } catch (e) {}
        }
    }
};

window.addEventListener('popstate', (e) => {
    const urlParams = new URLSearchParams(window.location.search);
    const nId = urlParams.get('noticia');
    if (nId) {
        openPublicNoticiaModal(nId);
    } else {
        const modal = document.getElementById('modal-noticia-publica');
        if (modal && modal.style.display === 'flex') {
            closePublicNoticiaModal();
        }
    }
});

const btnClosePublicNoticia = document.getElementById('btn-close-noticia-publica');
if (btnClosePublicNoticia) {
    btnClosePublicNoticia.addEventListener('click', closePublicNoticiaModal);
}

const modalNoticiaPublica = document.getElementById('modal-noticia-publica');
if (modalNoticiaPublica) {
    modalNoticiaPublica.addEventListener('click', (e) => {
        if (e.target === modalNoticiaPublica) closePublicNoticiaModal();
    });
}

// =========================================================================
// CARREGAMENTO DE PATROCINADORES NO WEBSITE PÚBLICO
// =========================================================================
async function loadPatrocinadoresPublic(supabase) {
    const section = document.getElementById('patrocinadores-section');
    const grid = document.getElementById('patrocinadores-public-grid');
    if (!section || !grid) return;

    try {
        const { data, error } = await supabase
            .from('patrocinadores_bcv')
            .select('nome, categoria, website, logo_url, pavilhao_img_url, redes_img_url')
            .eq('ativo', true)
            .eq('expo_site', true)
            .order('ordem', { ascending: true })
            .order('nome', { ascending: true });

        if (error || !data || data.length === 0) {
            section.style.display = 'none';
            return;
        }

        grid.innerHTML = data.map(p => {
            const logoContent = p.logo_url 
                ? `<img src="${p.logo_url}" alt="${p.nome}" title="${p.nome}" style="max-height: 52px; max-width: 150px; object-fit: contain; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.05)); transition: transform 0.2s ease;">`
                : `<span style="font-weight: 700; color: #374151; font-size: 0.95rem; letter-spacing: 0.5px;">${p.nome}</span>`;

            if (p.website) {
                return `
                    <a href="${p.website}" target="_blank" rel="noopener noreferrer" title="${p.nome}" 
                       style="display: flex; align-items: center; justify-content: center; padding: 14px 22px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; box-shadow: 0 2px 6px rgba(0,0,0,0.03); transition: all 0.25s ease; text-decoration: none;" 
                       onmouseover="this.style.transform='translateY(-3px)'; this.style.borderColor='#a855f7'; this.style.boxShadow='0 8px 18px rgba(126,34,206,0.12)';" 
                       onmouseout="this.style.transform='none'; this.style.borderColor='#e2e8f0'; this.style.boxShadow='0 2px 6px rgba(0,0,0,0.03)';">
                        ${logoContent}
                    </a>
                `;
            }

            return `
                <div style="display: flex; align-items: center; justify-content: center; padding: 14px 22px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; box-shadow: 0 2px 6px rgba(0,0,0,0.03);">
                    ${logoContent}
                </div>
            `;
        }).join('');

        section.style.display = 'block';

        // Atualizar widgets de publicidade lateral se houver parceiros (ignora se tiver adserver [data-pub-zone])
        const adSquare = document.querySelector('.ad-widget.ad-square');
        if (adSquare && !adSquare.querySelector('[data-pub-zone]') && data.length > 0) {
            const principal = data.find(p => p.categoria === 'Principal') || data[0];
            if (principal) {
                adSquare.innerHTML = `
                    <span class="ad-label" style="background: #7e22ce; color: #fff;">Parceiro Oficial</span>
                    <div style="margin: 15px 0;">
                        ${principal.logo_url 
                            ? `<img src="${principal.logo_url}" alt="${principal.nome}" style="max-height: 70px; max-width: 90%; object-fit: contain; margin: 0 auto; display: block;">` 
                            : `<div style="font-size: 2rem;">🤝</div><h4 style="margin: 8px 0 0 0;">${principal.nome}</h4>`
                        }
                    </div>
                    ${principal.website ? `<a href="${principal.website}" target="_blank" class="btn-primary" style="display: inline-block; padding: 6px 14px; font-size: 0.8rem; text-decoration: none; border-radius: 6px; margin-top: 6px;">Visitar Website →</a>` : ''}
                `;
            }
        }

    } catch (err) {
        console.warn("Aviso ao carregar patrocinadores públicos:", err);
    }
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}
window.escapeHtml = escapeHtml;

// 5.1 Carregar Zonas Dinâmicas de Publicidade (AdServer / clube_config - Desktop & Mobile)
async function carregarZonasPublicidade(supabaseClient) {
    const containers = document.querySelectorAll('.portal-sidebar');
    const mobileCards = document.querySelectorAll('.mobile-ad-card');
    if ((!containers || containers.length === 0) && (!mobileCards || mobileCards.length === 0)) return;

    try {
        const client = supabaseClient || (typeof window.supabase !== 'undefined' && typeof SUPABASE_URL !== 'undefined' ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null);
        if (!client) return;

        let zonas = [];
        const { data, error } = await client
            .from('clube_config')
            .select('dados')
            .eq('chave', 'publicidade_adserver')
            .maybeSingle();

        if (error) {
            console.warn("Aviso ao consultar publicidade_adserver em clube_config:", error);
        }

        if (data && Array.isArray(data.dados) && data.dados.length > 0) {
            zonas = data.dados;
        } else {
            // Fallback de segurança: Zona 1 padrão ativa para desktop
            zonas = [
                {
                    id: "pub_zona_1",
                    nome: "Zona 1 - Sidebar Topo (300x250)",
                    dispositivo: "desktop",
                    formato: "300x250",
                    ativo: true,
                    tipo: "adserver",
                    pub_zone_id: "pub_zn_24pynkpv1ci99t",
                    script_url: "https://pub-adserver-worker.nwaltercarvalho.workers.dev/pub.js",
                    codigo_html: "",
                    ordem: 1
                }
            ];
        }

        // Apenas zonas ativas que tenham pub_zone_id ou codigo_html
        const zonasAtivas = zonas
            .filter(z => !!z.ativo && ((z.pub_zone_id && z.pub_zone_id.trim()) || (z.codigo_html && z.codigo_html.trim())))
            .sort((a, b) => (Number(a.ordem) || 0) - (Number(b.ordem) || 0));

        // Determinar página ativa atual para segmentação por destino
        let currentPage = window.location.pathname.split('/').pop() || 'index.html';
        if (!currentPage || currentPage === '' || currentPage === '/') currentPage = 'index.html';
        currentPage = currentPage.split('?')[0].split('#')[0];

        // 1. ZONAS DESKTOP (Sidebar)
        try {
            const zonasDesktop = zonasAtivas.filter(z => {
                const isDesktop = !z.dispositivo || z.dispositivo === 'desktop' || z.dispositivo === 'ambos';
                const isMatchingPage = !z.pagina || z.pagina === 'todas' || z.pagina === currentPage;
                return isDesktop && isMatchingPage;
            });
            if (containers && containers.length > 0 && zonasDesktop.length > 0) {
                containers.forEach(sidebar => {
                    let stack = sidebar.querySelector('#sidebar-ads-container');
                    if (!stack) {
                        const widgetsAntigos = sidebar.querySelectorAll('.ad-widget');
                        stack = document.createElement('div');
                        stack.id = 'sidebar-ads-container';
                        stack.className = 'sidebar-ads-stack';

                        if (widgetsAntigos.length > 0) {
                            sidebar.insertBefore(stack, widgetsAntigos[0]);
                            widgetsAntigos.forEach(w => w.remove());
                        } else {
                            sidebar.appendChild(stack);
                        }
                    } else {
                        stack.innerHTML = '';
                    }

                    zonasDesktop.forEach(z => {
                        const widget = document.createElement('div');
                        widget.className = 'ad-widget ad-square has-adserver';
                        widget.setAttribute('data-zona-id', z.id);

                        let pzId = (z.pub_zone_id || '').trim();
                        if (!pzId && z.codigo_html) {
                            const m = z.codigo_html.match(/data-pub-zone=["']([^"']+)["']/i);
                            if (m) pzId = m[1].trim();
                        }

                        if (pzId) {
                            widget.innerHTML = `
                                <span class="ad-label">Publicidade</span>
                                <!-- Espaço Publicitário: ${escapeHtml(z.nome || 'Patrocínio Oficial')} -->
                                <div data-pub-zone="${pzId}"></div>
                            `;
                        } else if (z.codigo_html && z.codigo_html.trim()) {
                            widget.innerHTML = `
                                <span class="ad-label">Publicidade</span>
                                ${z.codigo_html}
                            `;
                        }
                        stack.appendChild(widget);
                    });
                });
            }
        } catch (errDesktop) {
            console.warn("Aviso ao renderizar zonas de publicidade desktop:", errDesktop);
        }

        // 2. ZONAS MOBILE (Card no Topo)
        // Hierarquia Inteligente Mobile: 1º Específico da página atual -> 2º Global ('todas')
        try {
            let zonaMobile = zonasAtivas.find(z => 
                (z.dispositivo === 'mobile' || z.dispositivo === 'ambos' || z.tipo === 'mobile') && 
                z.pagina === currentPage
            );
            if (!zonaMobile) {
                zonaMobile = zonasAtivas.find(z => 
                    (z.dispositivo === 'mobile' || z.dispositivo === 'ambos' || z.tipo === 'mobile') && 
                    (!z.pagina || z.pagina === 'todas')
                );
            }
            if (mobileCards && mobileCards.length > 0) {
                mobileCards.forEach(card => {
                    if (zonaMobile) {
                        card.setAttribute('data-zona-id', zonaMobile.id);

                        // Extrair dimensões (padrão 320x100)
                        let largura = 320;
                        let altura = 100;
                        if (zonaMobile.largura && zonaMobile.altura) {
                            largura = parseInt(zonaMobile.largura, 10);
                            altura = parseInt(zonaMobile.altura, 10);
                        } else if (zonaMobile.formato) {
                            const mDim = String(zonaMobile.formato).match(/(\d+)\s*[xX*]\s*(\d+)/);
                            if (mDim) {
                                largura = parseInt(mDim[1], 10);
                                altura = parseInt(mDim[2], 10);
                            }
                        }

                        // Extrair pub_zone_id quer esteja explícito quer venha dentro de codigo_html
                        let pubZoneId = (zonaMobile.pub_zone_id || '').trim();
                        if (!pubZoneId && zonaMobile.codigo_html) {
                            const mZone = zonaMobile.codigo_html.match(/data-pub-zone=["']([^"']+)["']/i);
                            if (mZone) pubZoneId = mZone[1].trim();
                        }

                        // Aplicar restrições estritas de tamanho no card exterior
                        card.style.maxWidth = largura + 'px';
                        card.style.height = altura + 'px';
                        card.style.minHeight = altura + 'px';
                        card.style.maxHeight = altura + 'px';
                        card.style.margin = '0 auto';
                        card.style.width = '100%';
                        card.style.boxSizing = 'border-box';
                        card.style.padding = '0';
                        card.style.lineHeight = '0';
                        card.style.display = 'block';

                        if (pubZoneId) {
                            card.innerHTML = `
                                <div data-pub-zone="${pubZoneId}" style="width: 100%; max-width: ${largura}px; height: ${altura}px; max-height: ${altura}px; margin: 0 auto; display: flex; align-items: center; justify-content: center; overflow: hidden; line-height: 0;"></div>
                            `;
                        } else if (zonaMobile.codigo_html && zonaMobile.codigo_html.trim()) {
                            card.innerHTML = `
                                <div style="width: 100%; max-width: ${largura}px; height: ${altura}px; max-height: ${altura}px; margin: 0 auto; overflow: hidden; display: flex; align-items: center; justify-content: center; line-height: 0;">
                                    ${zonaMobile.codigo_html}
                                </div>
                            `;
                        }
                    } else {
                        // Se não houver zona mobile ativa, oculta o card mobile
                        card.removeAttribute('data-zona-id');
                        card.style.display = 'none';
                        const wrap = card.closest('.mobile-ad-banner-wrap');
                        if (wrap) wrap.style.display = 'none';
                    }
                });
            }
        } catch (errMobile) {
            console.warn("Aviso ao renderizar zona de publicidade mobile:", errMobile);
        }

        // 3. Injetar / Executar script do AdServer se houver zona com data-pub-zone
        const temPubZone = zonasAtivas.some(z => {
            if (z.pub_zone_id && z.pub_zone_id.trim()) return true;
            if (z.codigo_html && /data-pub-zone=/i.test(z.codigo_html)) return true;
            return false;
        });

        if (temPubZone) {
            const scriptUrl = zonasAtivas.find(z => z.script_url && z.script_url.trim())?.script_url || 'https://pub-adserver-worker.nwaltercarvalho.workers.dev/pub.js';
            const s = document.createElement('script');
            s.async = true;
            s.src = scriptUrl + (scriptUrl.includes('?') ? '&' : '?') + 't=' + Date.now();
            document.body.appendChild(s);
        }

    } catch (err) {
        console.warn("Aviso ao carregar zonas dinâmicas de publicidade:", err);
    }
}
window.carregarZonasPublicidade = carregarZonasPublicidade;

// 6. Carregar Competições Oficiais do BCV (#competicoes)
async function loadCompeticoesSection(supabase) {
    const grid = document.getElementById('competicoes-grid');
    if (!grid) return;

    // Competições Oficiais do BC Valença (Época 2026/2027)
    const baseCompeticoes = [
        {
            sigla: "CN2",
            nome: "Campeonato Nacional da 2.ª Divisão Masculina (CN2)",
            escalao: "Seniores",
            sexo: "Masculino",
            equipa_label: "Seniores Masculinos",
            tag: "FPB • Nacional",
            tipo: "nacional",
            detalhe: "Zona Norte • Federação Portuguesa de Basquetebol",
            icon: "🏀",
            url_fpb: "https://www.fpb.pt/competicoes/"
        },
        {
            sigla: "Taça de Portugal",
            nome: "Taça de Portugal de Basquetebol",
            escalao: "Seniores",
            sexo: "Masculino",
            equipa_label: "Seniores Masculinos",
            tag: "FPB • Nacional",
            tipo: "nacional",
            detalhe: "Fases Eliminatórias Nacionais • Federação Portuguesa de Basquetebol",
            icon: "🏆",
            url_fpb: "https://www.fpb.pt/competicoes/"
        },
        {
            sigla: "Sub 18 Masc",
            nome: "Campeonato Distrital Sub 18 Masculino",
            escalao: "Sub 18",
            sexo: "Masculino",
            equipa_label: "Sub 18 Masculinos",
            tag: "ABVC • Distrital",
            tipo: "distrital",
            detalhe: "Fase Regular e Taça Distrital • AB Viana do Castelo",
            icon: "🏀",
            url_fpb: "https://www.fpb.pt/classificacao/associacao_5/"
        },
        {
            sigla: "Sub 16 Fem",
            nome: "Campeonato Distrital Sub 16 Feminino",
            escalao: "Sub 16",
            sexo: "Feminino",
            equipa_label: "Sub 16 Femininos",
            tag: "ABVC • Distrital",
            tipo: "distrital",
            detalhe: "Campeonato Inter-distrital • AB Viana do Castelo / FPB",
            icon: "🏀",
            url_fpb: "https://www.fpb.pt/classificacao/associacao_5/"
        },
        {
            sigla: "Sub 14 Masc",
            nome: "Campeonato Distrital Sub 14 Masculino",
            escalao: "Sub 14",
            sexo: "Masculino",
            equipa_label: "Sub 14 Masculinos",
            tag: "ABVC • Distrital",
            tipo: "distrital",
            detalhe: "Campeonato Distrital de Formação • AB Viana do Castelo",
            icon: "🏀",
            url_fpb: "https://www.fpb.pt/classificacao/associacao_5/"
        },
        {
            sigla: "Sub 14 Fem",
            nome: "Campeonato Distrital Sub 14 Feminino",
            escalao: "Sub 14",
            sexo: "Feminino",
            equipa_label: "Sub 14 Femininos",
            tag: "ABVC • Distrital",
            tipo: "distrital",
            detalhe: "Campeonato Distrital de Formação • AB Viana do Castelo",
            icon: "🏀",
            url_fpb: "https://www.fpb.pt/classificacao/associacao_5/"
        },
        {
            sigla: "Minibasquete",
            nome: "Circuitos e Torneios de Minibasquete",
            escalao: "Mini 12",
            sexo: "Misto",
            equipa_label: "Mini 12, Mini 10, Mini 8 & BabyBasket",
            tag: "FPB / ABVC",
            tipo: "distrital",
            detalhe: "Festivais e Concentrações de Iniciação e Formação",
            icon: "⭐",
            url_fpb: "https://www.fpb.pt/clube/basket-clube-de-valenca/"
        }
    ];

    try {
        let allAgenda = [];
        let allResultados = [];
        let competicoesList = baseCompeticoes;

        if (supabase) {
            const [agendaRes, resultadosRes, configRes] = await Promise.all([
                supabase.from('agenda_bcv').select('*').order('data_jogo', { ascending: true }),
                supabase.from('resultados_bcv').select('*').order('data_jogo', { ascending: false }),
                supabase.from('clube_config').select('*').eq('chave', 'competicoes').maybeSingle()
            ]);

            if (agendaRes && agendaRes.data) allAgenda = agendaRes.data;
            if (resultadosRes && resultadosRes.data) allResultados = resultadosRes.data;
            if (configRes && configRes.data && Array.isArray(configRes.data.dados) && configRes.data.dados.length > 0) {
                competicoesList = configRes.data.dados;
            }

            // Sanitização e blindagem de segurança para competições e séries
            competicoesList.forEach(comp => {
                const compId = (comp.id || '').toLowerCase();
                const compSigla = (comp.sigla || '').toLowerCase();
                const compNome = (comp.nome || '').toLowerCase();
                const isCN2 = compId === 'cn2' || compSigla === 'cn2' || compNome.includes('cn2') || compNome.includes('2ª divisão') || compNome.includes('2a divisao');

                if (isCN2) {
                    // 1. Remover jogos que não pertencem ao CN2 (ex: SC Maria da Fonte, que é de Sub 18)
                    if (Array.isArray(comp.jogos_serie)) {
                        comp.jogos_serie = comp.jogos_serie.filter(j => {
                            const c = (j.equipa_casa || '').toLowerCase();
                            const f = (j.equipa_fora || '').toLowerCase();
                            return !c.includes('maria') && !f.includes('maria');
                        });
                    }
                    // 2. Remover equipas que não pertencem ao CN2
                    if (Array.isArray(comp.tabela_serie)) {
                        comp.tabela_serie = comp.tabela_serie.filter(eq => {
                            const n = (eq.nome || '').toLowerCase();
                            return !n.includes('maria');
                        });
                        // 3. Recalcular e garantir dados oficiais do BC Valença (5 Jogos: 4 V, 1 D, 391 PM, 348 PS, 43 DIF, 9 PTS)
                        const bcvEq = comp.tabela_serie.find(eq => (eq.nome || '').toLowerCase().includes('valen'));
                        if (bcvEq && Number(bcvEq.j) > 5) {
                            bcvEq.j = 5;
                            bcvEq.v = 4;
                            bcvEq.d = 1;
                            bcvEq.pm = 391;
                            bcvEq.ps = 348;
                            bcvEq.dif = 43;
                            bcvEq.pts = 9;
                        }
                        comp.tabela_serie.sort((a, b) => {
                            if (Number(b.pts) !== Number(a.pts)) return Number(b.pts) - Number(a.pts);
                            const difA = Number(a.dif ?? ((Number(a.pm) || 0) - (Number(a.ps) || 0)));
                            const difB = Number(b.dif ?? ((Number(b.pm) || 0) - (Number(b.ps) || 0)));
                            if (difB !== difA) return difB - difA;
                            if (Number(b.v) !== Number(a.v)) return Number(b.v) - Number(a.v);
                            return (Number(b.pm) || 0) - (Number(a.pm) || 0);
                        });
                        comp.tabela_serie.forEach((eq, idx) => { eq.pos = idx + 1; });
                    }
                }
            });

            // Excluir da agenda das competições jogos que já tenham resultado final
            allAgenda = allAgenda.filter(a => {
                const jaJogado = allResultados.some(r => {
                    if (a.fpb_id && r.fpb_id && String(a.fpb_id) === String(r.fpb_id)) return true;
                    return a.data_jogo === r.data_jogo && 
                        compararEquipasSimples(a.equipa_casa, r.equipa_casa) && 
                        compararEquipasSimples(a.equipa_fora, r.equipa_fora);
                });
                return !jaJogado;
            });
        }

        // Filtrar apenas competições com visibilidade ativa no site (Sim no Admin)
        const competicoesAtivas = competicoesList.filter(comp => comp.ativo !== false);
        competicoesAtivas.sort((a, b) => (Number(a.ordem) || 99) - (Number(b.ordem) || 99));

        if (competicoesAtivas.length === 0) {
            grid.innerHTML = `
                <div style="grid-column: 1 / -1; text-align: center; padding: 40px 20px; background: #ffffff; border-radius: 12px; border: 1px dashed var(--border-color); color: var(--text-secondary);">
                    <div style="font-size: 2.2rem; margin-bottom: 10px;">🏀</div>
                    <h3 style="font-size: 1.15rem; color: var(--text-primary); margin-bottom: 6px;">Nenhuma competição oficial ativa no momento</h3>
                    <p style="font-size: 0.88rem; max-width: 480px; margin: 0 auto;">As competições oficiais para a época serão publicadas brevemente pela Federação e Direção do Clube.</p>
                </div>
            `;
            return;
        }

        // Função de correspondência inteligente de jogos com a competição
        const matchJogoCompeticao = (j, comp) => {
            if (!j) return false;
            const sigla = (comp.sigla || '').toLowerCase();
            const escalaoComp = (comp.escalao || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            const sexoComp = (comp.sexo || '').toLowerCase();

            const jComp = (j.competicao || '').toLowerCase();
            const jEsc = (j.escalao || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            const jCasa = (j.equipa_casa || '').toLowerCase();
            const jFora = (j.equipa_fora || '').toLowerCase();

            // 1. Taça de Portugal
            if (sigla.includes('taça') || sigla.includes('taca')) {
                return jComp.includes('taça') || jComp.includes('taca');
            }

            // 2. CN2 Nacional
            if (sigla === 'cn2') {
                if (jComp.includes('cn2') || jComp.includes('2ª div') || jComp.includes('2a div') || jComp.includes('nacional')) {
                    return true;
                }
                if ((jEsc === 'seniores' || jEsc.includes('senior')) && !jComp.includes('taça') && !jComp.includes('taca')) {
                    return true;
                }
                return false;
            }

            // 3. Minibasquete
            if (sigla === 'minibasquete') {
                const miniKeys = ['mini12', 'mini10', 'mini8', 'babybasket', 'minibasquete'];
                return miniKeys.some(k => jEsc.includes(k) || jComp.includes(k));
            }

            // 4. Escalões de Formação por escalão e género
            if (escalaoComp && (jEsc === escalaoComp || jEsc.startsWith(escalaoComp))) {
                const isFem = jComp.includes('fem') || jCasa.includes('fem') || jFora.includes('fem') || jEsc.includes('fem');
                if (sexoComp === 'feminino') return isFem;
                if (sexoComp === 'masculino') return !isFem;
                return true;
            }

            // Fallback por texto da competição FPB
            if (sigla.includes('sub 18') && (jComp.includes('sub 18') || jComp.includes('sub-18') || jComp.includes('sub18'))) return true;
            if (sigla.includes('sub 16') && (jComp.includes('sub 16') || jComp.includes('sub-16') || jComp.includes('sub16'))) {
                const isFem = jComp.includes('fem') || jCasa.includes('fem') || jFora.includes('fem') || jEsc.includes('fem');
                return sexoComp === 'feminino' ? isFem : !isFem;
            }
            if (sigla.includes('sub 14') && (jComp.includes('sub 14') || jComp.includes('sub-14') || jComp.includes('sub14'))) {
                const isFem = jComp.includes('fem') || jCasa.includes('fem') || jFora.includes('fem') || jEsc.includes('fem');
                return sexoComp === 'feminino' ? isFem : !isFem;
            }

            return false;
        };

        // Formatação de data em português
        const formatDataComp = (dateStr) => {
            if (!dateStr) return '';
            try {
                const parts = dateStr.split('-');
                if (parts.length === 3) {
                    const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
                    return d.toLocaleDateString('pt-PT', { weekday: 'short', day: 'numeric', month: 'short' });
                }
                return new Date(dateStr).toLocaleDateString('pt-PT', { weekday: 'short', day: 'numeric', month: 'short' });
            } catch (e) {
                return dateStr;
            }
        };

        // Renderizadores HTML dos jogos
        const renderAgendaList = (jogos) => {
            if (!jogos || jogos.length === 0) {
                return `
                    <div class="comp-games-empty">
                        <span class="empty-icon">📅</span>
                        <span>Sem jogos agendados no momento.</span>
                    </div>
                `;
            }
            return `
                <div class="comp-games-list">
                    ${jogos.map(j => {
                        const dataFmt = formatDataComp(j.data_jogo);
                        const horaFmt = j.hora_jogo ? j.hora_jogo.substring(0, 5) : 'Hora a def.';
                        const isTorneio = verificarSeTorneio(j);

                        if (isTorneio) {
                            const nomeTorneio = extrairTituloTorneio(j);

                            return `
                                <div class="comp-game-card comp-tournament-card">
                                    <div class="comp-game-date-row">
                                        <span>📅 ${dataFmt}</span>
                                        <span class="game-hour">⏰ ${horaFmt}</span>
                                        <span class="tournament-mini-badge">🏆 Torneio</span>
                                    </div>
                                    <div class="comp-tournament-hero-title">
                                        <span>🏆</span>
                                        <strong>${nomeTorneio}</strong>
                                    </div>
                                    ${j.local ? `
                                        <div class="comp-game-venue">
                                            <a href="${gerarLinkGoogleMaps(j.local, j.local_maps_url)}" target="_blank" rel="noopener noreferrer" class="venue-maps-link" title="Abrir localização no Google Maps">
                                                <span class="venue-pin">📍</span>
                                                <span class="venue-name">${j.local}</span>
                                                <span class="venue-external-icon">↗</span>
                                            </a>
                                        </div>
                                    ` : ''}
                                </div>
                            `;
                        }

                        const isCasaBCV = (j.equipa_casa || '').toLowerCase().includes('valença') || (j.equipa_casa || '').toLowerCase().includes('bcv');
                        const isForaBCV = (j.equipa_fora || '').toLowerCase().includes('valença') || (j.equipa_fora || '').toLowerCase().includes('bcv');
                        const logoCasa = window.obterLogoEquipa ? window.obterLogoEquipa(j.equipa_casa, j.logo_casa) : '';
                        const logoFora = window.obterLogoEquipa ? window.obterLogoEquipa(j.equipa_fora, j.logo_fora) : '';
                        return `
                            <div class="comp-game-card">
                                <div class="comp-game-date-row">
                                    <span>📅 ${dataFmt}</span>
                                    <span class="game-hour">${horaFmt}</span>
                                </div>
                                <div class="comp-game-match-row">
                                    <span class="comp-game-team ${isCasaBCV ? 'is-bcv' : ''}" title="${j.equipa_casa}">
                                        ${logoCasa ? `<img src="${logoCasa}" alt="" class="team-logo-icon" style="width: 17px; height: 17px;" onerror="this.style.display='none'">` : ''}
                                        <span>${j.equipa_casa}</span>
                                    </span>
                                    <span class="comp-game-vs">vs</span>
                                    <span class="comp-game-team ${isForaBCV ? 'is-bcv' : ''}" title="${j.equipa_fora}">
                                        ${logoFora ? `<img src="${logoFora}" alt="" class="team-logo-icon" style="width: 17px; height: 17px;" onerror="this.style.display='none'">` : ''}
                                        <span>${j.equipa_fora}</span>
                                    </span>
                                </div>
                                ${j.local ? `
                                    <div class="comp-game-venue">
                                        <a href="${gerarLinkGoogleMaps(j.local, j.local_maps_url)}" target="_blank" rel="noopener noreferrer" class="venue-maps-link" title="Abrir localização no Google Maps">
                                            <span class="venue-pin">📍</span>
                                            <span class="venue-name">${j.local}</span>
                                            <span class="venue-external-icon">↗</span>
                                        </a>
                                    </div>
                                ` : ''}
                            </div>
                        `;
                    }).join('')}
                </div>
            `;
        };

        const renderResultadosList = (jogos) => {
            if (!jogos || jogos.length === 0) {
                return `
                    <div class="comp-games-empty">
                        <span class="empty-icon">🏁</span>
                        <span>Ainda sem resultados registados.</span>
                    </div>
                `;
            }

            // Ordenar do mais recente ao mais antigo (Data Descendente > Jornada Descendente)
            const jogosOrdenados = [...jogos].sort((a, b) => {
                const dataA = a.data_jogo || a.data || '';
                const dataB = b.data_jogo || b.data || '';
                if (dataA && dataB && dataA !== dataB) {
                    return dataB.localeCompare(dataA);
                }
                if (dataA && !dataB) return -1;
                if (!dataA && dataB) return 1;
                const jA = Number(a.jornada) || 0;
                const jB = Number(b.jornada) || 0;
                return jB - jA;
            });

            return `
                <div class="comp-games-list">
                    ${jogosOrdenados.map(j => {
                        const dataFmt = formatDataComp(j.data_jogo || j.data);
                        const nomeCasa = normalizarNomeEquipa(j.equipa_casa);
                        const nomeFora = normalizarNomeEquipa(j.equipa_fora);
                        const isCasaBCV = (nomeCasa || '').toLowerCase().includes('valença') || (nomeCasa || '').toLowerCase().includes('bcv');
                        const isForaBCV = (nomeFora || '').toLowerCase().includes('valença') || (nomeFora || '').toLowerCase().includes('bcv');
                        const ptsCasa = Number(j.pontos_casa) || 0;
                        const ptsFora = Number(j.pontos_fora) || 0;
                        const logoCasa = window.obterLogoEquipa ? window.obterLogoEquipa(nomeCasa, j.logo_casa) : '';
                        const logoFora = window.obterLogoEquipa ? window.obterLogoEquipa(nomeFora, j.logo_fora) : '';
                        let tagJornada = '';
                        if (j.jornada) {
                            tagJornada = `Jornada ${j.jornada}`;
                        } else if (j.competicao && /jornada\s*\d+/i.test(j.competicao)) {
                            const m = j.competicao.match(/jornada\s*\d+/i);
                            tagJornada = m ? m[0] : j.competicao;
                        }
                        return `
                            <div class="comp-game-card">
                                <div class="comp-game-date-row">
                                    <span>📅 ${dataFmt}</span>
                                    ${tagJornada ? `<span class="game-hour">${tagJornada}</span>` : ''}
                                </div>
                                <div class="comp-game-match-row">
                                    <span class="comp-game-team ${isCasaBCV ? 'is-bcv' : ''}" title="${nomeCasa}">
                                        ${logoCasa ? `<img src="${logoCasa}" alt="" class="team-logo-icon" style="width: 17px; height: 17px;" onerror="this.style.display='none'">` : ''}
                                        <span>${nomeCasa}</span>
                                    </span>
                                    <span class="comp-game-score">${ptsCasa} - ${ptsFora}</span>
                                    <span class="comp-game-team ${isForaBCV ? 'is-bcv' : ''}" title="${nomeFora}">
                                        ${logoFora ? `<img src="${logoFora}" alt="" class="team-logo-icon" style="width: 17px; height: 17px;" onerror="this.style.display='none'">` : ''}
                                        <span>${nomeFora}</span>
                                    </span>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            `;
        };

        // Catálogo das Equipas Oficiais de cada Série (Época 2026/2027)
        const SERIES_OFICIAIS_BCV = {
            'sub14_fem': [
                'BC Valença',
                'Restauradores da Granja',
                'Famalicense AC',
                'CB Viana',
                'Barca BC',
                'Futebol Clube de Vizela',
                'BC Limiense - B'
            ],
            'sub14_masc': ['BC Valença', 'Monção BC', 'CB Viana', 'Restauradores da Granja', 'SC Maria da Fonte', 'SC Braga B'],
            'sub16_fem': ['BC Valença', 'Famalicense AC', 'BC Limiense', 'Futebol Clube de Vizela', 'GDAS Basket', 'CB Viana', 'Monção BC'],
            'sub18_masc': ['BC Valença', 'CB Viana', 'Restauradores da Granja', 'Famalicense AC - B', 'Monção BC', 'SC Maria da Fonte', 'GDAS Basket', 'ATC'],
            'cn2': [
                'UAA Aroso',
                'CD Aves',
                'BC Valença',
                'Monção BC',
                'BC Limiense',
                'GD Bolacesto',
                'SC Muya',
                'GDB Leça',
                'Mirandela BC / O CERDOURA',
                'CDJ Régio',
                'ACR Vigorosa',
                'CAAS Padaria Ribeiro',
                'NCR Valongo/Comida c Amor',
                'Maia Basket B'
            ]
        };

        const normalizarNomeEquipa = (nome) => {
            if (!nome) return '';
            const n = nome.trim();
            const l = n.toLowerCase();
            if (l.includes('valença') || l.includes('bcv')) return 'BC Valença';
            if (l.includes('vigoros')) return 'ACR Vigorosa';
            return n;
        };

        const obterChaveSerieComp = (c) => {
            if (!c) return '';
            const id = (c.id || '').toLowerCase();
            if (SERIES_OFICIAIS_BCV[id]) return id;
            const sigla = (c.sigla || '').toLowerCase();
            const esc = (c.escalao || '').toLowerCase();
            const sex = (c.sexo || '').toLowerCase();

            if (id.includes('sub14') || esc.includes('14') || sigla.includes('14')) {
                return (sex === 'feminino' || sigla.includes('fem')) ? 'sub14_fem' : 'sub14_masc';
            }
            if (id.includes('sub16') || esc.includes('16') || sigla.includes('16')) {
                return 'sub16_fem';
            }
            if (id.includes('sub18') || esc.includes('18') || sigla.includes('18')) {
                return 'sub18_masc';
            }
            if (id.includes('cn2') || sigla.includes('cn2') || esc.includes('sen')) {
                return 'cn2';
            }
            return '';
        };

        const obterUrlFPBOficial = (c) => {
            if (c.url_fpb && c.url_fpb.startsWith('http')) {
                return c.url_fpb;
            }
            const id = (c.id || '').toLowerCase();
            if (id.includes('cn2') || id.includes('taca')) {
                return 'https://www.fpb.pt/competicoes/';
            }
            if (id.includes('mini')) {
                return 'https://www.fpb.pt/calendario/clube_656';
            }
            return 'https://www.fpb.pt/classificacao/associacao_5/';
        };

        // Renderizador da Tabela de Classificação Oficial FPB
        const renderClassificacaoTable = (comp, jogos, jogosAgenda = []) => {
            const urlFPB = obterUrlFPBOficial(comp);

            let equipas = [];
            let isTabelaSerieOficial = false;

            let temJogosNovosEmResultados = false;
            if (Array.isArray(comp.jogos_serie) && comp.jogos_serie.length > 0 && Array.isArray(jogos) && jogos.length > 0) {
                const equipasSerieSet = new Set();
                (comp.tabela_serie || []).forEach(eq => {
                    const n = normalizarNomeEquipa(eq.nome || '');
                    if (n) equipasSerieSet.add(n.toLowerCase());
                });
                const chavesSerie = new Set();
                comp.jogos_serie.forEach(js => {
                    const c = normalizarNomeEquipa(js.equipa_casa || '').toLowerCase();
                    const f = normalizarNomeEquipa(js.equipa_fora || '').toLowerCase();
                    const pc = parseInt(js.pontos_casa, 10);
                    const pf = parseInt(js.pontos_fora, 10);
                    if (c && f && !isNaN(pc) && !isNaN(pf)) chavesSerie.add(`${c}|${f}|${pc}|${pf}`);
                });
                temJogosNovosEmResultados = jogos.some(r => {
                    const c = normalizarNomeEquipa(r.equipa_casa || '').toLowerCase();
                    const f = normalizarNomeEquipa(r.equipa_fora || '').toLowerCase();
                    const pc = parseInt(r.pontos_casa, 10);
                    const pf = parseInt(r.pontos_fora, 10);
                    if (!c || !f || isNaN(pc) || isNaN(pf)) return false;
                    if (equipasSerieSet.size > 0 && (!equipasSerieSet.has(c) || !equipasSerieSet.has(f))) return false;
                    return !chavesSerie.has(`${c}|${f}|${pc}|${pf}`);
                });
            }

            // 1. Prioridade Máxima: Quadro Oficial Completo Configurado no Admin (se não houver jogos novos por sincronizar)
            if (!temJogosNovosEmResultados && comp.tabela_serie && Array.isArray(comp.tabela_serie) && comp.tabela_serie.length >= 2) {
                isTabelaSerieOficial = true;
                const mapEquipas = {};
                comp.tabela_serie.forEach((eq, idx) => {
                    const nomeNorm = normalizarNomeEquipa(eq.nome || '');
                    if (!nomeNorm) return;
                    const key = nomeNorm.toLowerCase();
                    const v = Number(eq.v) || 0;
                    const d = Number(eq.d) || 0;
                    const j = Number(eq.j) || (v + d);
                    const pm = Number(eq.pm) || 0;
                    const ps = Number(eq.ps) || 0;
                    const ptsMin = (v * 2) + (d * 1);
                    let pts = Number(eq.pts);
                    if (isNaN(pts) || pts === undefined || ((v + d) > 0 && pts < ptsMin)) {
                        pts = ptsMin;
                    }

                    if (!mapEquipas[key]) {
                        mapEquipas[key] = {
                            nome: nomeNorm,
                            logo: eq.logo || (window.obterLogoEquipa ? window.obterLogoEquipa(nomeNorm) : null),
                            j, v, d, pm, ps, pts
                        };
                    } else {
                        // Unificar estatísticas se veio duplicada (ex: ACR Vigoroso e ACR Vigorosa)
                        mapEquipas[key].j += j;
                        mapEquipas[key].v += v;
                        mapEquipas[key].d += d;
                        mapEquipas[key].pm += pm;
                        mapEquipas[key].ps += ps;
                        mapEquipas[key].pts += pts;
                        if (!mapEquipas[key].logo && eq.logo) mapEquipas[key].logo = eq.logo;
                    }
                });

                equipas = Object.values(mapEquipas).map(eq => ({
                    ...eq,
                    dif: eq.pm - eq.ps
                }));

                equipas.sort((a, b) => {
                    if (b.pts !== a.pts) return b.pts - a.pts;
                    if (b.dif !== a.dif) return b.dif - a.dif;
                    if (b.v !== a.v) return b.v - a.v;
                    return (b.pm || 0) - (a.pm || 0);
                });
                equipas.forEach((eq, idx) => {
                    eq.pos = idx + 1;
                });
            } else {
                // 2. Apuramento Dinâmico Completo de Todas as Equipas da Mesma Série
                const tabelaMap = {};

                // A) Inicializar com todas as equipas conhecidas da série oficial
                const serieKey = obterChaveSerieComp(comp);
                if (serieKey && SERIES_OFICIAIS_BCV[serieKey]) {
                    SERIES_OFICIAIS_BCV[serieKey].forEach(nomeEq => {
                        const norm = normalizarNomeEquipa(nomeEq);
                        tabelaMap[norm] = {
                            nome: norm,
                            logo: window.obterLogoEquipa ? window.obterLogoEquipa(norm) : null,
                            j: 0, v: 0, d: 0, pm: 0, ps: 0, pts: 0
                        };
                    });
                }

                // B) Adicionar equipas de todos os jogos agendados da competição
                (jogosAgenda || []).forEach(j => {
                    const cNome = normalizarNomeEquipa(j.equipa_casa);
                    const fNome = normalizarNomeEquipa(j.equipa_fora);
                    if (cNome && !tabelaMap[cNome]) {
                        tabelaMap[cNome] = {
                            nome: cNome,
                            logo: j.logo_casa || (window.obterLogoEquipa ? window.obterLogoEquipa(cNome) : null),
                            j: 0, v: 0, d: 0, pm: 0, ps: 0, pts: 0
                        };
                    }
                    if (fNome && !tabelaMap[fNome]) {
                        tabelaMap[fNome] = {
                            nome: fNome,
                            logo: j.logo_fora || (window.obterLogoEquipa ? window.obterLogoEquipa(fNome) : null),
                            j: 0, v: 0, d: 0, pm: 0, ps: 0, pts: 0
                        };
                    }
                });

                // C) Processar jogos com resultado oficial registado
                const jogosComResultado = (jogos || []).filter(j => {
                    const pCasa = parseInt(j.pontos_casa, 10);
                    const pFora = parseInt(j.pontos_fora, 10);
                    return !isNaN(pCasa) && !isNaN(pFora) && (pCasa > 0 || pFora > 0);
                });

                jogosComResultado.forEach(j => {
                    const pCasa = parseInt(j.pontos_casa, 10);
                    const pFora = parseInt(j.pontos_fora, 10);
                    const cNome = normalizarNomeEquipa(j.equipa_casa);
                    const fNome = normalizarNomeEquipa(j.equipa_fora);

                    if (!cNome || !fNome) return;

                    if (!tabelaMap[cNome]) {
                        tabelaMap[cNome] = {
                            nome: cNome,
                            logo: j.logo_casa || (window.obterLogoEquipa ? window.obterLogoEquipa(cNome) : null),
                            j: 0, v: 0, d: 0, pm: 0, ps: 0, pts: 0
                        };
                    }
                    if (!tabelaMap[fNome]) {
                        tabelaMap[fNome] = {
                            nome: fNome,
                            logo: j.logo_fora || (window.obterLogoEquipa ? window.obterLogoEquipa(fNome) : null),
                            j: 0, v: 0, d: 0, pm: 0, ps: 0, pts: 0
                        };
                    }

                    tabelaMap[cNome].j += 1;
                    tabelaMap[fNome].j += 1;
                    tabelaMap[cNome].pm += pCasa;
                    tabelaMap[cNome].ps += pFora;
                    tabelaMap[fNome].pm += pFora;
                    tabelaMap[fNome].ps += pCasa;

                    if (pCasa > pFora) {
                        tabelaMap[cNome].v += 1;
                        tabelaMap[cNome].pts += 2; // Vitória FPB = 2 pontos
                        tabelaMap[fNome].d += 1;
                        tabelaMap[fNome].pts += 1; // Derrota FPB = 1 ponto
                    } else if (pFora > pCasa) {
                        tabelaMap[fNome].v += 1;
                        tabelaMap[fNome].pts += 2;
                        tabelaMap[cNome].d += 1;
                        tabelaMap[cNome].pts += 1;
                    } else {
                        // Jogo 0 - 0 / Empate FPB (Opção A): Ambas as equipas ganham 1 ponto e registam 1 derrota (J = V + D)
                        tabelaMap[cNome].d += 1;
                        tabelaMap[cNome].pts += 1;
                        tabelaMap[fNome].d += 1;
                        tabelaMap[fNome].pts += 1;
                    }
                });

                // C.2) Processar jogos e resultados oficiais da série entre outros adversários FPB
                const JOGOS_OFICIAIS_SERIE_FALLBACK = {
                    'sub14_fem': [
                        { equipa_casa: 'Restauradores da Granja', equipa_fora: 'Famalicense AC', pontos_casa: 20, pontos_fora: 0 }
                    ]
                };
                let jogosSerieExtras = [];
                if (comp.jogos_serie && Array.isArray(comp.jogos_serie) && comp.jogos_serie.length > 0) {
                    jogosSerieExtras = comp.jogos_serie.filter(js => {
                        const cN = normalizarNomeEquipa(js.equipa_casa);
                        const fN = normalizarNomeEquipa(js.equipa_fora);
                        const jaProcessado = jogosComResultado.some(jr => 
                            normalizarNomeEquipa(jr.equipa_casa) === cN &&
                            normalizarNomeEquipa(jr.equipa_fora) === fN &&
                            (jr.data_jogo === js.data || !js.data)
                        );
                        return !jaProcessado;
                    });
                } else if (serieKey && JOGOS_OFICIAIS_SERIE_FALLBACK[serieKey]) {
                    jogosSerieExtras = JOGOS_OFICIAIS_SERIE_FALLBACK[serieKey];
                }
                jogosSerieExtras.forEach(j => {
                    const pCasa = parseInt(j.pontos_casa, 10);
                    const pFora = parseInt(j.pontos_fora, 10);
                    const cNome = normalizarNomeEquipa(j.equipa_casa);
                    const fNome = normalizarNomeEquipa(j.equipa_fora);
                    if (!cNome || !fNome) return;

                    if (!tabelaMap[cNome]) {
                        tabelaMap[cNome] = { nome: cNome, logo: null, j: 0, v: 0, d: 0, pm: 0, ps: 0, pts: 0 };
                    }
                    if (!tabelaMap[fNome]) {
                        tabelaMap[fNome] = { nome: fNome, logo: null, j: 0, v: 0, d: 0, pm: 0, ps: 0, pts: 0 };
                    }

                    tabelaMap[cNome].j += 1;
                    tabelaMap[fNome].j += 1;
                    tabelaMap[cNome].pm += pCasa;
                    tabelaMap[cNome].ps += pFora;
                    tabelaMap[fNome].pm += pFora;
                    tabelaMap[fNome].ps += pCasa;

                    if (pCasa > pFora) {
                        tabelaMap[cNome].v += 1;
                        tabelaMap[cNome].pts += 2;
                        tabelaMap[fNome].d += 1;
                        tabelaMap[fNome].pts += 1;
                    } else if (pFora > pCasa) {
                        tabelaMap[fNome].v += 1;
                        tabelaMap[fNome].pts += 2;
                        tabelaMap[cNome].d += 1;
                        tabelaMap[cNome].pts += 1;
                    } else {
                        // Jogo 0 - 0 / Empate FPB (Opção A): Ambas as equipas ganham 1 ponto e registam 1 derrota (J = V + D)
                        tabelaMap[cNome].d += 1;
                        tabelaMap[cNome].pts += 1;
                        tabelaMap[fNome].d += 1;
                        tabelaMap[fNome].pts += 1;
                    }
                });

                // D) Ordenação da Série: Equipas com jogos primeiro (PTS > DIF > V > PM), seguidas das sem jogos
                const equipasComJogos = [];
                const equipasSemJogos = [];

                Object.values(tabelaMap).forEach(eq => {
                    const dif = eq.pm - eq.ps;
                    const item = { ...eq, dif };
                    if (eq.j > 0) {
                        equipasComJogos.push(item);
                    } else {
                        equipasSemJogos.push(item);
                    }
                });

                equipasComJogos.sort((a, b) => {
                    if (b.pts !== a.pts) return b.pts - a.pts;
                    if (b.dif !== a.dif) return b.dif - a.dif;
                    if (b.v !== a.v) return b.v - a.v;
                    return b.pm - a.pm;
                });

                const ordemOficial = (serieKey && SERIES_OFICIAIS_BCV[serieKey]) ? SERIES_OFICIAIS_BCV[serieKey] : [];

                equipasSemJogos.sort((a, b) => {
                    const idxA = ordemOficial.findIndex(n => normalizarNomeEquipa(n).toLowerCase() === a.nome.toLowerCase());
                    const idxB = ordemOficial.findIndex(n => normalizarNomeEquipa(n).toLowerCase() === b.nome.toLowerCase());
                    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
                    if (idxA !== -1) return -1;
                    if (idxB !== -1) return 1;
                    return a.nome.localeCompare(b.nome);
                });

                equipas = [...equipasComJogos, ...equipasSemJogos].map((eq, i) => ({
                    ...eq,
                    pos: i + 1
                }));
            }

            if (equipas.length === 0) {
                return `
                    <div class="comp-classificacao-container">
                        <div class="comp-games-empty" style="padding: 14px 10px;">
                            <span class="empty-icon">📊</span>
                            <span style="font-weight: 700; color: var(--text-primary);">Ainda sem resultados oficiais registados para apurar a classificação desta época no site.</span>
                        </div>
                    </div>
                `;
            }

            const badgeFonte = isTabelaSerieOficial
                ? `⚡ Quadro Oficial da Série • ${comp.tag || 'FPB'}`
                : `⚡ Jogos apurados do Basket Clube de Valença`;

            return `
                <div class="comp-classificacao-container">
                    <div class="comp-classificacao-header" style="margin-bottom: 8px;">
                        <span class="comp-class-source-badge">${badgeFonte}</span>
                    </div>

                    <div class="comp-table-scroll">
                        <table class="comp-classificacao-table">
                            <thead>
                                <tr>
                                    <th class="th-pos">#</th>
                                    <th class="th-team">Equipa</th>
                                    <th class="th-num" title="Jogos Disputados">J</th>
                                    <th class="th-num" title="Vitórias">V</th>
                                    <th class="th-num" title="Derrotas">D</th>
                                    <th class="th-num col-pts-extra" title="Pontos Marcados">PM</th>
                                    <th class="th-num col-pts-extra" title="Pontos Sofridos">PS</th>
                                    <th class="th-num" title="Diferença de Pontos">DIF</th>
                                    <th class="th-num th-pts" title="Pontos de Classificação">PTS</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${equipas.map((eq, idx) => {
                                    const isBCV = eq.nome.toLowerCase().includes('valença') || eq.nome.toLowerCase().includes('bcv');
                                    const logo = window.obterLogoEquipa ? window.obterLogoEquipa(eq.nome, eq.logo) : eq.logo;
                                    const difStr = eq.dif > 0 ? `+${eq.dif}` : `${eq.dif}`;
                                    const posNum = eq.pos || (idx + 1);
                                    return `
                                        <tr class="${isBCV ? 'is-bcv-row' : ''}">
                                            <td class="td-pos">
                                                <span class="pos-badge ${posNum === 1 ? 'pos-first' : ''}">${posNum}</span>
                                            </td>
                                            <td class="td-team">
                                                <div class="td-team-content">
                                                    ${logo ? `<img src="${logo}" alt="" class="team-logo-icon" style="width: 18px; height: 18px;" onerror="this.style.display='none'">` : ''}
                                                    <span class="team-name" title="${eq.nome}">${eq.nome}</span>
                                                    ${isBCV ? `<span class="bcv-badge-tag">BCV</span>` : ''}
                                                </div>
                                            </td>
                                            <td class="td-num">${eq.j}</td>
                                            <td class="td-num v-color">${eq.v}</td>
                                            <td class="td-num d-color">${eq.d}</td>
                                            <td class="td-num col-pts-extra text-muted">${eq.pm}</td>
                                            <td class="td-num col-pts-extra text-muted">${eq.ps}</td>
                                            <td class="td-num dif-color ${eq.dif > 0 ? 'dif-pos' : eq.dif < 0 ? 'dif-neg' : ''}">${difStr}</td>
                                            <td class="td-num td-pts"><strong>${eq.pts}</strong></td>
                                        </tr>
                                    `;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                    <div class="comp-table-legend">
                        <span><strong>Regra Oficial FPB:</strong> Vitória = 2 Pts | Derrota = 1 Pt</span>
                    </div>
                </div>
            `;
        };

        grid.innerHTML = '';
        competicoesAtivas.forEach(comp => {
            const card = document.createElement('div');
            card.className = `competicao-card ${comp.tipo === 'nacional' ? 'nacional' : ''}`;

            const jogosAgenda = allAgenda.filter(j => j.publicado !== false && matchJogoCompeticao(j, comp));
            const jogosBCVResultados = allResultados.filter(j => j.publicado !== false && matchJogoCompeticao(j, comp));

            // Consolidar resultados: jogos do BC Valença + todos os jogos registados da série
            let jogosResultados = [...jogosBCVResultados];
            if (comp.jogos_serie && Array.isArray(comp.jogos_serie) && comp.jogos_serie.length > 0) {
                comp.jogos_serie.forEach(js => {
                    const cNome = (js.equipa_casa || '').trim().toLowerCase();
                    const fNome = (js.equipa_fora || '').trim().toLowerCase();
                    const jogoExistente = jogosResultados.find(jb => {
                        const matchCasa = (jb.equipa_casa || '').trim().toLowerCase() === cNome;
                        const matchFora = (jb.equipa_fora || '').trim().toLowerCase() === fNome;
                        if (!matchCasa || !matchFora) return false;
                        const matchData = (jb.data_jogo === js.data || !js.data || !jb.data_jogo);
                        const matchPts = (Number(jb.pontos_casa) === Number(js.pontos_casa) && Number(jb.pontos_fora) === Number(js.pontos_fora));
                        const matchJornada = (jb.jornada && js.jornada && Number(jb.jornada) === Number(js.jornada));
                        return matchData || matchPts || matchJornada;
                    });
                    if (jogoExistente) {
                        if (js.jornada) {
                            jogoExistente.jornada = js.jornada;
                            jogoExistente.competicao = `Jornada ${js.jornada}`;
                        }
                        if (!jogoExistente.data_jogo && js.data) {
                            jogoExistente.data_jogo = js.data;
                        }
                    } else {
                        jogosResultados.push({
                            id: js.id || `serie_${Math.random()}`,
                            equipa_casa: js.equipa_casa,
                            equipa_fora: js.equipa_fora,
                            pontos_casa: js.pontos_casa,
                            pontos_fora: js.pontos_fora,
                            data_jogo: js.data,
                            jornada: js.jornada,
                            competicao: js.jornada ? `Jornada ${js.jornada}` : (comp.sigla || comp.nome)
                        });
                    }
                });
            }

            // Deduplicação defensiva extra para garantir que nunca haja cartões duplicados do mesmo jogo
            const jogosUnicos = [];
            jogosResultados.forEach(j => {
                const jaAdicionado = jogosUnicos.some(u => {
                    const cNomeU = (u.equipa_casa || '').trim().toLowerCase();
                    const fNomeU = (u.equipa_fora || '').trim().toLowerCase();
                    const cNomeJ = (j.equipa_casa || '').trim().toLowerCase();
                    const fNomeJ = (j.equipa_fora || '').trim().toLowerCase();
                    if (cNomeU !== cNomeJ || fNomeU !== fNomeJ) return false;
                    const mesmaData = (u.data_jogo && j.data_jogo && u.data_jogo === j.data_jogo);
                    const mesmosPontos = (Number(u.pontos_casa) === Number(j.pontos_casa) && Number(u.pontos_fora) === Number(j.pontos_fora));
                    const mesmaJornada = (u.jornada && j.jornada && Number(u.jornada) === Number(j.jornada));
                    return mesmaData || mesmosPontos || mesmaJornada;
                });
                if (!jaAdicionado) {
                    jogosUnicos.push(j);
                }
            });
            jogosResultados = jogosUnicos;

            // Ordenar do mais recente ao mais antigo (Data Descendente > Jornada Descendente)
            jogosResultados.sort((a, b) => {
                const dataA = a.data_jogo || a.data || '';
                const dataB = b.data_jogo || b.data || '';
                if (dataA && dataB && dataA !== dataB) {
                    return dataB.localeCompare(dataA);
                }
                if (dataA && !dataB) return -1;
                if (!dataA && dataB) return 1;
                const jA = Number(a.jornada) || 0;
                const jB = Number(b.jornada) || 0;
                return jB - jA;
            });

            // Omissão inteligente de redundâncias no cabeçalho
            const nomeComp = comp.nome || '';
            const siglaComp = comp.sigla || '';
            // Se a sigla for apenas repetição de 'Sub 14' ou estiver contida no nome, não repete
            const ehSiglaRedundante = /sub\s*\d+/i.test(siglaComp) || nomeComp.toLowerCase().includes(siglaComp.toLowerCase());
            const mostrarSigla = siglaComp && !ehSiglaRedundante;

            // Ativação da Classificação para Seniores (CN2), Sub 14 Masc, Sub 14 Fem, Sub 16 Fem e Sub 18 Masc
            const compsComClassificacao = ['cn2', 'sub14_masc', 'sub14_fem', 'sub16_fem', 'sub18_masc'];
            const compIdLower = (comp.id || '').toLowerCase();
            const mostrarClassificacao = compsComClassificacao.includes(compIdLower) || 
                compIdLower.includes('cn2') ||
                compIdLower.includes('sen') ||
                (comp.tabela_serie && Array.isArray(comp.tabela_serie) && comp.tabela_serie.length >= 2);

            card.innerHTML = `
                <!-- Linha 1: Nome da Competição (Largura Total) -->
                <div class="competicao-title-row">
                    <h3 class="competicao-title">${comp.nome}</h3>
                </div>

                <!-- Linha 2: Tag da Série + Botão Agenda -->
                <div class="competicao-sub-row">
                    <div class="competicao-tags-group">
                        <span class="competicao-tag">${comp.tag}</span>
                        ${mostrarSigla ? `<span class="competicao-sigla">${comp.sigla}</span>` : ''}
                    </div>
                    <button type="button" class="competicao-tab-btn competicao-agenda-btn" data-action="agenda">
                        <span class="tab-icon">📅</span>
                        <span class="tab-text">Agenda</span>
                        ${jogosAgenda.length > 0 ? `<span class="tab-badge">${jogosAgenda.length}</span>` : ''}
                    </button>
                </div>

                <!-- Linha 3: Botões de Ação (Resultados e Classificação) -->
                <div class="competicao-actions-row">
                    <div class="competicao-tabs-bar">
                        <button type="button" class="competicao-tab-btn" data-action="resultados">
                            <span class="tab-icon">🏁</span>
                            <span class="tab-text">Resultados</span>
                            ${jogosResultados.length > 0 ? `<span class="tab-badge">${jogosResultados.length}</span>` : ''}
                        </button>
                        ${mostrarClassificacao ? `
                        <button type="button" class="competicao-tab-btn" data-action="classificacao">
                            <span class="tab-icon">📊</span>
                            <span class="tab-text">Classificação</span>
                        </button>
                        ` : ''}
                    </div>
                </div>

                <div class="competicao-tab-panel" style="display: none;"></div>

                <div class="competicao-footer">
                    <span style="font-size: 0.75rem; color: var(--text-secondary); font-weight: 600;">Época 2026/2027</span>
                    <a href="${obterUrlFPBOficial(comp)}" target="_blank" rel="noopener noreferrer" style="font-size: 0.72rem; color: var(--accent-primary); font-weight: 700; background: rgba(126,34,206,0.08); padding: 2px 8px; border-radius: 4px; text-decoration: none; display: inline-flex; align-items: center; gap: 3px;" title="Consultar no portal oficial da FPB">FPB Oficial ↗</a>
                </div>
            `;

            // Event Listeners de Todas as Abas (tanto do cabeçalho como da barra)
            const tabButtons = card.querySelectorAll('.competicao-tab-btn');
            const panel = card.querySelector('.competicao-tab-panel');
            let currentTab = null;

            const handleTabClick = (action) => {
                if (currentTab === action) {
                    panel.style.display = 'none';
                    tabButtons.forEach(b => b.classList.remove('active'));
                    currentTab = null;
                } else {
                    panel.style.display = 'block';
                    tabButtons.forEach(b => {
                        b.classList.toggle('active', b.dataset.action === action);
                    });

                    if (action === 'agenda') {
                        panel.innerHTML = renderAgendaList(jogosAgenda);
                    } else if (action === 'resultados') {
                        panel.innerHTML = renderResultadosList(jogosResultados);
                    } else if (action === 'classificacao') {
                        panel.innerHTML = renderClassificacaoTable(comp, jogosResultados, jogosAgenda);
                    }
                    currentTab = action;
                }
            };

            tabButtons.forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    handleTabClick(btn.dataset.action);
                });
            });

            grid.appendChild(card);
        });

        // Garantir que a secção fica visível de imediato em mobile e desktop
        const compWrapper = grid.closest('.reveal');
        if (compWrapper) compWrapper.classList.add('active');

    } catch (err) {
        console.warn("Aviso ao carregar secção de competições:", err);
    }
}




