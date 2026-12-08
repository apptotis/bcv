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
    const filtroEscalaoAtual = urlParams.get('escalao') || urlParams.get('equipa') || 'todos';

    let todasCompeticoes = [];
    let todosAgenda = [];

    function obterInforcentroParaFiltro(filtro) {
        if (!filtro || filtro === 'todos') return null;
        const f = filtro.toLowerCase().replace(/[^a-z0-9]/g, '');
        const comp = (todasCompeticoes || []).find(c => {
            if (!c.inforcentro_stage) return false;
            const cEsc = `${c.escalao || ''} ${c.sexo || ''} ${c.sigla || ''} ${c.nome || ''}`.toLowerCase().replace(/[^a-z0-9]/g, '');
            if ((f.includes('sen') || f.includes('cn2')) && (cEsc.includes('sen') || cEsc.includes('cn2') || cEsc.includes('2div'))) return true;
            if (f.includes('18') && cEsc.includes('18')) return true;
            if (f.includes('16') && cEsc.includes('16')) return true;
            if (f.includes('14') && f.includes('mas') && cEsc.includes('14') && !cEsc.includes('fem')) return true;
            if (f.includes('14') && f.includes('fem') && cEsc.includes('14') && cEsc.includes('fem')) return true;
            return false;
        });
        if (comp && comp.inforcentro_stage) {
            return {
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
        const hojeStr = new Date().toISOString().split('T')[0];
        const [resConfig, resAgenda, resResultados] = await Promise.all([
            supabase.from('clube_config').select('dados').eq('chave', 'competicoes').maybeSingle(),
            supabase.from('agenda_bcv').select('*').gte('data_jogo', hojeStr).order('data_jogo', { ascending: true }),
            supabase.from('resultados_bcv').select('data_jogo, equipa_casa, equipa_fora, escalao')
        ]);

        todasCompeticoes = resConfig?.data?.dados || [];

        const icCfg = obterInforcentroParaFiltro(filtroEscalaoAtual);
        if (icCfg) {
            listContainer.innerHTML = `<ic-matches token="${icCfg.token}" stage="${icCfg.stage}" mode="upcoming" team="${icCfg.team}" theme="light" accent="#bf21d4" style="display: block; width: 100%;"></ic-matches>`;
            return;
        }

        const resultadosExistentes = resResultados?.data || [];
        const rawAgenda = (resAgenda?.data || []).filter(g => g.publicado !== false);

        // Integrar próximos jogos em tempo real do Inforcentro (quando na visão geral "todos")
        const icAgendaGames = [];
        if (Array.isArray(todasCompeticoes) && todasCompeticoes.length > 0) {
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
                try {
                    const r = await fetch(`https://inforcentro.digitalizar-desporto.workers.dev/api/public/stages/${encodeURIComponent(job.stage)}?limit=100&team=${encodeURIComponent(job.team)}`);
                    if (!r.ok) return [];
                    const data = await r.json();
                    return (data.upcoming || []).map(m => ({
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
                } catch (_) {
                    return [];
                }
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

        const filtrados = todosAgenda.filter(g => verificarMatchEscalao(g, filtroEscalaoAtual));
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

        listContainer.innerHTML = filtrados.map(g => {
            const isTorneio = g.tipo_evento === 'torneio' || /torneio|concentra|festival/i.test(`${g.competicao || ''} ${g.equipa_casa || ''}`);
            const dataFmt = formatarDataPt(g.data_jogo);
            const horaFmt = g.hora_jogo ? g.hora_jogo : 'Hora a definir';
            const localTxt = g.local ? g.local : '';
            const mapsUrl = localTxt ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(localTxt)}` : '';

            if (isTorneio) {
                const tituloTorneio = g.competicao || g.equipa_casa || 'Torneio / Concentração';
                return `
                    <div class="game-schedule-item" style="background: #ffffff; border: 1px solid var(--border-color); border-left: 4px solid #7e22ce; border-radius: 12px; padding: 14px 16px; box-shadow: var(--shadow-sm);">
                        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; flex-wrap: wrap;">
                            <span style="background: rgba(126, 34, 206, 0.1); color: #7e22ce; font-size: 0.76rem; font-weight: 800; padding: 3px 10px; border-radius: 999px;">🏆 ${g.escalao || 'Torneio'}</span>
                            <span style="font-size: 0.8rem; font-weight: 700; color: #334155;">📅 ${dataFmt} • ⏰ ${horaFmt}</span>
                        </div>
                        <div style="font-weight: 800; font-size: 1rem; color: #0f172a; margin-bottom: 6px;">${tituloTorneio}</div>
                        ${localTxt ? `<a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" style="font-size: 0.8rem; color: #64748b; text-decoration: none;">📍 ${localTxt} ↗</a>` : ''}
                    </div>
                `;
            }

            const logoC = g.logo_casa || (window.obterLogoEquipa ? window.obterLogoEquipa(g.equipa_casa) : '');
            const logoF = g.logo_fora || (window.obterLogoEquipa ? window.obterLogoEquipa(g.equipa_fora) : '');
            const isCasaBCV = /valen[cç]a|bcv/i.test(g.equipa_casa || '');
            const isForaBCV = /valen[cç]a|bcv/i.test(g.equipa_fora || '');

            return `
                <div class="game-schedule-item" style="background: #ffffff; border: 1px solid var(--border-color); border-left: 4px solid #7e22ce; border-radius: 12px; padding: 14px 16px; box-shadow: var(--shadow-sm);">
                    <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px; flex-wrap: wrap;">
                        <span style="background: rgba(126, 34, 206, 0.1); color: #7e22ce; font-size: 0.76rem; font-weight: 800; padding: 3px 10px; border-radius: 999px;">${g.escalao || 'BCV'}</span>
                        <span style="font-size: 0.8rem; font-weight: 700; color: #334155;">📅 ${dataFmt} • ⏰ ${horaFmt}</span>
                    </div>
                    <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 8px;">
                        <div style="flex: 1; display: flex; align-items: center; justify-content: flex-end; gap: 8px; text-align: right;">
                            <span style="font-weight: ${isCasaBCV ? '800' : '600'}; color: ${isCasaBCV ? '#7e22ce' : '#0f172a'}; font-size: 0.92rem;">${g.equipa_casa || ''}</span>
                            ${logoC ? `<img src="${logoC}" alt="" style="width: 26px; height: 26px; object-fit: contain; flex-shrink: 0;" onerror="this.style.display='none'">` : ''}
                        </div>
                        <span style="background: #f1f5f9; color: #475569; font-weight: 800; font-size: 0.74rem; padding: 3px 8px; border-radius: 999px;">VS</span>
                        <div style="flex: 1; display: flex; align-items: center; justify-content: flex-start; gap: 8px; text-align: left;">
                            ${logoF ? `<img src="${logoF}" alt="" style="width: 26px; height: 26px; object-fit: contain; flex-shrink: 0;" onerror="this.style.display='none'">` : ''}
                            <span style="font-weight: ${isForaBCV ? '800' : '600'}; color: ${isForaBCV ? '#7e22ce' : '#0f172a'}; font-size: 0.92rem;">${g.equipa_fora || ''}</span>
                        </div>
                    </div>
                    <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 6px; padding-top: 8px; border-top: 1px dashed #e2e8f0; font-size: 0.78rem; color: #64748b;">
                        <span>${g.competicao ? `🏆 ${g.competicao}` : ''}</span>
                        ${localTxt ? `<a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" style="color: #64748b; text-decoration: none;">📍 ${localTxt} ↗</a>` : ''}
                    </div>
                </div>
            `;
        }).join('');
    } catch (err) {
        console.error('Erro ao carregar agenda:', err);
        listContainer.innerHTML = `<div style="padding: 25px; text-align: center; color: #dc2626; background: #fff; border-radius: 12px;">Erro ao carregar agenda: ${err.message}</div>`;
    }
});
