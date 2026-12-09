/**
 * agenda.js - Basket Clube de Valença
 * Página Dedicada de Agenda Desportiva (com suporte a Inforcentro e Supabase)
 */

document.addEventListener('DOMContentLoaded', async () => {
    let supabase = null;
    if (typeof window.supabase !== 'undefined' && typeof SUPABASE_URL !== 'undefined' && typeof SUPABASE_ANON_KEY !== 'undefined') {
        supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    } else if (typeof window.supabaseClient !== 'undefined') {
        supabase = window.supabaseClient;
    }

    const listContainer = document.getElementById('agenda-page-list');
    if (!supabase || !listContainer) return;

    const urlParams = new URLSearchParams(window.location.search);
    const paramCompId = urlParams.get('comp') || '';
    const filtroEscalaoAtual = urlParams.get('escalao') || urlParams.get('equipa') || 'todos';

    let todasCompeticoes = [];
    let todosAgenda = [];

    async function fetchInforcentroMatchesSafe(stage, team, modeKey) {
        const baseUrl = `https://inforcentro.digitalizar-desporto.workers.dev/api/public/stages/${encodeURIComponent(stage)}`;
        const teamStr = (team || 'BC Valença').trim();
        const teamLower = teamStr.toLowerCase();
        try {
            const [r1, r2] = await Promise.all([
                teamStr ? fetch(`${baseUrl}?limit=100&team=${encodeURIComponent(teamStr)}`) : Promise.resolve(null),
                fetch(`${baseUrl}?limit=100`)
            ]);
            const list1 = (r1 && r1.ok) ? ((await r1.json())[modeKey] || []) : [];
            if (r2 && r2.ok) {
                const d2 = await r2.json();
                const allList = d2[modeKey] || [];
                const filtered = teamStr
                    ? allList.filter(m => {
                        const h = (m.home_team?.name || '').toLowerCase();
                        const a = (m.away_team?.name || '').toLowerCase();
                        return h.includes(teamLower) || a.includes(teamLower);
                    })
                    : allList;
                // Usar fallback se &team= falhou (0 jogos) ou omitiu equipas (ex: Mini 10 A/B/(F))
                const needsFallback = Boolean(teamStr) && (list1.length === 0 || filtered.length > list1.length);
                return { list: needsFallback ? filtered : list1, usedFallback: needsFallback, stageInfo: d2.stage || null };
            }
            return { list: list1, usedFallback: false, stageInfo: null };
        } catch (_) {}
        return { list: [], usedFallback: false, stageInfo: null };
    }

    function obterInforcentroParaFiltro(filtro, compId) {
        if (compId) {
            const byId = (todasCompeticoes || []).find(c => String(c.id) === String(compId));
            if (byId && byId.inforcentro_stage) {
                return {
                    comp: byId,
                    stage: String(byId.inforcentro_stage).trim(),
                    token: String(byId.inforcentro_token || 'ic_pub_222312279fd1584c95cf361a').trim(),
                    team: String(byId.inforcentro_team || 'BC Valença').trim()
                };
            }
        }
        if (!filtro || filtro === 'todos') return null;
        const f = filtro.toLowerCase().replace(/[^a-z0-9]/g, '');
        const comp = (todasCompeticoes || []).find(c => {
            if (!c.inforcentro_stage) return false;
            const cEsc = `${c.escalao || ''} ${c.sexo || ''} ${c.sigla || ''} ${c.equipa_label || ''} ${c.nome || ''}`.toLowerCase().replace(/[^a-z0-9]/g, '');
            if (cEsc === f || (c.sigla && c.sigla.toLowerCase().replace(/[^a-z0-9]/g, '') === f)) return true;
            if ((f.includes('sen') || f.includes('cn2')) && (cEsc.includes('sen') || cEsc.includes('cn2') || cEsc.includes('2div'))) return true;
            if (f.includes('18') && cEsc.includes('18')) return true;
            if (f.includes('16') && cEsc.includes('16')) return true;
            if (f.includes('14') && f.includes('mas') && cEsc.includes('14') && !cEsc.includes('fem')) return true;
            if (f.includes('14') && f.includes('fem') && cEsc.includes('14') && cEsc.includes('fem')) return true;
            return false;
        });
        if (comp && comp.inforcentro_stage) {
            return {
                comp,
                stage: String(comp.inforcentro_stage).trim(),
                token: String(comp.inforcentro_token || 'ic_pub_222312279fd1584c95cf361a').trim(),
                team: String(comp.inforcentro_team || 'BC Valença').trim()
            };
        }
        if (f.includes('sen') || f.includes('cn2')) {
            return {
                stage: 'fpb-11443-2-divisao-masculina-1-fase-serie-a-33450',
                token: 'ic_pub_222312279fd1584c95cf361a',
                team: 'BC Valença'
            };
        }
        return null;
    }

    function verificarMatchEscalao(jogo, filtro) {
        if (!filtro || filtro === 'todos') return true;
        const f = filtro.toLowerCase().replace(/[^a-z0-9]/g, '');
        const esc = (jogo.escalao || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const comp = (jogo.competicao || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const combined = esc + ' ' + comp;

        if (f.includes('14') && f.includes('mas')) {
            return combined.includes('14') && (combined.includes('mas') || !combined.includes('fem'));
        }
        if (f.includes('14') && f.includes('fem')) {
            return combined.includes('14') && combined.includes('fem');
        }
        if (f.includes('16') && f.includes('fem')) {
            return combined.includes('16') && combined.includes('fem');
        }
        if (f.includes('18') && f.includes('mas')) {
            return combined.includes('18') && (combined.includes('mas') || !combined.includes('fem'));
        }
        if (f.includes('sen') || f.includes('cn2')) {
            return combined.includes('sen') || combined.includes('cn2') || combined.includes('2div');
        }
        return combined.includes(f);
    }

    function normalizarHoraParaMinutos(horaStr) {
        if (!horaStr || typeof horaStr !== 'string') return 9999;
        const limpo = horaStr.trim().toLowerCase();
        if (limpo.includes('definir') || limpo === '-') return 9999;
        const match = limpo.match(/(\d{1,2})\s*[:hH]\s*(\d{2})/);
        if (match) return parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
        return 9999;
    }

    function formatarDataPt(dateStr) {
        if (!dateStr) return 'A definir';
        const parts = dateStr.split('-');
        if (parts.length !== 3) return dateStr;
        const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        return d.toLocaleDateString('pt-PT', { weekday: 'short', day: '2-digit', month: 'short' });
    }

    try {
        // Render imediato do widget Inforcentro via cache local (evita flash no mobile)
        try {
            const cached = localStorage.getItem('bcv_competicoes_cache');
            if (cached) {
                const parsed = JSON.parse(cached);
                if (Array.isArray(parsed)) todasCompeticoes = parsed;
            }
        } catch (_) {}
        const icCfgInicial = obterInforcentroParaFiltro(filtroEscalaoAtual, paramCompId);
        if (icCfgInicial) {
            listContainer.setAttribute('data-ic-stage', icCfgInicial.stage);
            listContainer.innerHTML = `<ic-matches token="${icCfgInicial.token}" stage="${icCfgInicial.stage}" mode="upcoming" team="${icCfgInicial.team}" theme="light" accent="#bf21d4" style="display: block; width: 100%;"></ic-matches>`;
        }

        const hojeStr = new Date().toISOString().split('T')[0];
        const [resConfig, resAgenda, resResultados] = await Promise.all([
            supabase.from('clube_config').select('dados').eq('chave', 'competicoes').maybeSingle(),
            supabase.from('agenda_bcv').select('*').gte('data_jogo', hojeStr).order('data_jogo', { ascending: true }),
            supabase.from('resultados_bcv').select('data_jogo, equipa_casa, equipa_fora, escalao')
        ]);

        todasCompeticoes = resConfig?.data?.dados || [];
        if (Array.isArray(todasCompeticoes) && todasCompeticoes.length > 0) {
            try { localStorage.setItem('bcv_competicoes_cache', JSON.stringify(todasCompeticoes)); } catch (_) {}
        }

        const icCfg = obterInforcentroParaFiltro(filtroEscalaoAtual, paramCompId);
        let fallbackGamesForSingleStage = null;
        if (icCfg) {
            const check = await fetchInforcentroMatchesSafe(icCfg.stage, icCfg.team, 'upcoming');
            if (!check.usedFallback) {
                if (listContainer.getAttribute('data-ic-stage') !== icCfg.stage) {
                    listContainer.setAttribute('data-ic-stage', icCfg.stage);
                    listContainer.innerHTML = `<ic-matches token="${icCfg.token}" stage="${icCfg.stage}" mode="upcoming" team="${icCfg.team}" theme="light" accent="#bf21d4" style="display: block; width: 100%;"></ic-matches>`;
                }
                return;
            }
            // Fallback ativado (ex: Mini 12M ou múltiplas equipas BCV no mesmo stage): renderizar card unificado diretamente
            const escLabel = icCfg.comp ? (icCfg.comp.sigla || `${icCfg.comp.escalao || ''} ${icCfg.comp.sexo || ''}`.trim()) : filtroEscalaoAtual;
            fallbackGamesForSingleStage = (check.list || []).map(m => ({
                id: 'ic_' + m.id,
                data_jogo: (m.scheduled_at || '').slice(0, 10),
                hora_jogo: m.match_time_label || '',
                equipa_casa: m.home_team?.name || '',
                equipa_fora: m.away_team?.name || '',
                logo_casa: m.home_team?.logo_url || '',
                logo_fora: m.away_team?.logo_url || '',
                local: m.venue || '',
                escalao: escLabel || 'BCV',
                competicao: icCfg.comp?.nome || 'Oficial FPB',
                publicado: true
            })).filter(g => g.data_jogo >= hojeStr);
        }
        listContainer.removeAttribute('data-ic-stage');

        const resultadosExistentes = resResultados?.data || [];
        const rawAgenda = (resAgenda?.data || []).filter(g => g.publicado !== false);

        // Integrar próximos jogos em tempo real do Inforcentro (quando na visão geral "todos" ou fallback)
        const icAgendaGames = [];
        if (fallbackGamesForSingleStage) {
            icAgendaGames.push(...fallbackGamesForSingleStage);
        } else if (Array.isArray(todasCompeticoes) && todasCompeticoes.length > 0) {
            const icJobs = todasCompeticoes
                .filter(c => c.ativo !== false)
                .map(c => {
                    const stage = (c.inforcentro_stage || '').trim() ||
                        ((c.id === 'cn2' || c.sigla === 'CN2' || /cn2|2\.?ª\s*div/i.test(c.nome || '')) ? 'fpb-11443-2-divisao-masculina-1-fase-serie-a-33450' : '');
                    if (!stage) return null;
                    const team = (c.inforcentro_team || 'BC Valença').trim();
                    const isCN2Comp = c.sigla === 'CN2' || /cn2|2\.?ª\s*div/i.test(c.nome || '');
                    const escLabel = isCN2Comp ? '2ª Divisão Masc (CN2)' : `${c.escalao || ''} ${c.sexo || ''}`.trim();
                    return { comp: c, stage, team, escLabel };
                })
                .filter(Boolean);

            const icResponses = await Promise.all(icJobs.map(async job => {
                const resIc = await fetchInforcentroMatchesSafe(job.stage, job.team, 'upcoming');
                return (resIc.list || []).map(m => ({
                    id: 'ic_' + m.id,
                    data_jogo: (m.scheduled_at || '').slice(0, 10),
                    hora_jogo: m.match_time_label || '',
                    equipa_casa: m.home_team?.name || '',
                    equipa_fora: m.away_team?.name || '',
                    logo_casa: m.home_team?.logo_url || '',
                    logo_fora: m.away_team?.logo_url || '',
                    local: m.venue || '',
                    escalao: job.escLabel || 'BCV',
                    competicao: job.comp.nome || 'Oficial FPB',
                    publicado: true
                })).filter(g => g.data_jogo >= hojeStr);
            }));

            icResponses.flat().forEach(g => icAgendaGames.push(g));
        }

        // Excluir jogos já concluídos que tenham resultado registado
        const agendaCombinada = [...icAgendaGames];
        rawAgenda.forEach(a => {
            const dupIc = agendaCombinada.some(ic =>
                ic.data_jogo === a.data_jogo &&
                (ic.equipa_casa || '').toLowerCase().trim() === (a.equipa_casa || '').toLowerCase().trim() &&
                (ic.equipa_fora || '').toLowerCase().trim() === (a.equipa_fora || '').toLowerCase().trim()
            );
            if (!dupIc) agendaCombinada.push(a);
        });

        todosAgenda = agendaCombinada.filter(a => {
            const jaTemRes = resultadosExistentes.some(r =>
                r.data_jogo === a.data_jogo &&
                (r.equipa_casa || '').toLowerCase().trim() === (a.equipa_casa || '').toLowerCase().trim() &&
                (r.equipa_fora || '').toLowerCase().trim() === (a.equipa_fora || '').toLowerCase().trim() &&
                (r.escalao || '').toLowerCase().slice(0, 6) === (a.escalao || '').toLowerCase().slice(0, 6)
            );
            return !jaTemRes;
        });

        const filtrados = fallbackGamesForSingleStage
            ? fallbackGamesForSingleStage.slice()
            : todosAgenda.filter(g => verificarMatchEscalao(g, filtroEscalaoAtual));
        filtrados.sort((a, b) => {
            const diff = (a.data_jogo || '').localeCompare(b.data_jogo || '');
            if (diff !== 0) return diff;
            return normalizarHoraParaMinutos(a.hora_jogo) - normalizarHoraParaMinutos(b.hora_jogo);
        });

        if (filtrados.length === 0) {
            listContainer.innerHTML = `
                <div style="padding: 45px 20px; text-align: center; color: var(--text-secondary); background: #ffffff; border-radius: 12px; border: 1px solid var(--border-color);">
                    <div style="font-size: 2rem; margin-bottom: 10px;">📅</div>
                    <h3 style="margin: 0 0 6px 0; color: var(--text-primary);">Sem jogos agendados</h3>
                    <p style="margin: 0; font-size: 0.9rem;">Não existem próximos jogos agendados para este escalão no momento.</p>
                </div>
            `;
            return;
        }

        const formatarDataWidget = (dateStr) => {
            if (!dateStr) return 'A DEFINIR';
            const parts = dateStr.split('-');
            if (parts.length !== 3) return dateStr;
            const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
            return d.toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/ de /g, ' ').replace('.', '').toUpperCase();
        };

        const rowsHtml = filtrados.map(g => {
            const isTorneio = g.tipo_evento === 'torneio' || /torneio|concentra|festival/i.test(`${g.competicao || ''} ${g.equipa_casa || ''}`);
            const dataFmt = formatarDataWidget(g.data_jogo);
            const horaFmt = g.hora_jogo ? g.hora_jogo.trim() : '';
            const localTxt = g.local ? g.local.trim() : '';
            const mapsUrl = localTxt ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(localTxt)}` : '';

            if (isTorneio) {
                const tituloTorneio = g.competicao || g.equipa_casa || 'Torneio / Concentração';
                return `
                    <div class="ic-u-row">
                        <div class="ic-u-meta-top">
                            <span class="ic-u-date">${dataFmt}${horaFmt ? ' · ' + horaFmt : ''}</span>
                            <span class="ic-u-esc">${g.escalao || 'Torneio'}</span>
                        </div>
                        <div style="font-weight: 700; font-size: 0.9rem; color: #0f172a;">🏆 ${tituloTorneio}</div>
                        ${localTxt ? `<a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" class="ic-u-venue">${localTxt} ↗</a>` : ''}
                    </div>
                `;
            }

            const logoC = g.logo_casa || (window.obterLogoEquipa ? window.obterLogoEquipa(g.equipa_casa) : '');
            const logoF = g.logo_fora || (window.obterLogoEquipa ? window.obterLogoEquipa(g.equipa_fora) : '');
            const isCasaBCV = /valen[cç]a|bcv/i.test(g.equipa_casa || '');
            const isForaBCV = /valen[cç]a|bcv/i.test(g.equipa_fora || '');

            return `
                <div class="ic-u-row">
                    <div class="ic-u-meta-top">
                        <span class="ic-u-date">${dataFmt}${horaFmt ? ' · ' + horaFmt : ''}</span>
                        <span class="ic-u-esc">${g.escalao || 'BCV'}</span>
                    </div>
                    <div class="ic-u-team-line">
                        <div class="ic-u-team-left">
                            ${logoC ? `<img src="${logoC}" alt="" class="ic-u-logo" onerror="this.style.display='none'">` : '<span style="font-size:14px;">🏀</span>'}
                            <span class="ic-u-name ${isCasaBCV ? 'is-bcv' : ''}">${g.equipa_casa || ''}</span>
                        </div>
                    </div>
                    <div class="ic-u-team-line">
                        <div class="ic-u-team-left">
                            ${logoF ? `<img src="${logoF}" alt="" class="ic-u-logo" onerror="this.style.display='none'">` : '<span style="font-size:14px;">🏀</span>'}
                            <span class="ic-u-name ${isForaBCV ? 'is-bcv' : ''}">${g.equipa_fora || ''}</span>
                        </div>
                    </div>
                    ${localTxt ? `<a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" class="ic-u-venue">${localTxt} ↗</a>` : ''}
                </div>
            `;
        }).join('');

        listContainer.innerHTML = `
            <div class="ic-unified-card">
                <div class="ic-u-head">
                    <div>
                        <h2 class="ic-u-title">Agenda Desportiva</h2>
                        <p class="ic-u-sub">Próximos Jogos · Época 2026/2027</p>
                    </div>
                    <span class="ic-u-badge">BC Valença</span>
                </div>
                <div>${rowsHtml}</div>
            </div>
        `;
    } catch (err) {
        console.error('Erro ao carregar agenda:', err);
        listContainer.innerHTML = `<div style="padding: 25px; text-align: center; color: #dc2626; background: #fff; border-radius: 12px;">Erro ao carregar agenda: ${err.message}</div>`;
    }
});
