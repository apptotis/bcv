/**
 * Lógica do Painel de Administração Principal do BCV
 */

document.addEventListener('DOMContentLoaded', async () => {
    // 1. Inicializar Supabase a partir do config.js
    const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

    // 2. Elementos DOM
    const loginContainer = document.getElementById('admin-login-container');
    const adminPanel = document.getElementById('admin-panel');
    const loginForm = document.getElementById('login-form');
    const loginError = document.getElementById('login-error');
    const btnLogout = document.getElementById('btn-logout');
    const btnLogin = document.getElementById('btn-login');
    const adminNameSpan = document.getElementById('admin-name');

    // Estado Global de Atletas
    let currentAtletas = [];
    window.currentAtletas = currentAtletas;

    // Helper: Sanitização HTML segura
    function escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }
    window.escapeHtml = escapeHtml;

    // 3. Verificar Sessão Atual no arranque
    async function checkSession() {
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (session) {
            verifyAdminRole(session.user);
        } else {
            showLogin();
        }
    }

    // 4. Verificar Permissões (Role e Permissões de Menus com Fallback Seguro)
    async function verifyAdminRole(user) {
        try {
            let profile = null;
            
            // 1. Tentar consultar em public.users por ID
            try {
                const { data: profileById } = await supabase
                    .from('users')
                    .select('*')
                    .eq('id', user.id)
                    .maybeSingle();
                if (profileById) profile = profileById;
            } catch (e) {
                console.warn("Consulta por ID falhou:", e);
            }

            // 2. Se não encontrou por ID, tentar por Email
            if (!profile && user.email) {
                try {
                    const { data: profileByEmail } = await supabase
                        .from('users')
                        .select('*')
                        .eq('email', user.email)
                        .maybeSingle();
                    if (profileByEmail) profile = profileByEmail;
                } catch (e) {
                    console.warn("Consulta por Email falhou:", e);
                }
            }

            // 3. Se ainda não existir registo na tabela pública, conceder acesso como Admin Total (Sessão auth válida)
            if (!profile) {
                console.warn("Perfil não encontrado na tabela 'users'. A conceder acesso de emergência à conta autenticada:", user.email);
                profile = {
                    nome: user.user_metadata?.nome || (user.email ? user.email.split('@')[0] : 'Administrador'),
                    role: 'admin',
                    permissoes: ['noticias', 'agenda', 'resultados', 'galeria', 'equipas', 'atletas', 'config']
                };
            }

            const role = (profile.role || 'admin').toLowerCase();
            const allowedRoles = ['admin', 'editor', 'redator', 'treinador', 'diretor', 'seccionista', 'pagamentos', 'diretor_pagamentos', 'tesoureiro', 'personalizado', 'user'];
            const userPerms = Array.isArray(profile.permissoes) ? profile.permissoes : [];
            const isAllowed = allowedRoles.includes(role) || userPerms.length > 0 || role === 'admin';

            if (isAllowed) {
                // Redirecionamento automático para portais dedicados mobile
                if (role === 'pagamentos' || role === 'tesoureiro' || role === 'diretor_pagamentos') {
                    window.location.href = 'pagamentos.html';
                    return;
                }
                if (role === 'diretor' || role === 'seccionista') {
                    window.location.href = 'diretor.html';
                    return;
                }
                if (role === 'treinador') {
                    window.location.href = 'treinador.html';
                    return;
                }
                if (role === 'redator') {
                    window.location.href = 'redator.html';
                    return;
                }

                // Acesso permitido ao painel geral
                if (adminNameSpan) {
                    adminNameSpan.textContent = profile.nome || user.email || 'Utilizador';
                }
                
                // Configurar visibilidade dos menus consoante as permissões
                setupRolePermissions(profile);
                
                showAdminPanel();
            } else {
                throw new Error("Acesso Negado: Não tem permissões ativas para aceder a este portal.");
            }
        } catch (error) {
            console.error("Erro na verificação de permissões:", error);
            showError(error.message || "Erro ao validar permissões.");
            await supabase.auth.signOut();
            showLogin();
        }
    }

    // Ocultar ou mostrar menus dinamicamente consoante as permissões
    function setupRolePermissions(profile) {
        const isAdmin = !profile || !profile.role || profile.role === 'admin';
        const userPerms = (profile && Array.isArray(profile.permissoes)) ? profile.permissoes : [];
        const role = (profile && profile.role) ? profile.role.toLowerCase() : 'admin';

        const menuMap = [
            { tab: 'tab-users', allow: isAdmin },
            { tab: 'tab-atletas', allow: isAdmin || userPerms.includes('atletas') || role === 'treinador' },
            { tab: 'tab-equipamentos', allow: isAdmin || userPerms.includes('equipamentos') || role === 'treinador' },
            { tab: 'tab-desportiva', allow: isAdmin || userPerms.includes('desportiva') || role === 'treinador' },
            { tab: 'tab-financeira', allow: isAdmin || userPerms.includes('financeira') },
            { tab: 'tab-noticias', allow: isAdmin || userPerms.includes('noticias') || role === 'editor' },
            { tab: 'tab-agenda', allow: isAdmin || userPerms.includes('agenda') || role === 'editor' },
            { tab: 'tab-resultados', allow: isAdmin || userPerms.includes('resultados') },
            { tab: 'tab-galeria', allow: isAdmin || userPerms.includes('galeria') || role === 'editor' },
            { tab: 'tab-equipas', allow: isAdmin || userPerms.includes('equipas') || role === 'treinador' },
            { tab: 'tab-competicoes', allow: isAdmin || role === 'diretor' || userPerms.includes('competicoes') || userPerms.includes('resultados') || userPerms.includes('equipas') || userPerms.length === 0 },
            { tab: 'tab-patrocinadores', allow: isAdmin || userPerms.includes('patrocinadores') },
            { tab: 'tab-publicidade', allow: isAdmin || userPerms.includes('publicidade') || userPerms.includes('patrocinadores') },
            { tab: 'tab-biblioteca', allow: isAdmin },
            { tab: 'tab-config', allow: isAdmin || userPerms.includes('config') }
        ];

        menuMap.forEach(({ tab, allow }) => {
            const btn = document.querySelector(`[data-tab="${tab}"]`);
            if (btn) {
                const li = btn.closest('li');
                if (li) li.style.display = allow ? 'block' : 'none';
            }
        });
    }

    // 5. Função de Login
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const email = document.getElementById('admin-email').value;
        const password = document.getElementById('admin-password').value;
        
        // Estado de loading
        btnLogin.textContent = "A Autenticar...";
        btnLogin.disabled = true;
        hideError();

        try {
            const { data, error } = await supabase.auth.signInWithPassword({
                email: email,
                password: password
            });

            if (error) throw error;

            if (data && data.user) {
                // Após o login, verificar permissões
                await verifyAdminRole(data.user);
            }
        } catch (error) {
            console.error("Erro no login:", error);
            showError(error.message || "Credenciais inválidas ou acesso negado.");
        } finally {
            btnLogin.textContent = "Aceder";
            btnLogin.disabled = false;
        }
    });

    // 6. Função de Logout
    btnLogout.addEventListener('click', async () => {
        await supabase.auth.signOut();
        showLogin();
    });

    // Utilitários de Interface
    function showLogin() {
        loginContainer.classList.remove('hidden');
        adminPanel.classList.add('hidden');
        
        // Limpar os campos do login
        document.getElementById('admin-password').value = '';
    }

    function resetTabsToDashboard() {
        const tabBtns = document.querySelectorAll('.tab-btn');
        const tabPanes = document.querySelectorAll('.tab-pane');
        
        // Remover estado ativo de tudo
        tabBtns.forEach(b => b.classList.remove('active'));
        tabPanes.forEach(p => p.classList.add('hidden'));
        
        // Ativar o Dashboard
        const dashBtn = document.querySelector('[data-tab="tab-dashboard"]');
        const dashPane = document.getElementById('tab-dashboard');
        
        if (dashBtn) dashBtn.classList.add('active');
        if (dashPane) dashPane.classList.remove('hidden');
    }

    function showAdminPanel() {
        loginContainer.classList.add('hidden');
        adminPanel.classList.remove('hidden');
        
        // Forçar sempre a abertura no Dashboard para evitar bugs de ecrãs escondidos
        resetTabsToDashboard();
    }

    function showError(msg) {
        loginError.textContent = msg;
        loginError.classList.remove('hidden');
    }

    function hideError() {
        loginError.classList.add('hidden');
    }

    // ==========================================
    // 7. Lógica de Tabs (Menu Lateral)
    // ==========================================
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabPanes = document.querySelectorAll('.tab-pane');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            
            // Remover active de todos
            tabBtns.forEach(b => b.classList.remove('active'));
            tabPanes.forEach(p => p.classList.add('hidden'));

            // Ativar o clicado
            btn.classList.add('active');
            const targetId = btn.getAttribute('data-tab');
            document.getElementById(targetId).classList.remove('hidden');

            if (targetId === 'tab-users') {
                loadUsers();
                if (typeof resetUserForm === 'function') resetUserForm();
            }

            if (targetId === 'tab-galeria') {
                if (typeof loadAlbunsAdmin === 'function') loadAlbunsAdmin();
            }

            if (targetId === 'tab-atletas') {
                if (typeof loadAtletas === 'function') loadAtletas();
                if (typeof resetAtletaForm === 'function') resetAtletaForm();
            }

            if (targetId === 'tab-equipamentos') {
                if (typeof loadEquipamentos === 'function') loadEquipamentos();
            }
        });
    });

    // ==========================================
    // Mostrar/Ocultar Palavra-Passe
    // ==========================================
    const togglePasswordBtns = document.querySelectorAll('.toggle-password');
    togglePasswordBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-target');
            const input = document.getElementById(targetId);
            
            if (input.type === 'password') {
                input.type = 'text';
                btn.textContent = '🔒';
            } else {
                input.type = 'password';
                btn.textContent = '👁️';
            }
        });
    });

    // ==========================================
    // 8. Gestão de Utilizadores (Criar, Editar, Apagar)
    // ==========================================
    const usersTableBody = document.getElementById('users-table-body');
    const formCreateUser = document.getElementById('form-create-user');
    const createUserMsg = document.getElementById('create-user-msg');
    const btnCreateUser = document.getElementById('btn-create-user');
    const btnCancelEdit = document.getElementById('btn-cancel-edit');
    const formUserTitle = document.getElementById('form-user-title');
    const editUserIdInput = document.getElementById('edit-user-id');
    const passwordHint = document.getElementById('password-hint');
    const passwordInput = document.getElementById('new-user-password');
    const roleSelect = document.getElementById('new-user-role');
    const userRoleHelp = document.getElementById('user-role-help');
    const containerPermissoes = document.getElementById('container-permissoes-custom');
    const checkboxesPermissoes = document.querySelectorAll('input[name="user_permissoes"]');
    const btnSelectAllPerms = document.getElementById('btn-select-all-perms');
    const btnClearAllPerms = document.getElementById('btn-clear-all-perms');

    const MODULO_LABELS = {
        'noticias': 'Notícias',
        'agenda': 'Agenda',
        'resultados': 'Resultados',
        'galeria': 'Galeria',
        'equipas': 'Equipas',
        'atletas': 'Atletas',
        'equipamentos': 'Equipamentos',
        'desportiva': 'Gestão Desportiva',
        'financeira': 'Gestão Financeira',
        'patrocinadores': 'Patrocinadores',
        'config': 'Configurações'
    };

    function updateUserRoleHelp(role) {
        if (!userRoleHelp) return;
        const r = (role || '').toLowerCase();
        if (r === 'admin') {
            userRoleHelp.style.display = 'block';
            userRoleHelp.style.background = '#f3e8ff';
            userRoleHelp.style.color = '#6b21a8';
            userRoleHelp.style.border = '1px solid #d8b4fe';
            userRoleHelp.innerHTML = '⭐ <strong>Administrador Total:</strong> Acesso ilimitado e completo a todas as páginas e menus do Painel Admin.';
        } else if (r === 'diretor_pagamentos') {
            userRoleHelp.style.display = 'block';
            userRoleHelp.style.background = '#f0fdf4';
            userRoleHelp.style.color = '#166534';
            userRoleHelp.style.border = '1px solid #bbf7d0';
            userRoleHelp.innerHTML = '👔💳 <strong>Diretor & Pagamentos (Mobile):</strong> Acesso total ao <strong>Portal de Pagamentos</strong> (<code>pagamentos.html</code>) para cobrança de quotas e ao <strong>Portal do Diretor</strong> (<code>diretor.html</code>) para diário de presenças, plantel e SOS dos escalões selecionados abaixo.';
        } else if (r === 'pagamentos') {
            userRoleHelp.style.display = 'block';
            userRoleHelp.style.background = '#f0f9ff';
            userRoleHelp.style.color = '#0369a1';
            userRoleHelp.style.border = '1px solid #bae6fd';
            userRoleHelp.innerHTML = '💶 <strong>Responsável de Pagamentos de Escalão (Mobile):</strong> Acede ao Portal de Pagamentos (<code>pagamentos.html</code>) para controlo de mensalidades, equipamentos e exames médicos dos escalões selecionados.';
        } else if (r === 'treinador') {
            userRoleHelp.style.display = 'block';
            userRoleHelp.style.background = '#eff6ff';
            userRoleHelp.style.color = '#1e40af';
            userRoleHelp.style.border = '1px solid #bfdbfe';
            userRoleHelp.innerHTML = '🏀 <strong>Treinador (Mobile):</strong> Acede ao Portal do Treinador (<code>treinador.html</code>). Selecione o(s) escalão(ões) abaixo para acesso imediato.';
        } else if (r === 'diretor') {
            userRoleHelp.style.display = 'block';
            userRoleHelp.style.background = '#ecfdf5';
            userRoleHelp.style.color = '#065f46';
            userRoleHelp.style.border = '1px solid #a7f3d0';
            userRoleHelp.innerHTML = '📱 <strong>Diretor (Mobile):</strong> Acede ao Portal do Diretor (<code>diretor.html</code>). Selecione o(s) escalão(ões) abaixo para acesso imediato.';
        } else if (r === 'redator') {
            userRoleHelp.style.display = 'block';
            userRoleHelp.style.background = '#fff7ed';
            userRoleHelp.style.color = '#9a3412';
            userRoleHelp.style.border = '1px solid #fed7aa';
            userRoleHelp.innerHTML = '📰 <strong>Redator de Notícias (Mobile):</strong> Acede ao Portal do Redator (<code>redator.html</code>) para criar, editar e publicar artigos.';
        } else if (r === 'personalizado') {
            userRoleHelp.style.display = 'block';
            userRoleHelp.style.background = '#f8fafc';
            userRoleHelp.style.color = '#334155';
            userRoleHelp.style.border = '1px solid #cbd5e1';
            userRoleHelp.innerHTML = '💻 <strong>Personalizado:</strong> Acede ao Painel de Administração apenas às páginas e opções de menu selecionadas abaixo.';
        } else {
            userRoleHelp.style.display = 'none';
        }
    }

    const btnSelectAllEscPag = document.getElementById('btn-select-all-esc-pag');
    if (btnSelectAllEscPag) {
        btnSelectAllEscPag.addEventListener('click', () => {
            const allCbs = document.querySelectorAll('input[name="user_escaloes_pagamentos"]');
            const anyUnchecked = Array.from(allCbs).some(cb => !cb.checked);
            allCbs.forEach(cb => cb.checked = anyUnchecked);
            btnSelectAllEscPag.textContent = anyUnchecked ? '✕ Desmarcar' : '✓ Todos';
        });
    }

    if (roleSelect) {
        roleSelect.addEventListener('change', () => {
            const val = roleSelect.value;
            updateUserRoleHelp(val);
            const containerEscaloesPag = document.getElementById('container-escaloes-pagamentos');
            const rolesWithEscaloes = ['pagamentos', 'diretor_pagamentos', 'diretor', 'treinador'];
            if (rolesWithEscaloes.includes(val)) {
                if (containerEscaloesPag) containerEscaloesPag.style.display = 'block';
            } else {
                if (containerEscaloesPag) containerEscaloesPag.style.display = 'none';
                document.querySelectorAll('input[name="user_escaloes_pagamentos"]').forEach(cb => cb.checked = false);
            }

            if (val === 'personalizado') {
                if (containerPermissoes) containerPermissoes.style.display = 'block';
            } else {
                if (containerPermissoes) containerPermissoes.style.display = 'none';
                checkboxesPermissoes.forEach(cb => cb.checked = false);
            }
        });
    }

    if (btnSelectAllPerms) {
        btnSelectAllPerms.addEventListener('click', () => {
            checkboxesPermissoes.forEach(cb => cb.checked = true);
        });
    }

    if (btnClearAllPerms) {
        btnClearAllPerms.addEventListener('click', () => {
            checkboxesPermissoes.forEach(cb => cb.checked = false);
        });
    }

    function getSelectedPermissions() {
        const selected = [];
        checkboxesPermissoes.forEach(cb => {
            if (cb.checked) selected.push(cb.value);
        });
        return selected;
    }

    function setSelectedPermissions(perms) {
        const list = Array.isArray(perms) ? perms : [];
        checkboxesPermissoes.forEach(cb => {
            cb.checked = list.includes(cb.value);
        });
    }

    function resetUserForm() {
        if(formCreateUser) formCreateUser.reset();
        editUserIdInput.value = '';
        delete editUserIdInput.dataset.escalaoAfeto;
        const nickInput = document.getElementById('new-user-nickname');
        if (nickInput) nickInput.value = '';
        formUserTitle.textContent = 'Criar Novo Utilizador';
        btnCreateUser.textContent = 'Criar Utilizador';
        btnCancelEdit.classList.add('hidden');
        passwordHint.style.display = 'none';
        passwordInput.required = true;
        document.getElementById('new-user-email').disabled = false;
        const containerEscaloesPag = document.getElementById('container-escaloes-pagamentos');
        if (containerEscaloesPag) containerEscaloesPag.style.display = 'none';
        document.querySelectorAll('input[name="user_escaloes_pagamentos"]').forEach(cb => cb.checked = false);
        if (containerPermissoes) containerPermissoes.style.display = 'none';
        if (userRoleHelp) userRoleHelp.style.display = 'none';
        checkboxesPermissoes.forEach(cb => cb.checked = false);
        if(createUserMsg) createUserMsg.classList.add('hidden');
    }

    // Sincronização Inteligente entre Utilizadores (Users) e Fichas de Staff (Atletasbcv)
    async function sincronizarUserComAtletas(user) {
        if (!user || (!user.nome && !user.email)) return;
        const role = (user.role || '').toLowerCase();
        if (role !== 'treinador' && role !== 'diretor' && role !== 'seccionista') return;

        try {
            const funcaoStaff = (role === 'treinador') ? 'Treinador' : 'Diretor';
            const uNome = (user.nome || user.email.split('@')[0]).trim();
            const uEmail = (user.email || '').trim().toLowerCase();
            const uNickname = (user.nickname || '').trim();

            // Buscar todos os atletas/staff para verificar existência segura
            const { data: todosAtletas, error } = await supabase
                .from('atletasbcv')
                .select('id, nome, nickname, email, funcao, escalao, epoca, telefone');

            if (error) throw error;
            const atlList = todosAtletas || [];

            // Procurar ficha que já seja STAFF (não atleta jogador)
            let existingStaff = atlList.find(a => {
                const f = (a.funcao || '').toLowerCase();
                const isStaff = f && !f.includes('jogador') && !f.includes('jogadora');
                if (!isStaff) return false;
                const aEmail = (a.email || '').trim().toLowerCase();
                const aNome = (a.nome || '').trim().toLowerCase();
                return (uEmail && aEmail === uEmail) || (uNome && aNome === uNome.toLowerCase());
            });

            if (existingStaff) {
                const updates = {};
                updates.funcao = funcaoStaff;
                if (uNickname) updates.nickname = uNickname;
                if (user.telemovel && !existingStaff.telefone) updates.telefone = user.telemovel;
                if (user.email && !existingStaff.email) updates.email = user.email;
                if (!existingStaff.epoca || !existingStaff.epoca.includes('2026/2027')) updates.epoca = '2026/2027';
                await supabase.from('atletasbcv').update(updates).eq('id', existingStaff.id);
            } else {
                // Inserir novo elemento de staff em atletasbcv (sem alterar jogadores existentes)
                const defaultNick = uNickname || (uNome.split(' ').length > 2 ? `${uNome.split(' ')[0]} ${uNome.split(' ').slice(-1)[0]}` : uNome);
                await supabase.from('atletasbcv').insert([{
                    nome: uNome,
                    nickname: defaultNick,
                    email: user.email || null,
                    telefone: user.telemovel || null,
                    funcao: funcaoStaff,
                    escalao: 'Staff / Clube',
                    epoca: '2026/2027',
                    sexo: 'M'
                }]);
            }

            allAtletasClub = []; // Limpa cache para o modal de plantel
            if (typeof loadAtletas === 'function') loadAtletas();
            if (currentPlantelEquipa && typeof reloadPlantelData === 'function') {
                reloadPlantelData();
            }
        } catch (err) {
            console.warn("Aviso na sincronização de utilizador para ficha de staff:", err);
        }
    }

    async function sincronizarStaffUsersEmLote(usersList) {
        if (!usersList || usersList.length === 0) return;
        const staffUsers = usersList.filter(u => {
            const r = (u.role || '').toLowerCase();
            return r === 'treinador' || r === 'diretor' || r === 'seccionista';
        });
        if (staffUsers.length === 0) return;

        try {
            const { data: atletas } = await supabase.from('atletasbcv').select('id, nome, email, funcao');
            const atlList = atletas || [];

            for (const su of staffUsers) {
                const uNome = (su.nome || su.email.split('@')[0]).trim().toLowerCase();
                const uEmail = (su.email || '').trim().toLowerCase();
                
                const matchStaff = atlList.find(a => {
                    const f = (a.funcao || '').toLowerCase();
                    const isStaff = f && !f.includes('jogador') && !f.includes('jogadora');
                    if (!isStaff) return false;
                    const aEmail = (a.email || '').trim().toLowerCase();
                    const aNome = (a.nome || '').trim().toLowerCase();
                    return (uEmail && aEmail === uEmail) || (uNome && aNome === uNome);
                });

                if (!matchStaff) {
                    const funcaoStaff = (su.role === 'treinador') ? 'Treinador' : 'Diretor';
                    await supabase.from('atletasbcv').insert([{
                        nome: su.nome || su.email.split('@')[0],
                        email: su.email || null,
                        telefone: su.telemovel || null,
                        funcao: funcaoStaff,
                        escalao: 'Staff / Clube',
                        epoca: '2026/2027',
                        sexo: 'M'
                    }]);
                    allAtletasClub = [];
                }
            }
        } catch (e) {
            console.warn("Aviso na sincronização em lote de staff:", e);
        }
    }

    async function populateStaffDatalist() {
        const datalist = document.getElementById('datalist-staff-nomes');
        if (!datalist) return;
        try {
            if (!allAtletasClub || allAtletasClub.length === 0) {
                const { data: atl } = await supabase.from('atletasbcv').select('id, nome, email, telefone, funcao, escalao');
                if (atl) allAtletasClub = atl;
            }
            datalist.innerHTML = '';
            (allAtletasClub || []).forEach(a => {
                if (!a.nome) return;
                const opt = document.createElement('option');
                opt.value = a.nome;
                opt.label = a.funcao ? `${a.funcao} (${a.escalao || 'Clube'})` : '';
                datalist.appendChild(opt);
            });
        } catch (e) {
            console.warn("Aviso ao preencher datalist de staff:", e);
        }
    }

    const newUserNameInput = document.getElementById('new-user-name');
    if (newUserNameInput) {
        newUserNameInput.addEventListener('input', () => {
            const val = newUserNameInput.value.trim().toLowerCase();
            if (!val || !allAtletasClub || allAtletasClub.length === 0) return;
            const match = allAtletasClub.find(a => a.nome && a.nome.trim().toLowerCase() === val);
            if (match) {
                const phoneInput = document.getElementById('new-user-phone');
                const emailInput = document.getElementById('new-user-email');
                const nickInput = document.getElementById('new-user-nickname');
                if (nickInput && !nickInput.value && match.nickname) {
                    nickInput.value = match.nickname;
                }
                if (phoneInput && !phoneInput.value && match.telefone) {
                    phoneInput.value = match.telefone;
                }
                if (emailInput && !emailInput.value && match.email) {
                    emailInput.value = match.email;
                }
                if (match.funcao && roleSelect && !roleSelect.value) {
                    const f = match.funcao.toLowerCase();
                    if (f.includes('diretor') || f.includes('seccionista')) {
                        roleSelect.value = 'diretor';
                        roleSelect.dispatchEvent(new Event('change'));
                    } else if (f.includes('treinador') || f.includes('preparador') || f.includes('staff')) {
                        roleSelect.value = 'treinador';
                        roleSelect.dispatchEvent(new Event('change'));
                    }
                }
            }
        });
    }

    if (btnCancelEdit) {
        btnCancelEdit.addEventListener('click', resetUserForm);
    }

    async function loadUsers() {
        try {
            usersTableBody.innerHTML = '<tr><td colspan="6" style="padding: 10px;">A carregar utilizadores...</td></tr>';
            
            const { data: users, error } = await supabase
                .from('users')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) throw error;

            if (users.length === 0) {
                usersTableBody.innerHTML = '<tr><td colspan="6" style="padding: 10px;">Nenhum utilizador encontrado.</td></tr>';
                return;
            }

            // Carregar dados de plantéis e equipas para mapear vínculos reais de treinadores/diretores
            let allEquipasMap = {};
            let userEquipasMap = {}; // email/nome -> [nomes das equipas]
            try {
                const [
                    { data: allEqs },
                    { data: allVinc },
                    { data: allAtl }
                ] = await Promise.all([
                    supabase.from('equipasbcv').select('id, nome, escalao'),
                    supabase.from('equipas_atletas').select('equipa_id, atleta_id, papel'),
                    supabase.from('atletasbcv').select('id, nome, email')
                ]);

                if (allEqs) {
                    allEqs.forEach(e => { allEquipasMap[e.id] = e.nome || e.escalao; });
                }

                if (allVinc && allAtl) {
                    const atlTeams = {};
                    allVinc.forEach(v => {
                        if (!atlTeams[v.atleta_id]) atlTeams[v.atleta_id] = [];
                        const eqNome = allEquipasMap[v.equipa_id];
                        if (eqNome && !atlTeams[v.atleta_id].includes(eqNome)) {
                            atlTeams[v.atleta_id].push(eqNome);
                        }
                    });

                    allAtl.forEach(a => {
                        const teams = atlTeams[a.id] || [];
                        if (teams.length > 0) {
                            if (a.email) userEquipasMap[a.email.trim().toLowerCase()] = teams;
                            if (a.nome) userEquipasMap[a.nome.trim().toLowerCase()] = teams;
                        }
                    });
                }
            } catch (errEqs) {
                console.warn("Aviso ao mapear plantéis de utilizadores:", errEqs);
            }

            usersTableBody.innerHTML = '';
            users.forEach(user => {
                const tr = document.createElement('tr');
                const userJson = JSON.stringify(user).replace(/'/g, "&apos;").replace(/"/g, "&quot;");
                const uRole = (user.role || 'personalizado').toLowerCase();
                const isAdmin = uRole === 'admin';
                const isDiretorPag = uRole === 'diretor_pagamentos';
                const isPagamentos = uRole === 'pagamentos' || uRole === 'tesoureiro';
                const isDiretor = uRole === 'diretor' || uRole === 'seccionista';
                const isTreinador = uRole === 'treinador';
                const isRedator = uRole === 'redator' || uRole === 'editor';

                const uEmailKey = (user.email || '').trim().toLowerCase();
                const uNomeKey = (user.nome || '').trim().toLowerCase();
                const realTeams = userEquipasMap[uEmailKey] || userEquipasMap[uNomeKey] || [];

                let roleBadgeHtml = '';
                if (isAdmin) {
                    roleBadgeHtml = '<strong style="color: #7e22ce;">Admin Total</strong>';
                } else if (isDiretorPag) {
                    roleBadgeHtml = '<span style="background: rgba(16, 185, 129, 0.15); color: #047857; font-weight: 700; padding: 2px 8px; border-radius: 6px; font-size: 0.8rem; border: 1px solid rgba(16, 185, 129, 0.3);">👔💳 Diretor & Pagamentos</span>';
                } else if (isPagamentos) {
                    roleBadgeHtml = '<span style="background: rgba(14, 165, 233, 0.15); color: #0284c7; font-weight: 700; padding: 2px 8px; border-radius: 6px; font-size: 0.8rem;">💶 Pagamentos</span>';
                } else if (isDiretor) {
                    roleBadgeHtml = '<span style="background: rgba(16, 185, 129, 0.15); color: #059669; font-weight: 700; padding: 2px 8px; border-radius: 6px; font-size: 0.8rem;">📱 Diretor</span>';
                } else if (isTreinador) {
                    roleBadgeHtml = '<span style="background: rgba(59, 130, 246, 0.15); color: #2563eb; font-weight: 700; padding: 2px 8px; border-radius: 6px; font-size: 0.8rem;">🏀 Treinador</span>';
                } else if (isRedator) {
                    roleBadgeHtml = '<span style="background: rgba(234, 88, 12, 0.15); color: #c2410c; font-weight: 700; padding: 2px 8px; border-radius: 6px; font-size: 0.8rem;">📰 Redator</span>';
                } else {
                    roleBadgeHtml = '<span style="color: var(--text-secondary); font-size: 0.85rem;">Personalizado</span>';
                }
                
                let permissoesBadgeHtml = '';
                if (isAdmin) {
                    permissoesBadgeHtml = '<span style="background: rgba(126, 34, 206, 0.12); color: #7e22ce; padding: 4px 10px; border-radius: 6px; font-weight: 700; font-size: 0.8rem; border: 1px solid rgba(126, 34, 206, 0.25);">⭐ Painel Total (Todas as Páginas & Menus)</span>';
                } else if (isDiretorPag) {
                    const escAfetos = (user.escalao_afeto || '').split(',').map(s => s.trim()).filter(Boolean);
                    let escaloesHtml = '';
                    if (escAfetos.length > 0) {
                        escaloesHtml = escAfetos.map(e => `<span style="background: rgba(16, 185, 129, 0.12); color: #047857; font-weight: 700; padding: 2px 7px; border-radius: 4px; font-size: 0.75rem; border: 1px solid rgba(16, 185, 129, 0.3);">🏷️ ${e}</span>`).join(' ');
                    } else {
                        escaloesHtml = '<span style="background: #fef3c7; color: #b45309; padding: 2px 7px; border-radius: 4px; font-size: 0.75rem; border: 1px dashed #f59e0b;">⚠️ Sem escalões definidos</span>';
                    }
                    permissoesBadgeHtml = `
                        <div style="display: flex; flex-direction: column; gap: 4px;">
                            <div style="display: flex; align-items: center; gap: 6px;">
                                <span style="background: rgba(16, 185, 129, 0.15); color: #047857; font-weight: 700; padding: 2px 8px; border-radius: 4px; font-size: 0.78rem;">📱 Pagamentos + Diretor</span>
                            </div>
                            <div style="display: flex; flex-wrap: wrap; gap: 4px;">${escaloesHtml}</div>
                        </div>
                    `;
                } else if (isPagamentos) {
                    const escAfetos = (user.escalao_afeto || '').split(',').map(s => s.trim()).filter(Boolean);
                    let escaloesHtml = '';
                    if (escAfetos.length > 0) {
                        escaloesHtml = escAfetos.map(e => `<span style="background: rgba(14, 165, 233, 0.12); color: #0369a1; font-weight: 700; padding: 2px 7px; border-radius: 4px; font-size: 0.75rem; border: 1px solid rgba(14, 165, 233, 0.3);">🏷️ ${e}</span>`).join(' ');
                    } else {
                        escaloesHtml = '<span style="background: #fef3c7; color: #b45309; padding: 2px 7px; border-radius: 4px; font-size: 0.75rem; border: 1px dashed #f59e0b;">⚠️ Sem escalões definidos</span>';
                    }
                    permissoesBadgeHtml = `
                        <div style="display: flex; flex-direction: column; gap: 4px;">
                            <div style="display: flex; align-items: center; gap: 6px;">
                                <span style="background: rgba(14, 165, 233, 0.15); color: #0284c7; font-weight: 700; padding: 2px 8px; border-radius: 4px; font-size: 0.78rem;">📱 Portal Pagamentos de Escalão</span>
                            </div>
                            <div style="display: flex; flex-wrap: wrap; gap: 4px;">${escaloesHtml}</div>
                        </div>
                    `;
                } else if (isDiretor) {
                    let equipasHtml = '';
                    const escAfetos = (user.escalao_afeto || '').split(',').map(s => s.trim()).filter(Boolean);
                    if (escAfetos.length > 0) {
                        equipasHtml = escAfetos.map(e => `<span style="background: rgba(16, 185, 129, 0.12); color: #047857; font-weight: 700; padding: 2px 7px; border-radius: 4px; font-size: 0.75rem; border: 1px solid rgba(16, 185, 129, 0.3);">🏷️ ${e}</span>`).join(' ');
                    } else if (realTeams.length > 0) {
                        equipasHtml = realTeams.map(t => `<span style="background: rgba(16, 185, 129, 0.12); color: #047857; font-weight: 700; padding: 2px 7px; border-radius: 4px; font-size: 0.75rem; border: 1px solid rgba(16, 185, 129, 0.3);">🏀 ${t}</span>`).join(' ');
                    } else {
                        equipasHtml = '<span style="background: rgba(16, 185, 129, 0.08); color: #047857; padding: 2px 7px; border-radius: 4px; font-size: 0.75rem;">Todas as Equipas</span>';
                    }
                    permissoesBadgeHtml = `
                        <div style="display: flex; flex-direction: column; gap: 4px;">
                            <div style="display: flex; align-items: center; gap: 6px;">
                                <span style="background: rgba(16, 185, 129, 0.15); color: #059669; font-weight: 700; padding: 2px 8px; border-radius: 4px; font-size: 0.78rem;">📱 Portal do Diretor</span>
                            </div>
                            <div style="display: flex; flex-wrap: wrap; gap: 4px;">${equipasHtml}</div>
                        </div>
                    `;
                } else if (isTreinador) {
                    let equipasHtml = '';
                    const escAfetos = (user.escalao_afeto || '').split(',').map(s => s.trim()).filter(Boolean);
                    if (escAfetos.length > 0) {
                        equipasHtml = escAfetos.map(e => `<span style="background: rgba(59, 130, 246, 0.12); color: #1d4ed8; font-weight: 700; padding: 2px 7px; border-radius: 4px; font-size: 0.75rem; border: 1px solid rgba(59, 130, 246, 0.3);">🏷️ ${e}</span>`).join(' ');
                    } else if (realTeams.length > 0) {
                        equipasHtml = realTeams.map(t => `<span style="background: rgba(59, 130, 246, 0.12); color: #1d4ed8; font-weight: 700; padding: 2px 7px; border-radius: 4px; font-size: 0.75rem; border: 1px solid rgba(59, 130, 246, 0.3);">🏀 ${t}</span>`).join(' ');
                    } else {
                        equipasHtml = '<span style="background: #fef3c7; color: #b45309; padding: 2px 7px; border-radius: 4px; font-size: 0.75rem; border: 1px dashed #f59e0b;">⚠️ Sem equipas atribuídas</span>';
                    }
                    permissoesBadgeHtml = `
                        <div style="display: flex; flex-direction: column; gap: 4px;">
                            <div style="display: flex; align-items: center; gap: 6px;">
                                <span style="background: rgba(59, 130, 246, 0.15); color: #2563eb; font-weight: 700; padding: 2px 8px; border-radius: 4px; font-size: 0.78rem;">📱 Portal do Treinador</span>
                            </div>
                            <div style="display: flex; flex-wrap: wrap; gap: 4px;">${equipasHtml}</div>
                        </div>
                    `;
                } else if (isRedator) {
                    permissoesBadgeHtml = '<span style="background: rgba(234, 88, 12, 0.1); color: #c2410c; padding: 4px 10px; border-radius: 4px; font-weight: 700; font-size: 0.8rem; border: 1px solid rgba(234, 88, 12, 0.25);">📰 Portal do Redator (Notícias)</span>';
                } else {
                    const userPerms = Array.isArray(user.permissoes) ? user.permissoes : [];
                    if (userPerms.length > 0) {
                        permissoesBadgeHtml = `
                            <div style="display: flex; flex-direction: column; gap: 4px;">
                                <span style="color: var(--text-secondary); font-size: 0.75rem; font-weight: 600;">💻 Painel Admin (${userPerms.length} Menus Autorizados):</span>
                                <div style="display: flex; flex-wrap: wrap; gap: 4px;">
                                    ${userPerms.map(p => `<span style="background: #f1f5f9; color: var(--text-primary); padding: 2px 6px; border-radius: 4px; font-size: 0.75rem; border: 1px solid var(--border-color);">${MODULO_LABELS[p] || p}</span>`).join('')}
                                </div>
                            </div>
                        `;
                    } else {
                        permissoesBadgeHtml = '<span style="color: var(--text-secondary); font-size: 0.8rem;">(Nenhum menu autorizado)</span>';
                    }
                }

                tr.innerHTML = `
                    <td style="padding: 10px; font-weight: 600;">${user.nome || '-'}</td>
                    <td style="padding: 10px;">${user.email || '-'}</td>
                    <td style="padding: 10px;">${roleBadgeHtml}</td>
                    <td style="padding: 10px;">${permissoesBadgeHtml}</td>
                    <td style="padding: 10px;">${user.telemovel || '-'}</td>
                    <td style="padding: 10px; text-align: center; white-space: nowrap;">
                        <button class="btn-action" title="Editar Utilizador" onclick="window.editUser('${userJson}')">✏️</button>
                        <button class="btn-action delete" title="Eliminar Utilizador" onclick="window.deleteUser('${user.id}')">🗑️</button>
                    </td>
                `;
                usersTableBody.appendChild(tr);
            });

            // Sincronizar em lote e alimentar datalist de nomes
            sincronizarStaffUsersEmLote(users);
            populateStaffDatalist();

        } catch (error) {
            console.error("Erro ao carregar users:", error);
            usersTableBody.innerHTML = '<tr><td colspan="6" style="color: red; padding: 10px;">Erro ao carregar utilizadores.</td></tr>';
        }
    }

    // Funções globais para botões inline da tabela
    window.editUser = function(userStr) {
        const user = JSON.parse(userStr);
        
        editUserIdInput.value = user.id;
        document.getElementById('new-user-name').value = user.nome || '';

        const nickInput = document.getElementById('new-user-nickname');
        if (nickInput) {
            let userNick = user.nickname || '';
            if (!userNick && allAtletasClub && allAtletasClub.length > 0) {
                const uEmail = (user.email || '').trim().toLowerCase();
                const uNome = (user.nome || '').trim().toLowerCase();
                const foundAtl = allAtletasClub.find(a => 
                    (uEmail && a.email && a.email.trim().toLowerCase() === uEmail) ||
                    (uNome && a.nome && a.nome.trim().toLowerCase() === uNome)
                );
                if (foundAtl && foundAtl.nickname) userNick = foundAtl.nickname;
            }
            nickInput.value = userNick;
        }

        document.getElementById('new-user-email').value = user.email || '';
        document.getElementById('new-user-email').disabled = true; // Não deixamos editar o email
        document.getElementById('new-user-phone').value = user.telemovel || '';
        
        const role = (user.role || 'personalizado').toLowerCase();
        roleSelect.value = role;
        updateUserRoleHelp(role);
        editUserIdInput.dataset.escalaoAfeto = user.escalao_afeto || '';

        const containerEscaloesPag = document.getElementById('container-escaloes-pagamentos');
        const checkboxesEscaloesPag = document.querySelectorAll('input[name="user_escaloes_pagamentos"]');
        const rolesWithEscaloes = ['pagamentos', 'diretor_pagamentos', 'diretor', 'treinador'];
        if (rolesWithEscaloes.includes(role)) {
            if (containerEscaloesPag) containerEscaloesPag.style.display = 'block';
            const escList = (user.escalao_afeto || '').split(',').map(s => s.trim().toLowerCase());
            checkboxesEscaloesPag.forEach(cb => {
                cb.checked = escList.includes(cb.value.toLowerCase());
            });
        } else {
            if (containerEscaloesPag) containerEscaloesPag.style.display = 'none';
            checkboxesEscaloesPag.forEach(cb => cb.checked = false);
        }

        if (role === 'personalizado') {
            if (containerPermissoes) containerPermissoes.style.display = 'block';
            setSelectedPermissions(user.permissoes || []);
        } else {
            if (containerPermissoes) containerPermissoes.style.display = 'none';
            checkboxesPermissoes.forEach(cb => cb.checked = false);
        }
        
        // Em modo edição, password não é obrigatória
        passwordInput.required = false;
        passwordInput.value = '';
        passwordHint.style.display = 'block';
        
        formUserTitle.textContent = 'Editar Utilizador: ' + (user.nome || user.email || 'Utilizador');
        btnCreateUser.textContent = 'Guardar Alterações';
        btnCancelEdit.classList.remove('hidden');
        createUserMsg.classList.add('hidden');
        
        // Fazer scroll suave para o form
        formUserTitle.scrollIntoView({ behavior: 'smooth' });
    };

    window.deleteUser = async function(userId) {
        if (!confirm('Tem a certeza absoluta que deseja eliminar este utilizador? Esta ação não pode ser desfeita.')) {
            return;
        }

        try {
            const { data, error } = await supabase.rpc('admin_delete_user', { p_user_id: userId });
            if (error) throw error;
            
            alert('Utilizador eliminado com sucesso!');
            loadUsers();
            if (editUserIdInput.value === userId) {
                resetUserForm();
            }
        } catch (error) {
            console.error("Erro ao eliminar:", error);
            alert("Erro ao eliminar utilizador: " + error.message);
        }
    };

    formCreateUser.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const userId = editUserIdInput.value;
        const isEditMode = !!userId;
        
        btnCreateUser.textContent = isEditMode ? "A guardar..." : "A criar...";
        btnCreateUser.disabled = true;
        createUserMsg.classList.add('hidden');

        const email = document.getElementById('new-user-email').value;
        const password = document.getElementById('new-user-password').value;
        const nome = document.getElementById('new-user-name').value;
        const nickname = document.getElementById('new-user-nickname') ? document.getElementById('new-user-nickname').value.trim() : '';
        const telemovel = document.getElementById('new-user-phone').value;
        const roleVal = document.getElementById('new-user-role').value;
        const role = roleVal || 'personalizado';

        let escalaoAfeto = '';
        const rolesWithEscaloes = ['pagamentos', 'diretor_pagamentos', 'diretor', 'treinador'];
        if (rolesWithEscaloes.includes(role)) {
            const checkedEscs = Array.from(document.querySelectorAll('input[name="user_escaloes_pagamentos"]:checked')).map(cb => cb.value);
            escalaoAfeto = checkedEscs.join(', ');
        } else if (isEditMode && editUserIdInput.dataset?.escalaoAfeto) {
            escalaoAfeto = editUserIdInput.dataset.escalaoAfeto;
        }
        
        const allModules = ['noticias', 'agenda', 'resultados', 'galeria', 'equipas', 'atletas', 'equipamentos', 'desportiva', 'financeira', 'config'];
        
        let permissoes = [];
        if (role === 'admin') {
            permissoes = allModules;
        } else if (role === 'diretor_pagamentos') {
            permissoes = ['financeira', 'diretor_presencas'];
        } else if (role === 'pagamentos') {
            permissoes = ['financeira'];
        } else if (role === 'diretor') {
            permissoes = ['diretor_presencas'];
        } else if (role === 'treinador') {
            permissoes = ['atletas', 'equipas'];
        } else {
            permissoes = getSelectedPermissions();
        }

        if (role === 'personalizado' && permissoes.length === 0) {
            alert('Por favor, selecione pelo menos um menu autorizado para este utilizador.');
            btnCreateUser.textContent = isEditMode ? "Guardar Alterações" : "Criar Utilizador";
            btnCreateUser.disabled = false;
            return;
        }

        try {
            if (isEditMode) {
                // Editar
                const { error } = await supabase.rpc('admin_edit_user', {
                    p_user_id: userId,
                    p_nome: nome,
                    p_telemovel: telemovel,
                    p_role: role,
                    p_password: password || null,
                    p_permissoes: permissoes,
                    p_escalao_afeto: escalaoAfeto
                });
                if (error) {
                    // Fallback caso a RPC ainda não tenha o parâmetro p_escalao_afeto atualizado no Supabase
                    const { error: fallbackErr } = await supabase
                        .from('users')
                        .update({ nome, telemovel, role, permissoes, escalao_afeto: escalaoAfeto })
                        .eq('id', userId);
                    if (fallbackErr) throw error;
                }
                createUserMsg.textContent = "✅ Utilizador atualizado com sucesso!";
            } else {
                // Criar
                let newUserId = null;
                const { data: createData, error } = await supabase.rpc('admin_create_user', {
                    p_email: email,
                    p_password: password,
                    p_nome: nome,
                    p_telemovel: telemovel,
                    p_role: role,
                    p_permissoes: permissoes,
                    p_escalao_afeto: escalaoAfeto
                });

                if (error) {
                    // Fallback caso a RPC ainda não tenha o parâmetro p_escalao_afeto atualizado no Supabase
                    const { data: createDataFallback, error: fallbackErr } = await supabase.rpc('admin_create_user', {
                        p_email: email,
                        p_password: password,
                        p_nome: nome,
                        p_telemovel: telemovel,
                        p_role: role,
                        p_permissoes: permissoes
                    });
                    if (fallbackErr) throw error;
                    newUserId = createDataFallback?.user_id;
                    if (escalaoAfeto) {
                        if (newUserId) {
                            await supabase.from('users').update({ escalao_afeto: escalaoAfeto }).eq('id', newUserId);
                        } else {
                            await supabase.from('users').update({ escalao_afeto: escalaoAfeto }).ilike('email', email);
                        }
                    }
                }
                createUserMsg.textContent = "✅ Utilizador criado com sucesso!";
            }

            createUserMsg.style.color = "#4caf50";
            createUserMsg.classList.remove('hidden');
            
            // Sincronizar treinadores e diretores com atletasbcv
            if (role === 'treinador' || role === 'diretor' || role === 'seccionista' || role === 'diretor_pagamentos') {
                await sincronizarUserComAtletas({ nome, nickname, email, telemovel, role: (role === 'treinador' ? 'treinador' : 'diretor'), escalao_afeto: escalaoAfeto });
            }

            resetUserForm();
            loadUsers(); // Recarregar a lista

        } catch (error) {
            console.error("Erro no formulário de utilizador:", error);
            createUserMsg.textContent = "❌ Erro: " + error.message;
            createUserMsg.style.color = "#ff5252";
            createUserMsg.classList.remove('hidden');
        } finally {
            btnCreateUser.textContent = isEditMode ? "Guardar Alterações" : "Criar Utilizador";
            btnCreateUser.disabled = false;
        }
    });

    // ==========================================
    // 9. Gestão de Galeria (Álbuns e Fotos)
    // ==========================================
    const formAlbum = document.getElementById('form-album');

    if (formAlbum) {
        formAlbum.addEventListener('submit', async (e) => {
            e.preventDefault();
            const titulo = document.getElementById('album-titulo').value;
            const capaFile = document.getElementById('album-capa-file').files[0];
            const btn = document.getElementById('btn-save-album');
            
            btn.disabled = true;
            btn.textContent = 'A guardar...';

            try {
                let capaUrl = null;
                if (capaFile) {
                    const fileName = `capa_${Date.now()}_${capaFile.name.replace(/\s/g, '_')}`;
                    const { data, error } = await supabase.storage.from('fotos').upload(fileName, capaFile);
                    if (error) throw error;
                    const { data: publicData } = supabase.storage.from('fotos').getPublicUrl(fileName);
                    capaUrl = publicData.publicUrl;
                }

                const updates = { titulo };
                if (capaUrl) updates.capa_url = capaUrl;

                const { error } = await supabase.from('albuns').insert([updates]);
                if (error) throw error;
                
                resetAlbumForm();
                loadAlbunsAdmin();
            } catch (err) {
                console.error(err);
                alert("Erro ao guardar álbum: " + err.message);
            } finally {
                btn.disabled = false;
                btn.textContent = 'Criar Álbum';
            }
        });
    }

    function resetAlbumForm() {
        if (formAlbum) formAlbum.reset();
        document.getElementById('album-id').value = '';
    }

    window.loadAlbunsAdmin = async function() {
        const listContainer = document.getElementById('admin-albuns-list');
        if (!listContainer) return;

        listContainer.innerHTML = '<tr><td colspan="4" style="padding: 10px;">Carregando...</td></tr>';

        const { data, error } = await supabase.from('albuns').select('*').order('created_at', { ascending: false });

        if (error) {
            listContainer.innerHTML = '<tr><td colspan="4" style="padding: 10px; color: red;">Erro ao carregar álbuns.</td></tr>';
            return;
        }

        listContainer.innerHTML = '';
        if (data.length === 0) {
            listContainer.innerHTML = '<tr><td colspan="4" style="padding: 10px;">Nenhum álbum criado.</td></tr>';
            return;
        }

        data.forEach(album => {
            const tr = document.createElement('tr');
            tr.style.borderBottom = '1px solid rgba(255,255,255,0.05)';
            tr.innerHTML = `
                <td style="padding: 10px;">
                    ${album.capa_url 
                        ? `<img src="${album.capa_url}" style="width: 60px; height: 40px; object-fit: cover; border-radius: 4px;">` 
                        : '<div style="width: 60px; height: 40px; background: rgba(255,255,255,0.1); border-radius: 4px; display:flex; align-items:center; justify-content:center;">📁</div>'}
                </td>
                <td style="padding: 10px;"><strong>${album.titulo}</strong></td>
                <td style="padding: 10px; color: #a0a0ab;">${album.id}</td>
                <td style="padding: 10px; text-align: center; white-space: nowrap;">
                    <button class="btn-action" onclick="window.openPhotoManager(${album.id}, '${album.titulo.replace(/'/g, "\\'")}')" title="Gerir Fotos">🖼️ Fotos</button>
                    <button class="btn-action" onclick="window.renameAlbum(${album.id}, '${album.titulo.replace(/'/g, "\\'")}')" title="Renomear Álbum">✏️ Renomear</button>
                    <button class="btn-action delete" onclick="window.deleteAlbum(${album.id})" title="Apagar Álbum">🗑️ Apagar</button>
                </td>
            `;
            listContainer.appendChild(tr);
        });
    };

    window.renameAlbum = async (id, tituloAtual) => {
        const novoTitulo = window.prompt("Qual o novo nome do álbum?", tituloAtual);
        if (novoTitulo && novoTitulo.trim() !== "" && novoTitulo !== tituloAtual) {
            const { error } = await supabase.from('albuns').update({ titulo: novoTitulo.trim() }).eq('id', id);
            if (error) {
                alert("Erro ao renomear: " + error.message);
            } else {
                loadAlbunsAdmin();
            }
        }
    };

    window.deleteAlbum = async (id) => {
        if (!confirm("Tem certeza absoluta? Isto apagará o álbum e TODAS as suas fotos (a ação não pode ser desfeita).")) return;
        const { error } = await supabase.from('albuns').delete().eq('id', id);
        if (error) alert("Erro: " + error.message);
        else loadAlbunsAdmin();
    };

    window.openPhotoManager = async (albumId, titulo) => {
        document.getElementById('album-form-container').classList.add('hidden');
        document.getElementById('admin-albuns-table-container').classList.add('hidden');
        
        const manager = document.getElementById('album-photos-manager');
        manager.classList.remove('hidden');
        document.getElementById('manage-album-id').value = albumId;
        document.getElementById('current-album-name').textContent = `Fotos de: ${titulo}`;
        
        loadAlbumPhotos(albumId);
    };

    window.closePhotoManager = () => {
        document.getElementById('album-photos-manager').classList.add('hidden');
        document.getElementById('album-form-container').classList.remove('hidden');
        document.getElementById('admin-albuns-table-container').classList.remove('hidden');
    };

    async function loadAlbumPhotos(albumId) {
        const container = document.getElementById('album-photos-list');
        container.innerHTML = 'Carregando fotos...';

        // Buscar outros álbuns para o dropdown de mover
        const { data: albumsData } = await supabase.from('albuns').select('id, titulo').neq('id', albumId);

        const { data, error } = await supabase
            .from('fotos_galeria')
            .select('*')
            .eq('album_id', albumId)
            .order('created_at', { ascending: false });

        if (error) {
            container.innerHTML = 'Erro ao carregar fotos.';
            return;
        }

        container.innerHTML = '';
        if (data.length === 0) {
            container.innerHTML = '<p style="grid-column: 1/-1;">Este álbum ainda não tem fotos.</p>';
        }

        data.forEach(foto => {
            const div = document.createElement('div');
            div.style.position = 'relative';
            div.style.background = 'rgba(0,0,0,0.2)';
            div.style.padding = '8px';
            div.style.borderRadius = '8px';

            let optionsHtml = '<option value="" disabled selected>Mover para...</option>';
            if (albumsData) {
                albumsData.forEach(a => {
                    optionsHtml += `<option value="${a.id}">${a.titulo}</option>`;
                });
            }

            div.innerHTML = `
                <img src="${foto.url}" style="width:100%; aspect-ratio:1; object-fit:cover; border-radius:5px;">
                <button onclick="window.deleteFoto('${foto.id}', '${foto.url}')" style="position:absolute; top:12px; right:12px; background:rgba(255,0,0,0.9); color:white; border:none; border-radius:50%; width:24px; height:24px; cursor:pointer; display:flex; align-items:center; justify-content:center; font-size:14px; font-weight:bold;" title="Apagar Foto">&times;</button>
                <div style="margin-top: 8px; display: flex; gap: 5px;">
                    <select id="move-foto-${foto.id}" class="admin-input" style="padding: 5px; font-size: 0.8rem; width: 100%;">
                        ${optionsHtml}
                    </select>
                    <button class="btn-primary" style="padding: 5px 10px; font-size: 0.8rem;" onclick="window.moveFoto('${foto.id}')">Ir</button>
                </div>
            `;
            container.appendChild(div);
        });
    }

    window.moveFoto = async (fotoId) => {
        const selectEl = document.getElementById(`move-foto-${fotoId}`);
        const novoAlbumId = selectEl.value;
        if (!novoAlbumId) {
            alert("Selecione um álbum de destino.");
            return;
        }

        const { error } = await supabase.from('fotos_galeria').update({ album_id: novoAlbumId }).eq('id', fotoId);
        if (error) {
            alert("Erro ao mover a foto: " + error.message);
        } else {
            const albumAtualId = document.getElementById('manage-album-id').value;
            loadAlbumPhotos(albumAtualId); // recarrega a lista, a foto vai desaparecer
        }
    };

    const formUploadFotos = document.getElementById('form-upload-fotos');
    if (formUploadFotos) {
        formUploadFotos.addEventListener('submit', async (e) => {
            e.preventDefault();
            const albumId = document.getElementById('manage-album-id').value;
            const files = document.getElementById('galeria-fotos-files').files;
            const progress = document.getElementById('upload-progress');
            
            if (!files.length) return;

            progress.classList.remove('hidden');
            progress.textContent = `A carregar 0/${files.length}...`;

            try {
                for (let i = 0; i < files.length; i++) {
                    const file = files[i];
                    progress.textContent = `A carregar ${i + 1}/${files.length}...`;
                    
                    const fileName = `galeria_${albumId}_${Date.now()}_${file.name.replace(/\s/g, '_')}`;
                    const { data, error } = await supabase.storage.from('fotos').upload(fileName, file);
                    
                    if (error) {
                        console.error("Erro upload:", error);
                        continue;
                    }

                    const { data: publicData } = supabase.storage.from('fotos').getPublicUrl(fileName);
                    const url = publicData.publicUrl;

                    await supabase.from('fotos_galeria').insert([{ album_id: albumId, url: url }]);
                }
                
                alert("Upload concluído!");
                formUploadFotos.reset();
                loadAlbumPhotos(albumId);
            } catch (err) {
                console.error(err);
                alert("Erro no upload: " + err.message);
            } finally {
                progress.classList.add('hidden');
            }
        });
    }

    window.deleteFoto = async (id, url) => {
        if (!confirm("Apagar esta foto permanentemente?")) return;
        
        const { error } = await supabase.from('fotos_galeria').delete().eq('id', id);
        if (error) alert("Erro: " + error.message);
        else {
            const albumId = document.getElementById('manage-album-id').value;
            loadAlbumPhotos(albumId);
        }
    };

    window.openStorageManager = () => {
        document.getElementById('album-form-container').classList.add('hidden');
        document.getElementById('admin-albuns-table-container').classList.add('hidden');
        document.getElementById('album-photos-manager').classList.add('hidden');
        document.getElementById('storage-manager').classList.remove('hidden');
        loadStorageFiles();
    };

    window.closeStorageManager = () => {
        document.getElementById('storage-manager').classList.add('hidden');
        document.getElementById('album-form-container').classList.remove('hidden');
        document.getElementById('admin-albuns-table-container').classList.remove('hidden');
    };

    async function loadStorageFiles() {
        const tbody = document.getElementById('storage-files-list');
        tbody.innerHTML = '<tr><td colspan="5" style="padding: 10px;">A carregar ficheiros do Supabase...</td></tr>';

        const { data, error } = await supabase.storage.from('fotos').list('', {
            limit: 500,
            offset: 0,
            sortBy: { column: 'created_at', order: 'desc' }
        });

        if (error) {
            tbody.innerHTML = `<tr><td colspan="5" style="padding: 10px; color: red;">Erro ao aceder ao Storage: ${error.message}</td></tr>`;
            return;
        }

        const files = data.filter(f => f.name !== '.emptyFolderPlaceholder');

        if (files.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="padding: 10px;">O bucket está vazio.</td></tr>';
            return;
        }

        tbody.innerHTML = '';

        files.forEach(file => {
            const tr = document.createElement('tr');
            tr.style.borderBottom = '1px solid rgba(255,255,255,0.05)';
            
            const { data: publicData } = supabase.storage.from('fotos').getPublicUrl(file.name);
            const url = publicData.publicUrl;
            
            const sizeKB = file.metadata?.size ? (file.metadata.size / 1024).toFixed(1) : 0;
            const date = new Date(file.created_at).toLocaleString('pt-PT');

            tr.innerHTML = `
                <td style="padding: 10px;">
                    <a href="${url}" target="_blank">
                        <img src="${url}" style="width: 50px; height: 50px; object-fit: cover; border-radius: 4px; border: 1px solid #444;">
                    </a>
                </td>
                <td style="padding: 10px; word-break: break-all; font-size: 0.9rem;">${file.name}</td>
                <td style="padding: 10px; font-size: 0.9rem; color: #a0a0ab;">${date}</td>
                <td style="padding: 10px; font-size: 0.9rem;">${sizeKB} KB</td>
                <td style="padding: 10px; text-align: center;">
                    <button class="btn-action delete" onclick="window.deleteStorageFile('${file.name.replace(/'/g, "\\'")}')" title="Apagar Fisicamente">🗑️ Apagar</button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }

    window.deleteStorageFile = async (fileName) => {
        if (!confirm(`Tem a certeza ABSOLUTA que deseja apagar o ficheiro "${fileName}" do servidor? Se ele estiver num álbum, a imagem ficará quebrada!`)) return;

        const { error } = await supabase.storage.from('fotos').remove([fileName]);
        if (error) {
            alert("Erro ao apagar ficheiro: " + error.message);
        } else {
            loadStorageFiles();
        }
    };

    // ==========================================
    // 9.5. Gestão de Equipas BCV
    // ==========================================
    const formEquipa = document.getElementById('form-equipa');
    const btnSaveEquipa = document.getElementById('btn-save-equipa');
    const btnCancelEquipa = document.getElementById('btn-cancel-equipa');
    const equipaMsg = document.getElementById('equipa-msg');
    const formEquipaTitle = document.getElementById('form-equipa-title');
    const editEquipaIdInput = document.getElementById('edit-equipa-id');
    const equipasTableBody = document.getElementById('equipas-table-body');

    const equipaFotoFileInput = document.getElementById('equipa-foto-file');
    const equipaFotoPreviewDiv = document.getElementById('equipa-foto-preview');
    const equipaFotoImg = document.getElementById('equipa-foto-img');
    const equipaFotoUrlInput = document.getElementById('equipa-foto-url');
    const btnRemoveEquipaFoto = document.getElementById('btn-remove-equipa-foto');

    if (equipaFotoFileInput) {
        equipaFotoFileInput.addEventListener('change', function(e) {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = function(e) {
                    equipaFotoImg.src = e.target.result;
                    equipaFotoPreviewDiv.style.display = 'block';
                }
                reader.readAsDataURL(file);
            } else {
                equipaFotoPreviewDiv.style.display = 'none';
            }
        });
    }

    const btnToggleFormEquipa = document.getElementById('btn-toggle-form-equipa');
    const containerFormEquipa = document.getElementById('container-form-equipa');

    if (btnToggleFormEquipa && containerFormEquipa) {
        btnToggleFormEquipa.addEventListener('click', function() {
            if (containerFormEquipa.classList.contains('hidden')) {
                resetEquipaForm();
                containerFormEquipa.classList.remove('hidden');
                containerFormEquipa.scrollIntoView({ behavior: 'smooth' });
                btnToggleFormEquipa.textContent = '✖ Fechar Formulário';
            } else {
                containerFormEquipa.classList.add('hidden');
                btnToggleFormEquipa.textContent = '+ Adicionar Nova Equipa';
            }
        });
    }

    if (btnRemoveEquipaFoto) {
        btnRemoveEquipaFoto.addEventListener('click', function() {
            equipaFotoFileInput.value = '';
            equipaFotoUrlInput.value = '';
            equipaFotoPreviewDiv.style.display = 'none';
            equipaFotoImg.src = '';
        });
    }

    window.resetEquipaForm = function() {
        if (formEquipa) formEquipa.reset();
        editEquipaIdInput.value = '';
        equipaFotoUrlInput.value = '';
        equipaFotoPreviewDiv.style.display = 'none';
        equipaFotoImg.src = '';
        formEquipaTitle.textContent = 'Adicionar Nova Equipa';
        btnSaveEquipa.textContent = 'Adicionar Equipa';
        if (btnCancelEquipa) btnCancelEquipa.classList.add('hidden');
        if (equipaMsg) equipaMsg.classList.add('hidden');
        if (btnToggleFormEquipa) btnToggleFormEquipa.textContent = '+ Adicionar Nova Equipa';
    };

    if (btnCancelEquipa) {
        btnCancelEquipa.addEventListener('click', function() {
            resetEquipaForm();
            if (containerFormEquipa) containerFormEquipa.classList.add('hidden');
        });
    }

    let currentEquipas = [];

    let atletasPorEquipaCount = {};

    window.loadEquipas = async function() {
        if (!equipasTableBody) return;
        
        try {
            equipasTableBody.innerHTML = '<tr><td colspan="7" style="padding: 10px;">A carregar equipas...</td></tr>';
            
            let { data: equipas, error } = await supabase
                .from('equipasbcv')
                .select('*');

            if (error) {
                if (error.code === '42P01') {
                    equipasTableBody.innerHTML = '<tr><td colspan="7" style="padding: 10px;">A tabela "equipasbcv" não existe na base de dados. Por favor, crie-a no Supabase.</td></tr>';
                    return;
                }
                throw error;
            }

            // Consultar contagem de atletas por equipa em equipas_atletas
            atletasPorEquipaCount = {};
            try {
                const { data: relacoes, error: relError } = await supabase
                    .from('equipas_atletas')
                    .select('equipa_id');
                if (!relError && relacoes) {
                    relacoes.forEach(r => {
                        const eqKey = String(r.equipa_id);
                        atletasPorEquipaCount[eqKey] = (atletasPorEquipaCount[eqKey] || 0) + 1;
                    });
                }
            } catch (eRel) {
                console.warn("Aviso ao carregar contagem de plantéis:", eRel);
            }

            const ordemEscalao = [
                "BabyBasket", "Mini 8", "Mini 10", "Mini 12", 
                "Sub 14", "Sub-14", 
                "Sub 16", "Sub-16", 
                "Sub 18", "Sub-18", 
                "Sub 20", "Sub-20", 
                "Seniores", "Veteranos"
            ];

            if (equipas) {
                equipas.sort((a, b) => {
                    let indexA = ordemEscalao.indexOf(a.escalao);
                    let indexB = ordemEscalao.indexOf(b.escalao);
                    if (indexA === -1) indexA = 999;
                    if (indexB === -1) indexB = 999;
                    if (indexA === indexB) return (a.nome || '').localeCompare(b.nome || '');
                    return indexA - indexB;
                });
            }

            currentEquipas = equipas || [];
            renderEquipasTable(currentEquipas);
            
        } catch (error) {
            console.error("Erro ao carregar equipas:", error);
            equipasTableBody.innerHTML = `<tr><td colspan="7" style="color: red; padding: 10px;">Erro: ${error.message}</td></tr>`;
        }
    };

    function renderEquipasTable(lista) {
        if (!equipasTableBody) return;
        equipasTableBody.innerHTML = '';
        
        if (!lista || lista.length === 0) {
            equipasTableBody.innerHTML = '<tr><td colspan="7" style="padding: 10px;">Nenhuma equipa encontrada.</td></tr>';
            return;
        }

        lista.forEach(equipa => {
            const tr = document.createElement('tr');
            tr.style.borderBottom = '1px solid rgba(0,0,0,0.06)';
            const equipaJson = JSON.stringify(equipa).replace(/'/g, "&apos;").replace(/"/g, "&quot;");
            
            const fotoHtml = equipa.foto 
                ? `<img src="${equipa.foto}" style="width: 55px; height: 38px; object-fit: cover; border-radius: 6px; border: 1px solid #e2e8f0;">` 
                : '<div style="width: 55px; height: 38px; background: #f1f5f9; border-radius: 6px; display:flex; align-items:center; justify-content:center; font-size: 1.1rem; border: 1px solid #e2e8f0;">🏀</div>';

            const numAtletas = atletasPorEquipaCount[String(equipa.id)] || 0;

            tr.innerHTML = `
                <td style="padding: 10px;">${fotoHtml}</td>
                <td style="padding: 10px;"><strong style="color: var(--text-primary);">${equipa.nome || '-'}</strong></td>
                <td style="padding: 10px;"><span style="background: #f1f5f9; padding: 2px 8px; border-radius: 6px; font-size: 0.85rem;">${equipa.epoca || '-'}</span></td>
                <td style="padding: 10px;"><strong>${equipa.escalao || '-'}</strong></td>
                <td style="padding: 10px;">${equipa.sexo || '-'}</td>
                <td style="padding: 10px; text-align: center;">
                    <button class="btn-action" onclick="window.openPlantelModal('${equipa.id}')" title="Gerir Plantel da Equipa" style="background: rgba(106, 27, 154, 0.08); color: var(--accent-primary); border: 1px solid var(--accent-primary); font-weight: 600; padding: 5px 12px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; transition: all 0.2s ease;">
                        <span>👥 Plantel</span>
                        <span class="badge" style="background: var(--accent-primary); color: white; border-radius: 12px; padding: 1px 7px; font-size: 0.75rem; font-weight: 700;">${numAtletas}</span>
                    </button>
                </td>
                <td style="padding: 10px; text-align: center;">
                    <button class="btn-action" onclick="window.editEquipa('${equipaJson}')" title="Editar">✏️</button>
                    <button class="btn-action delete" onclick="window.deleteEquipa('${equipa.id}')" title="Apagar">🗑️</button>
                </td>
            `;
            equipasTableBody.appendChild(tr);
        });
    }

    window.editEquipa = function(equipaStr) {
        const equipa = JSON.parse(equipaStr);
        
        editEquipaIdInput.value = equipa.id;
        document.getElementById('equipa-nome').value = equipa.nome || '';
        document.getElementById('equipa-epoca').value = equipa.epoca || '';
        document.getElementById('equipa-escalao').value = equipa.escalao || '';
        document.getElementById('equipa-sexo').value = equipa.sexo || '';
        
        if (equipa.foto) {
            equipaFotoUrlInput.value = equipa.foto;
            equipaFotoImg.src = equipa.foto;
            equipaFotoPreviewDiv.style.display = 'block';
        } else {
            equipaFotoUrlInput.value = '';
            equipaFotoPreviewDiv.style.display = 'none';
        }
        
        formEquipaTitle.textContent = 'Editar Equipa: ' + equipa.nome;
        btnSaveEquipa.textContent = 'Guardar Alterações';
        if (btnCancelEquipa) btnCancelEquipa.classList.remove('hidden');
        if (equipaMsg) equipaMsg.classList.add('hidden');
        
        if (containerFormEquipa) {
            containerFormEquipa.classList.remove('hidden');
        }
        if (btnToggleFormEquipa) {
            btnToggleFormEquipa.textContent = '✖ Fechar Formulário';
        }
        formEquipaTitle.scrollIntoView({ behavior: 'smooth' });
    };

    window.deleteEquipa = async function(id) {
        if (!confirm('Tem a certeza que deseja apagar esta equipa? Os vínculos de plantel serão removidos.')) return;

        try {
            const { error } = await supabase.from('equipasbcv').delete().eq('id', id);
            if (error) throw error;
            
            alert('Equipa apagada com sucesso!');
            loadEquipas();
            if (editEquipaIdInput.value === id) {
                resetEquipaForm();
            }
        } catch (error) {
            console.error("Erro ao eliminar equipa:", error);
            alert("Erro ao eliminar equipa: " + error.message);
        }
    };

    // ==========================================
    // GESTÃO DE PLANTÉIS N:M (equipas_atletas)
    // ==========================================
    const modalGestaoPlantel = document.getElementById('modal-gestao-plantel');
    const btnCloseModalPlantel = document.getElementById('btn-close-modal-plantel');
    const plantelModalTitle = document.getElementById('plantel-modal-title');
    const plantelModalSubtitle = document.getElementById('plantel-modal-subtitle');
    const plantelListaAtuais = document.getElementById('plantel-lista-atuais');
    const plantelListaDisponiveis = document.getElementById('plantel-lista-disponiveis');
    const plantelSearchAtleta = document.getElementById('plantel-search-atleta');
    const plantelFiltroOrigem = document.getElementById('plantel-filtro-origem');
    const plantelCountBadge = document.getElementById('plantel-count-badge');
    const plantelDisponiveisCount = document.getElementById('plantel-disponiveis-count');
    const plantelFiltroInfo = document.getElementById('plantel-filtro-info');

    let currentPlantelEquipa = null;
    let currentPlantelRelacoes = [];
    let allAtletasClub = [];

    const escaloesSequencia = [
        "babybasket", "mini8", "mini10", "mini12",
        "sub14", "sub16", "sub18", "sub20", "seniores", "veteranos"
    ];

    function getIndexEscalao(esc) {
        const norm = (esc || '').toLowerCase().replace(/[\s\-_]/g, '');
        return escaloesSequencia.indexOf(norm);
    }

    function isGeneroApropriado(teamSexo, athleteSexo) {
        if (!teamSexo || teamSexo.toLowerCase() === 'todos' || teamSexo.toLowerCase() === 'misto') return true;
        const aSex = String(athleteSexo || '').trim().toUpperCase();
        const tSex = String(teamSexo || '').trim().toLowerCase();
        if (tSex.startsWith('masc')) return aSex === 'M' || aSex.startsWith('MASC');
        if (tSex.startsWith('fem')) return aSex === 'F' || aSex.startsWith('FEM');
        return true;
    }

    window.openPlantelModal = async function(equipaId) {
        currentPlantelEquipa = (currentEquipas || []).find(e => String(e.id) === String(equipaId));
        if (!currentPlantelEquipa) {
            alert("Equipa não encontrada.");
            return;
        }

        if (plantelModalTitle) plantelModalTitle.textContent = `Plantel: ${currentPlantelEquipa.nome}`;
        if (plantelModalSubtitle) {
            plantelModalSubtitle.textContent = `${currentPlantelEquipa.escalao} • ${currentPlantelEquipa.sexo} • Época ${currentPlantelEquipa.epoca || '2026/2027'}`;
        }
        if (plantelFiltroInfo) {
            plantelFiltroInfo.textContent = `Escalão Base: ${currentPlantelEquipa.escalao}`;
        }

        if (modalGestaoPlantel) modalGestaoPlantel.classList.remove('hidden');

        if (plantelListaAtuais) {
            plantelListaAtuais.innerHTML = '<div style="text-align: center; color: var(--text-secondary); padding: 30px;">A carregar plantel...</div>';
        }
        if (plantelListaDisponiveis) {
            plantelListaDisponiveis.innerHTML = '<div style="text-align: center; color: var(--text-secondary); padding: 30px;">A carregar atletas...</div>';
        }

        await reloadPlantelData();
    };

    window.closePlantelModal = function() {
        if (modalGestaoPlantel) modalGestaoPlantel.classList.add('hidden');
        currentPlantelEquipa = null;
        currentPlantelRelacoes = [];
    };

    if (btnCloseModalPlantel) {
        btnCloseModalPlantel.addEventListener('click', window.closePlantelModal);
    }
    if (modalGestaoPlantel) {
        modalGestaoPlantel.addEventListener('click', (e) => {
            if (e.target === modalGestaoPlantel) window.closePlantelModal();
        });
    }

    async function reloadPlantelData() {
        if (!currentPlantelEquipa) return;

        try {
            // Sincronizar em lote quaisquer utilizadores de staff (treinadores/diretores) para atletasbcv
            try {
                const { data: staffUsers } = await supabase
                    .from('users')
                    .select('id, nome, email, telemovel, role')
                    .in('role', ['treinador', 'diretor', 'seccionista']);
                if (staffUsers && staffUsers.length > 0) {
                    await sincronizarStaffUsersEmLote(staffUsers);
                }
            } catch (eSync) {
                console.warn("Aviso ao sincronizar staff antes do plantel:", eSync);
            }

            // 1. Carregar todos os atletas e staff da base de dados (sempre frescos ao recarregar plantel)
            const { data: atletas, error: errAtletas } = await supabase
                .from('atletasbcv')
                .select('id, nome, nickname, escalao, sexo, data_nascimento, numero_camisola, equipamento_numero_1, foto, licenca, epoca, funcao, email, telefone')
                .order('nome', { ascending: true });
            if (errAtletas) throw errAtletas;
            allAtletasClub = atletas || [];

            // 2. Carregar os vínculos de equipas_atletas para a equipa selecionada
            const { data: relacoes, error: errRel } = await supabase
                .from('equipas_atletas')
                .select('*')
                .eq('equipa_id', currentPlantelEquipa.id);

            if (errRel) {
                if (errRel.code === '42P01') {
                    if (plantelListaAtuais) {
                        plantelListaAtuais.innerHTML = '<div style="color: red; padding: 15px; font-size: 0.85rem;">⚠️ A tabela <strong>equipas_atletas</strong> ainda não foi criada no Supabase. Execute o script <code>setup_equipas_atletas.sql</code>.</div>';
                    }
                    return;
                }
                throw errRel;
            }

            // Mapear detalhes do atleta em cada relação
            currentPlantelRelacoes = (relacoes || []).map(r => {
                const atl = allAtletasClub.find(a => String(a.id) === String(r.atleta_id));
                return {
                    ...r,
                    atleta: atl || { nome: 'Atleta Desconhecido', id: r.atleta_id }
                };
            });

            // Atualizar contagem no badge da equipa na tabela principal
            atletasPorEquipaCount[String(currentPlantelEquipa.id)] = currentPlantelRelacoes.length;
            renderEquipasTable(currentEquipas);

            renderPlantelListas();

        } catch (err) {
            console.error("Erro ao carregar dados do plantel:", err);
            if (plantelListaAtuais) {
                plantelListaAtuais.innerHTML = `<div style="color: red; padding: 15px;">Erro: ${err.message}</div>`;
            }
        }
    }

    function renderPlantelListas() {
        if (!currentPlantelEquipa) return;

        // Atualizar Badge de Total de Convocados
        if (plantelCountBadge) {
            plantelCountBadge.textContent = currentPlantelRelacoes.length;
        }

        const isStaffRole = (papel) => {
            const p = (papel || '').toLowerCase();
            return p.includes('treinador') || p.includes('preparador') || p.includes('diretor') || p.includes('seccionista') || p.includes('fisioterapeuta') || p.includes('staff') || p.includes('apoio');
        };

        // 1. RENDERIZAR PLANTEL ATUAL (Separado em Equipa Técnica e Jogadores)
        if (plantelListaAtuais) {
            plantelListaAtuais.innerHTML = '';
            if (currentPlantelRelacoes.length === 0) {
                plantelListaAtuais.innerHTML = `
                    <div style="text-align: center; color: var(--text-secondary); padding: 40px 15px;">
                        <div style="font-size: 2rem; margin-bottom: 8px;">📋</div>
                        <p style="margin: 0; font-weight: 600;">Nenhum elemento no plantel</p>
                        <p style="margin: 5px 0 0 0; font-size: 0.8rem;">Pesquise e adicione jogadores ou equipa técnica na coluna ao lado.</p>
                    </div>
                `;
            } else {
                const relacoesStaff = currentPlantelRelacoes.filter(r => isStaffRole(r.papel));
                const relacoesJogadores = currentPlantelRelacoes.filter(r => !isStaffRole(r.papel));

                const renderCardAtual = (rel, isStaff) => {
                    const a = rel.atleta || {};
                    const card = document.createElement('div');
                    card.className = 'plantel-item-card';

                    const avatarHtml = a.foto
                        ? `<img src="${a.foto}" class="plantel-item-avatar" alt="${a.nome}">`
                        : `<div class="plantel-item-avatar">${isStaff ? '👔' : '👤'}</div>`;

                    const dorsal = rel.numero_camisola !== null && rel.numero_camisola !== undefined
                        ? rel.numero_camisola
                        : (a.numero_camisola || a.equipamento_numero_1 || '-');

                    const isReforco = !isStaff && a.escalao && (getIndexEscalao(a.escalao) !== getIndexEscalao(currentPlantelEquipa.escalao));
                    const badgeHtml = isStaff
                        ? `<span class="plantel-badge-staff">${a.funcao || 'Staff'}</span>`
                        : (isReforco
                            ? `<span class="plantel-badge-reforco" title="Escalão etário natural: ${a.escalao}">Reforço (${a.escalao})</span>`
                            : `<span class="plantel-badge-escalao">${a.escalao || 'Atleta'}</span>`);

                    const displayNome = a.nickname ? `${a.nome} <span style="color: var(--accent-primary); font-weight: 700;">"${a.nickname}"</span>` : a.nome;

                    const papelAtual = rel.papel || (isStaff ? 'Treinador Principal' : 'Jogador');

                    const opcoesCargo = isStaff ? `
                        <option value="Treinador Principal" ${papelAtual === 'Treinador Principal' ? 'selected' : ''}>👔 Treinador Principal</option>
                        <option value="Treinador Adjunto" ${papelAtual === 'Treinador Adjunto' ? 'selected' : ''}>📋 Treinador Adjunto</option>
                        <option value="Preparador Físico" ${papelAtual === 'Preparador Físico' ? 'selected' : ''}>💪 Preparador Físico</option>
                        <option value="Diretor" ${papelAtual === 'Diretor' || papelAtual === 'Diretor de Campo' ? 'selected' : ''}>🎖️ Diretor</option>
                        <option value="Seccionista" ${papelAtual === 'Seccionista' ? 'selected' : ''}>📂 Seccionista</option>
                        <option value="Fisioterapeuta" ${papelAtual === 'Fisioterapeuta' ? 'selected' : ''}>🩺 Fisioterapeuta</option>
                        <option value="Apoio Técnico" ${papelAtual === 'Apoio Técnico' ? 'selected' : ''}>🤝 Apoio Técnico</option>
                        <option value="Jogador">🏀 Jogador</option>
                    ` : `
                        <option value="Jogador" ${papelAtual === 'Jogador' ? 'selected' : ''}>🏀 Jogador</option>
                        <option value="Capitão" ${papelAtual === 'Capitão' ? 'selected' : ''}>⭐ Capitão</option>
                        <option value="Sub-Capitão" ${papelAtual === 'Sub-Capitão' ? 'selected' : ''}>🥈 Sub-Capitão</option>
                        <option value="Treinador Principal">👔 Treinador Principal</option>
                        <option value="Treinador Adjunto">📋 Treinador Adjunto</option>
                        <option value="Diretor">🎖️ Diretor</option>
                    `;

                    const dorsalHtml = isStaff ? '' : `<strong style="color: var(--text-primary);">#${dorsal}</strong><span>•</span>`;

                    card.innerHTML = `
                        <div class="plantel-item-info">
                            ${avatarHtml}
                            <div class="plantel-item-texts">
                                <div class="plantel-item-name">${displayNome}</div>
                                <div class="plantel-item-meta">
                                    ${dorsalHtml}
                                    ${badgeHtml}
                                </div>
                            </div>
                        </div>
                        <div style="display: flex; align-items: center; gap: 8px; flex-shrink: 0;">
                            <select class="plantel-select-cargo" title="Alterar Cargo / Função" onchange="window.alterarPapelPlantel('${rel.id}', this.value)">
                                ${opcoesCargo}
                            </select>
                            <button type="button" class="btn-plantel-remove" onclick="window.removerAtletaPlantel('${rel.id}')" title="Retirar do Plantel">
                                🗑️
                            </button>
                        </div>
                    `;
                    return card;
                };

                // Secção da Equipa Técnica
                if (relacoesStaff.length > 0) {
                    const headerStaff = document.createElement('div');
                    headerStaff.className = 'plantel-section-title';
                    headerStaff.innerHTML = `
                        <span>📋 Equipa Técnica & Staff</span>
                        <span style="font-size: 0.72rem; background: #e0f2fe; color: #0369a1; padding: 1px 7px; border-radius: 8px;">${relacoesStaff.length}</span>
                    `;
                    plantelListaAtuais.appendChild(headerStaff);
                    relacoesStaff.forEach(rel => {
                        plantelListaAtuais.appendChild(renderCardAtual(rel, true));
                    });
                }

                // Secção de Jogadores
                if (relacoesJogadores.length > 0) {
                    const headerJog = document.createElement('div');
                    headerJog.className = 'plantel-section-title';
                    headerJog.innerHTML = `
                        <span>🏀 Jogadores Convocados</span>
                        <span style="font-size: 0.72rem; background: #ede9fe; color: var(--accent-primary); padding: 1px 7px; border-radius: 8px;">${relacoesJogadores.length}</span>
                    `;
                    plantelListaAtuais.appendChild(headerJog);
                    relacoesJogadores.forEach(rel => {
                        plantelListaAtuais.appendChild(renderCardAtual(rel, false));
                    });
                }
            }
        }

        // 2. RENDERIZAR ATLETAS / MEMBROS DISPONÍVEIS PARA ADICIONAR
        if (plantelListaDisponiveis) {
            plantelListaDisponiveis.innerHTML = '';

            const idsNoPlantel = new Set(currentPlantelRelacoes.map(r => String(r.atleta_id)));
            const searchTerm = (plantelSearchAtleta ? plantelSearchAtleta.value : '').toLowerCase().trim();
            const filtroOrigem = (plantelFiltroOrigem ? plantelFiltroOrigem.value : 'recomendados');

            // Mostrar/ocultar botão de adicionar staff no topo do filtro
            const btnQuickStaff = document.getElementById('btn-quick-add-staff');
            if (btnQuickStaff) {
                btnQuickStaff.style.display = (filtroOrigem === 'staff') ? 'inline-flex' : 'none';
            }

            // Atualizar tag visual no cabeçalho da coluna direita
            const tagEl = document.getElementById('plantel-disponiveis-tag');
            if (tagEl) {
                if (filtroOrigem === 'staff') {
                    tagEl.textContent = 'Staff / Treinadores';
                    tagEl.style.background = 'rgba(3, 105, 161, 0.12)';
                    tagEl.style.color = '#0369a1';
                    tagEl.style.borderColor = 'rgba(3, 105, 161, 0.25)';
                } else {
                    tagEl.textContent = 'Inscritos 2026/2027';
                    tagEl.style.background = 'rgba(22, 163, 74, 0.12)';
                    tagEl.style.color = '#16a34a';
                    tagEl.style.borderColor = 'rgba(22, 163, 74, 0.25)';
                }
            }

            const teamEscIdx = getIndexEscalao(currentPlantelEquipa.escalao);
            const jaTemTreinadorPrincipal = currentPlantelRelacoes.some(r => (r.papel || '').toLowerCase() === 'treinador principal');

            const disponiveis = (allAtletasClub || []).filter(a => {
                // Não pode já estar nesta equipa
                if (idsNoPlantel.has(String(a.id))) return false;

                // MODO STAFF:
                if (filtroOrigem === 'staff') {
                    const func = (a.funcao || '').toLowerCase();
                    const isStaffRoleInDb = func && !func.includes('jogador') && !func.includes('jogadora');
                    
                    if (searchTerm) {
                        const matchNome = (a.nome || '').toLowerCase().includes(searchTerm);
                        const matchNick = (a.nickname || '').toLowerCase().includes(searchTerm);
                        const matchFunc = (a.funcao || '').toLowerCase().includes(searchTerm);
                        const matchEmail = (a.email || '').toLowerCase().includes(searchTerm);
                        const matchTel = (a.telefone || '').toLowerCase().includes(searchTerm);
                        if (!matchNome && !matchNick && !matchFunc && !matchEmail && !matchTel) return false;
                    } else {
                        // Sem pesquisa: mostra todos com função de staff/treinador registada
                        if (!isStaffRoleInDb) return false;
                    }
                    return true;
                }

                // MODO JOGADORES:
                // Apenas atletas inscritos na época 2026/2027
                const epNorm = (a.epoca || '').replace('-', '/');
                if (epNorm !== '2026/2027') return false;

                // Deve cumprir compatibilidade de género
                if (!isGeneroApropriado(currentPlantelEquipa.sexo, a.sexo)) return false;

                // Filtro de Escalão
                const atlEscIdx = getIndexEscalao(a.escalao);
                if (filtroOrigem === 'mesmo_escalao') {
                    if (atlEscIdx === -1 || teamEscIdx === -1) {
                        if (normalizeEscalao(a.escalao) !== normalizeEscalao(currentPlantelEquipa.escalao)) return false;
                    } else {
                        if (atlEscIdx !== teamEscIdx) return false;
                    }
                } else if (filtroOrigem === 'recomendados') {
                    // Recomendados: mesmo escalão ou escalões inferiores
                    if (atlEscIdx !== -1 && teamEscIdx !== -1) {
                        if (atlEscIdx > teamEscIdx) return false;
                    }
                }

                // Pesquisa por texto
                if (searchTerm) {
                    const matchNome = (a.nome || '').toLowerCase().includes(searchTerm);
                    const matchNick = (a.nickname || '').toLowerCase().includes(searchTerm);
                    const matchLic = (a.licenca || '').toLowerCase().includes(searchTerm);
                    const matchEmail = (a.email || '').toLowerCase().includes(searchTerm);
                    const matchTel = (a.telefone || '').toLowerCase().includes(searchTerm);
                    if (!matchNome && !matchNick && !matchLic && !matchEmail && !matchTel) return false;
                }

                return true;
            });

            if (plantelDisponiveisCount) {
                plantelDisponiveisCount.textContent = `${disponiveis.length} disponíveis`;
            }

            if (disponiveis.length === 0) {
                if (filtroOrigem === 'staff') {
                    plantelListaDisponiveis.innerHTML = `
                        <div style="text-align: center; color: var(--text-secondary); padding: 35px 15px;">
                            <div style="font-size: 2.2rem; margin-bottom: 8px;">👔</div>
                            <p style="margin: 0; font-size: 0.95rem; font-weight: 700; color: var(--text-primary);">Nenhum membro de staff encontrado</p>
                            <p style="margin: 6px 0 14px 0; font-size: 0.8rem; color: #64748b; line-height: 1.4;">
                                Ainda não tem treinadores ou diretores registados com esta função no clube. Registe agora para ficarem disponíveis para todas as equipas:
                            </p>
                            <button type="button" class="btn-primary" onclick="window.abrirModalCriarStaff()" style="width: auto; padding: 8px 16px; font-size: 0.82rem; margin: 0 auto; display: inline-flex; align-items: center; gap: 6px;">
                                ➕ Registar Treinador / Staff
                            </button>
                        </div>
                    `;
                } else {
                    plantelListaDisponiveis.innerHTML = `
                        <div style="text-align: center; color: var(--text-secondary); padding: 40px 15px;">
                            <p style="margin: 0; font-size: 0.9rem;">Nenhum atleta encontrado com os filtros atuais.</p>
                            <p style="margin: 5px 0 0 0; font-size: 0.8rem; color: #94a3b8;">Tente mudar o filtro de escalão ou limpar a pesquisa.</p>
                        </div>
                    `;
                }
            } else {
                disponiveis.forEach(a => {
                    const card = document.createElement('div');
                    card.className = 'plantel-item-card';

                    const isStaff = (filtroOrigem === 'staff');
                    const avatarHtml = a.foto
                        ? `<img src="${a.foto}" class="plantel-item-avatar" alt="${a.nome}">`
                        : `<div class="plantel-item-avatar">${isStaff ? '👔' : '👤'}</div>`;

                    let badgeHtml = '';
                    if (isStaff) {
                        badgeHtml = `<span class="plantel-badge-staff">${a.funcao || 'Membro'}</span>`;
                    } else {
                        const atlEscIdx = getIndexEscalao(a.escalao);
                        const isAbaixo = (atlEscIdx !== -1 && teamEscIdx !== -1 && atlEscIdx < teamEscIdx);
                        badgeHtml = isAbaixo
                            ? `<span class="plantel-badge-reforco">+ Escalão Abaixo (${a.escalao})</span>`
                            : `<span class="plantel-badge-escalao">${a.escalao || 'Geral'}</span>`;
                    }

                    const displayNome = a.nickname ? `${a.nome} <span style="color: var(--accent-primary);">"${a.nickname}"</span>` : a.nome;

                    let initialCargo = 'Treinador Principal';
                    if (a.funcao) {
                        const f = a.funcao.toLowerCase();
                        if (f.includes('diretor')) initialCargo = 'Diretor';
                        else if (f.includes('seccionista')) initialCargo = 'Seccionista';
                        else if (f.includes('preparador')) initialCargo = 'Preparador Físico';
                        else if (f.includes('fisioterapeuta')) initialCargo = 'Fisioterapeuta';
                        else if (f.includes('adjunto')) initialCargo = 'Treinador Adjunto';
                        else if (jaTemTreinadorPrincipal && f.includes('treinador')) initialCargo = 'Treinador Adjunto';
                        else if (f.includes('treinador')) initialCargo = 'Treinador Principal';
                    }

                    const opcoesCargosAdicionar = isStaff ? `
                        <option value="Treinador Principal" ${initialCargo === 'Treinador Principal' ? 'selected' : ''}>👔 Treinador Principal</option>
                        <option value="Treinador Adjunto" ${initialCargo === 'Treinador Adjunto' ? 'selected' : ''}>📋 Treinador Adjunto</option>
                        <option value="Preparador Físico" ${initialCargo === 'Preparador Físico' ? 'selected' : ''}>💪 Preparador Físico</option>
                        <option value="Diretor" ${initialCargo === 'Diretor' || initialCargo === 'Diretor de Campo' ? 'selected' : ''}>🎖️ Diretor</option>
                        <option value="Seccionista" ${initialCargo === 'Seccionista' ? 'selected' : ''}>📂 Seccionista</option>
                        <option value="Fisioterapeuta" ${initialCargo === 'Fisioterapeuta' ? 'selected' : ''}>🩺 Fisioterapeuta</option>
                        <option value="Apoio Técnico" ${initialCargo === 'Apoio Técnico' ? 'selected' : ''}>🤝 Apoio Técnico</option>
                    ` : `
                        <option value="Jogador" selected>🏀 Jogador</option>
                        <option value="Capitão">⭐ Capitão</option>
                        <option value="Sub-Capitão">🥈 Sub-Capitão</option>
                        <option value="Treinador Principal">👔 Treinador Principal</option>
                        <option value="Treinador Adjunto">📋 Treinador Adjunto</option>
                        <option value="Diretor">🎖️ Diretor</option>
                    `;

                    const emailBadgeHtml = (isStaff && a.email)
                        ? `<span>•</span> <span style="color: #64748b; font-size: 0.76rem;">✉️ ${a.email}</span>`
                        : '';

                    const telBadgeHtml = (isStaff && a.telefone)
                        ? `<span>•</span> <span style="color: #64748b; font-size: 0.76rem;">📞 ${a.telefone}</span>`
                        : '';

                    const metaSub = isStaff 
                        ? `${badgeHtml} ${emailBadgeHtml} ${telBadgeHtml}`
                        : `${badgeHtml} <span>•</span> <span>${a.sexo || '-'}</span> ${a.numero_camisola ? `<span>• #${a.numero_camisola}</span>` : ''}`;

                    card.innerHTML = `
                        <div class="plantel-item-info">
                            ${avatarHtml}
                            <div class="plantel-item-texts">
                                <div class="plantel-item-name">${displayNome}</div>
                                <div class="plantel-item-meta">
                                    ${metaSub}
                                </div>
                            </div>
                        </div>
                        <div style="display: flex; align-items: center; gap: 8px; flex-shrink: 0;">
                            <select id="cargo-atleta-${a.id}" class="plantel-select-cargo" title="Escolher Cargo ao Adicionar">
                                ${opcoesCargosAdicionar}
                            </select>
                            <button type="button" class="btn-plantel-add" onclick="window.adicionarAtletaPlantel('${a.id}')">
                                + Adicionar
                            </button>
                        </div>
                    `;
                    plantelListaDisponiveis.appendChild(card);
                });
            }
        }
    }

    // Ações de Adicionar, Alterar Cargo e Remover do Plantel
    window.adicionarAtletaPlantel = async function(atletaId) {
        if (!currentPlantelEquipa) return;

        const btn = event?.target;
        if (btn) {
            btn.disabled = true;
            btn.textContent = '...';
        }

        try {
            const atletaObj = allAtletasClub.find(a => String(a.id) === String(atletaId));
            const numCam = atletaObj ? (atletaObj.numero_camisola || atletaObj.equipamento_numero_1 || null) : null;
            
            const cargoSelect = document.getElementById(`cargo-atleta-${atletaId}`);
            const papelEscolhido = cargoSelect ? cargoSelect.value : 'Jogador';

            const isStaff = !['Jogador', 'Capitão', 'Sub-Capitão'].includes(papelEscolhido);

            const novoVinculo = {
                equipa_id: currentPlantelEquipa.id,
                atleta_id: atletaId,
                epoca: currentPlantelEquipa.epoca || '2026/2027',
                numero_camisola: (!isStaff && numCam) ? parseInt(numCam) : null,
                papel: papelEscolhido
            };

            const { data, error } = await supabase
                .from('equipas_atletas')
                .insert([novoVinculo])
                .select();

            if (error) throw error;

            // Sincronizar escalão afeto no utilizador em public.users se existir
            if (isStaff && atletaObj && currentPlantelEquipa.escalao) {
                try {
                    let matchedUsers = [];
                    if (atletaObj.email) {
                        const { data: byEmail } = await supabase
                            .from('users')
                            .select('id, nome, email, escalao_afeto')
                            .ilike('email', atletaObj.email.trim());
                        if (byEmail && byEmail.length > 0) matchedUsers = byEmail;
                    }
                    if (matchedUsers.length === 0 && atletaObj.nome) {
                        const { data: byName } = await supabase
                            .from('users')
                            .select('id, nome, email, escalao_afeto')
                            .ilike('nome', atletaObj.nome.trim());
                        if (byName && byName.length > 0) matchedUsers = byName;
                    }

                    if (matchedUsers && matchedUsers.length > 0) {
                        const targetUser = matchedUsers[0];
                        const escAtuais = (targetUser.escalao_afeto || '').split(',').map(s => s.trim()).filter(Boolean);
                        const teamEsc = currentPlantelEquipa.escalao;
                        if (!escAtuais.some(e => e.toLowerCase() === teamEsc.toLowerCase())) {
                            escAtuais.push(teamEsc);
                            const novoEscStr = escAtuais.join(', ');
                            await supabase.from('users').update({ escalao_afeto: novoEscStr }).eq('id', targetUser.id);
                        }
                    }
                } catch (eSync) {
                    console.warn("Aviso ao vincular escalão ao utilizador:", eSync);
                }
            }

            await reloadPlantelData();

        } catch (err) {
            console.error("Erro ao adicionar elemento ao plantel:", err);
            alert("Erro ao adicionar ao plantel: " + err.message);
            if (btn) {
                btn.disabled = false;
                btn.textContent = '+ Adicionar';
            }
        }
    };

    window.alterarPapelPlantel = async function(relacaoId, novoPapel) {
        try {
            const { error } = await supabase
                .from('equipas_atletas')
                .update({ papel: novoPapel })
                .eq('id', relacaoId);

            if (error) throw error;

            await reloadPlantelData();
        } catch (err) {
            console.error("Erro ao alterar cargo do elemento:", err);
            alert("Erro ao alterar cargo: " + err.message);
        }
    };

    window.removerAtletaPlantel = async function(relacaoId) {
        if (!confirm("Deseja retirar este elemento do plantel desta equipa?")) return;

        try {
            const { error } = await supabase
                .from('equipas_atletas')
                .delete()
                .eq('id', relacaoId);

            if (error) throw error;

            await reloadPlantelData();

        } catch (err) {
            console.error("Erro ao remover do plantel:", err);
            alert("Erro ao remover do plantel: " + err.message);
        }
    };

    // Eventos de Filtro e Pesquisa no Plantel
    if (plantelSearchAtleta) {
        plantelSearchAtleta.addEventListener('input', renderPlantelListas);
    }
    if (plantelFiltroOrigem) {
        plantelFiltroOrigem.addEventListener('change', renderPlantelListas);
    }


    if (formEquipa) {
        formEquipa.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const equipaId = editEquipaIdInput.value;
            const isEditMode = !!equipaId;
            
            btnSaveEquipa.textContent = isEditMode ? "A guardar..." : "A adicionar...";
            btnSaveEquipa.disabled = true;
            equipaMsg.classList.add('hidden');

            const equipaData = {
                nome: document.getElementById('equipa-nome').value,
                epoca: document.getElementById('equipa-epoca').value,
                escalao: document.getElementById('equipa-escalao').value,
                sexo: document.getElementById('equipa-sexo').value,
                foto: equipaFotoUrlInput.value
            };

            try {
                const fotoFile = equipaFotoFileInput.files[0];
                if (fotoFile) {
                    const fileName = `equipa_${Date.now()}_${fotoFile.name.replace(/\\s/g, '_')}`;
                    const { error: uploadError } = await supabase.storage.from('fotos').upload(fileName, fotoFile);
                    
                    if (uploadError) throw uploadError;
                    
                    const { data: publicData } = supabase.storage.from('fotos').getPublicUrl(fileName);
                    equipaData.foto = publicData.publicUrl;
                }

                if (isEditMode) {
                    const { error } = await supabase.from('equipasbcv').update(equipaData).eq('id', equipaId);
                    if (error) throw error;
                    equipaMsg.textContent = "✅ Equipa atualizada com sucesso!";
                } else {
                    const { error } = await supabase.from('equipasbcv').insert([equipaData]);
                    if (error) throw error;
                    equipaMsg.textContent = "✅ Equipa adicionada com sucesso!";
                }

                equipaMsg.style.color = "#4caf50";
                equipaMsg.classList.remove('hidden');
                
                resetEquipaForm();
                setTimeout(() => {
                    if (containerFormEquipa) containerFormEquipa.classList.add('hidden');
                }, 1200);
                loadEquipas();

            } catch (error) {
                console.error("Erro ao guardar equipa:", error);
                if (error.code === '42P01') {
                     equipaMsg.textContent = "❌ Erro: A tabela 'equipasbcv' não existe no Supabase.";
                } else {
                     equipaMsg.textContent = "❌ Erro: " + error.message;
                }
                equipaMsg.style.color = "#ff5252";
                equipaMsg.classList.remove('hidden');
            } finally {
                btnSaveEquipa.textContent = isEditMode ? "Guardar Alterações" : "Adicionar Equipa";
                btnSaveEquipa.disabled = false;
            }
        });
    }

    // ==========================================
    // 10. Gestão de Atletas
    // ==========================================
    const formAtleta = document.getElementById('form-atleta');
    const btnSaveAtleta = document.getElementById('btn-save-atleta');
    const btnCancelAtleta = document.getElementById('btn-cancel-atleta');
    const atletaMsg = document.getElementById('atleta-msg');
    const formAtletaTitle = document.getElementById('form-atleta-title');
    const editAtletaIdInput = document.getElementById('edit-atleta-id');
    const atletasTableBody = document.getElementById('atletas-table-body');

    // Preview de Imagem Local e Remoção
    const fotoFileInput = document.getElementById('atleta-foto-file');
    const fotoPreviewDiv = document.getElementById('atleta-foto-preview');
    const fotoImg = document.getElementById('atleta-foto-img');
    const fotoUrlInput = document.getElementById('atleta-foto-url');
    const btnRemoveFoto = document.getElementById('btn-remove-foto');

    if (fotoFileInput) {
        fotoFileInput.addEventListener('change', function(e) {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = function(e) {
                    fotoImg.src = e.target.result;
                    fotoPreviewDiv.style.display = 'block';
                }
                reader.readAsDataURL(file);
            } else {
                fotoPreviewDiv.style.display = 'none';
            }
        });
    }

    if (btnRemoveFoto) {
        btnRemoveFoto.addEventListener('click', function() {
            fotoFileInput.value = '';
            fotoUrlInput.value = '';
            fotoPreviewDiv.style.display = 'none';
            fotoImg.src = '';
        });
    }

    function resetAtletaForm() {
        if (!formAtleta) return;
        formAtleta.reset();
        editAtletaIdInput.value = '';
        fotoUrlInput.value = '';
        fotoFileInput.value = '';
        fotoPreviewDiv.style.display = 'none';
        if (document.getElementById('atleta-inscrito-fpb')) {
            document.getElementById('atleta-inscrito-fpb').checked = false;
        }
        
        formAtletaTitle.textContent = 'Adicionar Novo Atleta';
        btnSaveAtleta.textContent = 'Adicionar Atleta';
        if (btnCancelAtleta) btnCancelAtleta.classList.add('hidden');
        if (atletaMsg) atletaMsg.classList.add('hidden');
    }

    if (btnCancelAtleta) {
        btnCancelAtleta.addEventListener('click', closeAtletaModal);
    }

    function normalizeEscalao(val) {
        if (!val) return '';
        return String(val).toLowerCase().replace(/[\s\-_]/g, '');
    }

    // Função de filtragem combinada em tempo real (Pesquisa + Função + Estado/Época + Inscrito FPB + Escalão)
    function applyAtletasFilters() {
        const searchVal = (document.getElementById('filter-search-atleta')?.value || '').toLowerCase().trim();
        const funcaoVal = document.getElementById('filter-funcao-atleta')?.value || '';
        const epocaVal = document.getElementById('filter-epoca-atleta')?.value || '';
        const fpbVal = document.getElementById('filter-inscrito-fpb')?.value || '';
        const escalaoVal = document.getElementById('filter-escalao')?.value || '';

        const filtrados = currentAtletas.filter(atleta => {
            const matchesSearch = !searchVal || 
                (atleta.nome && atleta.nome.toLowerCase().includes(searchVal)) || 
                (atleta.nickname && atleta.nickname.toLowerCase().includes(searchVal));

            let matchesFuncao = true;
            if (funcaoVal === 'Jogador') {
                matchesFuncao = (atleta.funcao || 'Jogador') === 'Jogador' || atleta.funcao === 'Jogadora';
            } else if (funcaoVal === 'staff') {
                const f = (atleta.funcao || '').toLowerCase();
                matchesFuncao = f && !f.includes('jogador') && !f.includes('jogadora');
            }

            let matchesEpoca = true;
            if (epocaVal === '2026/2027') {
                matchesEpoca = atleta.epoca === '2026/2027';
            } else if (epocaVal === 'pendente') {
                matchesEpoca = atleta.epoca !== '2026/2027';
            }

            let matchesFPB = true;
            if (fpbVal === 'sim') {
                matchesFPB = atleta.inscrito_fpb === true;
            } else if (fpbVal === 'nao') {
                matchesFPB = !atleta.inscrito_fpb;
            }

            let matchesEscalao = true;
            if (escalaoVal) {
                const normFiltro = normalizeEscalao(escalaoVal);
                const normAtleta = normalizeEscalao(atleta.escalao);
                const sexo = (atleta.sexo || '').toUpperCase();

                if (escalaoVal === 'Sub 14' || normFiltro === 'sub14') {
                    matchesEscalao = normAtleta.includes('sub14');
                } else if (escalaoVal === 'Sub 14 Masculino') {
                    matchesEscalao = normAtleta.includes('sub14') && (sexo === 'M' || !sexo);
                } else if (escalaoVal === 'Sub 14 Feminino') {
                    matchesEscalao = normAtleta.includes('sub14') && sexo === 'F';
                } else if (escalaoVal === 'Sub 16 Feminino' || normFiltro === 'sub16') {
                    matchesEscalao = normAtleta.includes('sub16');
                } else if (escalaoVal === 'Sub 18 Masculino' || normFiltro === 'sub18') {
                    matchesEscalao = normAtleta.includes('sub18');
                } else if (escalaoVal === 'Seniores' || normFiltro === 'seniores') {
                    matchesEscalao = normAtleta.startsWith('senior');
                } else if (escalaoVal === 'Staff / Clube' || normFiltro.includes('staff')) {
                    matchesEscalao = normAtleta.includes('staff') || normAtleta.includes('clube');
                } else {
                    matchesEscalao = normAtleta === normFiltro || 
                                     normAtleta.startsWith(normFiltro) ||
                                     normAtleta.includes(normFiltro);
                }
            }

            return matchesSearch && matchesFuncao && matchesEpoca && matchesFPB && matchesEscalao;
        });

        renderAtletasTable(filtrados);
    }

    const filterSearchInput = document.getElementById('filter-search-atleta');
    const filterFuncaoSelect = document.getElementById('filter-funcao-atleta');
    const filterEpocaSelect = document.getElementById('filter-epoca-atleta');
    const filterInscritoFPBSelect = document.getElementById('filter-inscrito-fpb');
    const filterEscalaoSelect = document.getElementById('filter-escalao');
    const btnClearFilters = document.getElementById('btn-clear-filters');

    if (filterSearchInput) filterSearchInput.addEventListener('input', applyAtletasFilters);
    if (filterFuncaoSelect) filterFuncaoSelect.addEventListener('change', applyAtletasFilters);
    if (filterEpocaSelect) filterEpocaSelect.addEventListener('change', applyAtletasFilters);
    if (filterInscritoFPBSelect) filterInscritoFPBSelect.addEventListener('change', applyAtletasFilters);
    if (filterEscalaoSelect) filterEscalaoSelect.addEventListener('change', applyAtletasFilters);
    if (btnClearFilters) {
        btnClearFilters.addEventListener('click', () => {
            if (filterSearchInput) filterSearchInput.value = '';
            if (filterFuncaoSelect) filterFuncaoSelect.value = '';
            if (filterEpocaSelect) filterEpocaSelect.value = '';
            if (filterInscritoFPBSelect) filterInscritoFPBSelect.value = '';
            if (filterEscalaoSelect) filterEscalaoSelect.value = '';
            applyAtletasFilters();
        });
    }

    // =========================================================================
    // MÓDULO: RELATÓRIO DE ANIVERSÁRIOS DE ATLETAS (PDF & CSV)
    // =========================================================================
    const modalRelatorioAniversarios = document.getElementById('modal-relatorio-aniversarios');
    const relAnivFiltroEpoca = document.getElementById('rel-aniv-filtro-epoca');
    const relAnivFiltroEscalao = document.getElementById('rel-aniv-filtro-escalao');
    const relAnivFiltroMes = document.getElementById('rel-aniv-filtro-mes');
    const relAnivFiltroFuncao = document.getElementById('rel-aniv-filtro-funcao');
    const relAnivFiltroOrdem = document.getElementById('rel-aniv-filtro-ordem');
    const relAnivTotalBadge = document.getElementById('rel-aniv-total-badge');
    const relAnivPreviewBody = document.getElementById('rel-aniv-preview-body');

    // Variável interna para guardar os atletas apurados no modal
    let atletasAniversarioFiltrados = [];

    // Helper: Parse flexível e seguro de data de nascimento
    function parseDataNascimentoAniv(str) {
        if (!str || typeof str !== 'string') return null;
        const s = str.trim().split('T')[0];
        let dia, mes, ano;
        if (s.includes('-')) {
            const parts = s.split('-');
            if (parts.length === 3) {
                ano = parseInt(parts[0], 10);
                mes = parseInt(parts[1], 10);
                dia = parseInt(parts[2], 10);
            }
        } else if (s.includes('/')) {
            const parts = s.split('/');
            if (parts.length === 3) {
                dia = parseInt(parts[0], 10);
                mes = parseInt(parts[1], 10);
                ano = parseInt(parts[2], 10);
            }
        }
        if (!dia || !mes || !ano || isNaN(dia) || isNaN(mes) || isNaN(ano)) return null;

        const nomesMeses = [
            'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
            'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
        ];
        const mesNome = nomesMeses[mes - 1] || '';

        // Calcular idade atual
        const hoje = new Date();
        let idade = hoje.getFullYear() - ano;
        const diffMes = (hoje.getMonth() + 1) - mes;
        if (diffMes < 0 || (diffMes === 0 && hoje.getDate() < dia)) {
            idade--;
        }

        return {
            dia,
            mes,
            ano,
            dataFmt: `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${ano}`,
            diaMesFmt: `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}`,
            aniversarioExtenso: `${dia} de ${mesNome}`,
            mesExtenso: mesNome,
            idade: Math.max(0, idade),
            sortKeyAniv: mes * 100 + dia
        };
    }

    // Abrir Modal de Relatório de Aniversários
    window.abrirModalRelatorioAniversarios = async function() {
        if (!modalRelatorioAniversarios) return;

        // Se currentAtletas estiver vazio, garantir o carregamento prévio
        if (!currentAtletas || currentAtletas.length === 0) {
            if (typeof window.loadAtletas === 'function') {
                await window.loadAtletas();
            }
        }

        // Definir época padrão ativa 2026/2027 se não definida
        if (relAnivFiltroEpoca && !relAnivFiltroEpoca.value) {
            relAnivFiltroEpoca.value = '2026/2027';
        }

        modalRelatorioAniversarios.classList.remove('hidden');
        window.atualizarPreviewRelatorioAniversarios();
    };

    // Fechar Modal
    window.fecharModalRelatorioAniversarios = function() {
        if (modalRelatorioAniversarios) {
            modalRelatorioAniversarios.classList.add('hidden');
        }
    };

    // Atualizar Pré-visualização com base nos filtros selecionados
    window.atualizarPreviewRelatorioAniversarios = function() {
        if (!relAnivPreviewBody) return;

        const baseAtletas = (typeof currentAtletas !== 'undefined' && currentAtletas) ? currentAtletas : [];

        const epocaFiltro = relAnivFiltroEpoca ? relAnivFiltroEpoca.value.trim() : '2026/2027';
        const escalaoFiltro = relAnivFiltroEscalao ? relAnivFiltroEscalao.value.trim().toLowerCase() : '';
        const mesFiltro = relAnivFiltroMes ? relAnivFiltroMes.value.trim() : '';
        const funcaoFiltro = relAnivFiltroFuncao ? relAnivFiltroFuncao.value.trim() : 'Jogador';
        const ordemFiltro = relAnivFiltroOrdem ? relAnivFiltroOrdem.value.trim() : 'aniversario';

        // Filtrar
        let filtrados = baseAtletas.filter(a => {
            // 1. Época
            if (epocaFiltro && a.epoca !== epocaFiltro) {
                return false;
            }

            // 2. Função / Membros
            if (funcaoFiltro === 'Jogador') {
                if (a.funcao && a.funcao.toLowerCase() !== 'jogador') return false;
            } else if (funcaoFiltro === 'staff') {
                if (!a.funcao || a.funcao.toLowerCase() === 'jogador') return false;
            }

            // 3. Escalão
            if (escalaoFiltro) {
                const escAtleta = (a.escalao || '').toLowerCase();
                if (escalaoFiltro === 'minis') {
                    if (!escAtleta.includes('mini')) return false;
                } else if (escalaoFiltro === 'sub 14') {
                    if (!escAtleta.includes('sub 14') && !escAtleta.includes('sub-14')) return false;
                } else if (escalaoFiltro === 'seniores') {
                    if (!escAtleta.includes('senior') && !escAtleta.includes('sénior')) return false;
                } else {
                    if (escAtleta !== escalaoFiltro) return false;
                }
            }

            // 4. Mês de Aniversário
            const infoNasc = parseDataNascimentoAniv(a.data_nascimento);
            if (mesFiltro) {
                const mesNum = parseInt(mesFiltro, 10);
                if (!infoNasc || infoNasc.mes !== mesNum) return false;
            }

            return true;
        });

        // Associar o objeto de nascimento para cada atleta
        const listaComNasc = filtrados.map(a => {
            return {
                ...a,
                _nasc: parseDataNascimentoAniv(a.data_nascimento)
            };
        });

        // Ordenação
        listaComNasc.sort((a, b) => {
            if (ordemFiltro === 'aniversario') {
                if (a._nasc && !b._nasc) return -1;
                if (!a._nasc && b._nasc) return 1;
                if (a._nasc && b._nasc) {
                    if (a._nasc.sortKeyAniv !== b._nasc.sortKeyAniv) {
                        return a._nasc.sortKeyAniv - b._nasc.sortKeyAniv;
                    }
                }
                return (a.nome || '').localeCompare(b.nome || '');
            } else if (ordemFiltro === 'escalao') {
                const cmpEsc = (a.escalao || '').localeCompare(b.escalao || '');
                if (cmpEsc !== 0) return cmpEsc;
                if (a._nasc && b._nasc) {
                    return a._nasc.sortKeyAniv - b._nasc.sortKeyAniv;
                }
                return (a.nome || '').localeCompare(b.nome || '');
            } else if (ordemFiltro === 'nome') {
                return (a.nome || '').localeCompare(b.nome || '');
            } else if (ordemFiltro === 'nasc_asc') {
                // Mais velhos primeiro
                if (a._nasc && !b._nasc) return -1;
                if (!a._nasc && b._nasc) return 1;
                if (a._nasc && b._nasc) {
                    if (a._nasc.ano !== b._nasc.ano) return a._nasc.ano - b._nasc.ano;
                    return a._nasc.sortKeyAniv - b._nasc.sortKeyAniv;
                }
                return (a.nome || '').localeCompare(b.nome || '');
            } else if (ordemFiltro === 'nasc_desc') {
                // Mais novos primeiro
                if (a._nasc && !b._nasc) return -1;
                if (!a._nasc && b._nasc) return 1;
                if (a._nasc && b._nasc) {
                    if (a._nasc.ano !== b._nasc.ano) return b._nasc.ano - a._nasc.ano;
                    return b._nasc.sortKeyAniv - b._nasc.sortKeyAniv;
                }
                return (a.nome || '').localeCompare(b.nome || '');
            }
            return 0;
        });

        atletasAniversarioFiltrados = listaComNasc;

        // Atualizar Badge de Total
        const total = atletasAniversarioFiltrados.length;
        const epocaTxt = epocaFiltro ? `Época ${epocaFiltro}` : 'Todas as Épocas';
        if (relAnivTotalBadge) {
            relAnivTotalBadge.innerHTML = `🎂 <strong>${total}</strong> ${total === 1 ? 'membro registado' : 'membros registados'} (${escapeHtml(epocaTxt)})`;
        }

        // Renderizar Linhas da Tabela
        relAnivPreviewBody.innerHTML = '';
        if (total === 0) {
            relAnivPreviewBody.innerHTML = `
                <tr>
                    <td colspan="6" style="padding: 24px; text-align: center; color: var(--text-secondary);">
                        Nenhum atleta encontrado com as opções selecionadas.
                    </td>
                </tr>
            `;
            return;
        }

        atletasAniversarioFiltrados.forEach((atl, idx) => {
            const tr = document.createElement('tr');
            tr.style.borderBottom = '1px solid rgba(0,0,0,0.05)';
            if (idx % 2 === 1) tr.style.background = 'rgba(0,0,0,0.015)';

            const nasc = atl._nasc;
            const dataNascHtml = nasc ? nasc.dataFmt : '<span style="color: #94a3b8; font-style: italic;">Sem data</span>';
            const anivHtml = nasc ? `<span style="font-weight: 700; color: #7e22ce;">🎉 ${escapeHtml(nasc.aniversarioExtenso)}</span>` : '<span style="color: #94a3b8;">-</span>';
            const idadeHtml = nasc ? `<strong>${nasc.idade}</strong> anos` : '<span style="color: #94a3b8;">-</span>';
            const displayNome = atl.nickname ? `${escapeHtml(atl.nome)} <small style="color: #7e22ce; font-weight: 600;">("${escapeHtml(atl.nickname)}")</small>` : escapeHtml(atl.nome);

            tr.innerHTML = `
                <td style="padding: 7px 10px; text-align: center; color: var(--text-secondary); font-size: 0.78rem;">${idx + 1}</td>
                <td style="padding: 7px 10px; font-weight: 600; color: var(--text-primary);">${displayNome}</td>
                <td style="padding: 7px 10px; color: var(--text-secondary);">${escapeHtml(atl.escalao || '-')}</td>
                <td style="padding: 7px 10px; font-family: monospace; font-size: 0.8rem;">${dataNascHtml}</td>
                <td style="padding: 7px 10px;">${anivHtml}</td>
                <td style="padding: 7px 10px; text-align: center; font-size: 0.8rem;">${idadeHtml}</td>
            `;
            relAnivPreviewBody.appendChild(tr);
        });
    };

    // Vincular Eventos de Mudança nos Filtros do Modal
    [relAnivFiltroEpoca, relAnivFiltroEscalao, relAnivFiltroMes, relAnivFiltroFuncao, relAnivFiltroOrdem].forEach(el => {
        if (el) {
            el.addEventListener('change', window.atualizarPreviewRelatorioAniversarios);
            el.addEventListener('input', window.atualizarPreviewRelatorioAniversarios);
        }
    });

    // -------------------------------------------------------------------------
    // EXPORTAÇÃO CSV
    // -------------------------------------------------------------------------
    window.exportarAniversariosCSV = function() {
        if (!atletasAniversarioFiltrados || atletasAniversarioFiltrados.length === 0) {
            alert('Não existem registos apurados para exportar.');
            return;
        }

        const epocaVal = relAnivFiltroEpoca?.value || 'Todas';

        let csvContent = '\uFEFF'; // UTF-8 BOM para garantir acentos perfeitos no Excel
        csvContent += 'Nº;Nome Atleta;Alcunha/Nickname;Escalão;Género;Função;Época;Data de Nascimento;Dia e Mês de Aniversário;Idade;Contacto / Telefone\n';

        atletasAniversarioFiltrados.forEach((atl, idx) => {
            const nasc = atl._nasc;
            const dataFmt = nasc ? nasc.dataFmt : '';
            const anivExtenso = nasc ? nasc.aniversarioExtenso : '';
            const idade = nasc ? String(nasc.idade) : '';
            const contacto = atl.telemovel_encarregado || atl.telefone || atl.telemovel || '';

            const row = [
                idx + 1,
                `"${(atl.nome || '').replace(/"/g, '""')}"`,
                `"${(atl.nickname || '').replace(/"/g, '""')}"`,
                `"${(atl.escalao || '').replace(/"/g, '""')}"`,
                `"${(atl.sexo || '').replace(/"/g, '""')}"`,
                `"${(atl.funcao || 'Jogador').replace(/"/g, '""')}"`,
                `"${(atl.epoca || '').replace(/"/g, '""')}"`,
                `"${dataFmt.replace(/"/g, '""')}"`,
                `"${anivExtenso.replace(/"/g, '""')}"`,
                `"${idade.replace(/"/g, '""')}"`,
                `"${contacto.replace(/"/g, '""')}"`
            ];
            csvContent += row.join(';') + '\n';
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        const dataHoje = new Date().toISOString().split('T')[0];
        const epocaClean = epocaVal.replace(/[^a-zA-Z0-9]/g, '_');
        link.download = `Aniversarios_BCV_Epoca_${epocaClean}_${dataHoje}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    // -------------------------------------------------------------------------
    // EXPORTAÇÃO PDF OFICIAL (pdf-lib)
    // -------------------------------------------------------------------------
    window.exportarAniversariosPDF = async function() {
        if (!atletasAniversarioFiltrados || atletasAniversarioFiltrados.length === 0) {
            alert('Não existem registos apurados para exportar.');
            return;
        }

        try {
            // Garantir que a biblioteca PDFLib está carregada
            if (!window.PDFLib) {
                await new Promise((resolve, reject) => {
                    const s = document.createElement('script');
                    s.src = 'js/pdf-lib.min.js';
                    s.onload = resolve;
                    s.onerror = () => {
                        const s2 = document.createElement('script');
                        s2.src = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js';
                        s2.onload = resolve;
                        s2.onerror = () => reject(new Error('Falha ao carregar biblioteca de PDF'));
                        document.head.appendChild(s2);
                    };
                    document.head.appendChild(s);
                });
            }

            const { PDFDocument, rgb, StandardFonts } = window.PDFLib;
            const pdfDoc = await PDFDocument.create();
            const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
            const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

            // Formato A4 Retrato: 595.28 pt (largura) x 841.89 pt (altura)
            const pageWidth = 595.28;
            const pageHeight = 841.89;
            const margin = 32;
            const rowsPerPage = 24;

            const totalAtletas = atletasAniversarioFiltrados.length;
            const totalPages = Math.ceil(totalAtletas / rowsPerPage) || 1;

            const epocaVal = relAnivFiltroEpoca?.value || 'Todas as Épocas';
            const escalaoVal = relAnivFiltroEscalao?.value ? relAnivFiltroEscalao.value : 'Todos os Escalões';
            const mesVal = relAnivFiltroMes?.options[relAnivFiltroMes.selectedIndex]?.text || 'Ano Inteiro';
            const dataEmissao = new Date().toLocaleDateString('pt-PT', {
                day: '2-digit', month: '2-digit', year: 'numeric',
                hour: '2-digit', minute: '2-digit'
            });

            // Helper para remover caracteres que quebrem fontes WinAnsi no pdf-lib
            const cleanText = (str) => {
                if (!str) return '';
                return String(str)
                    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
                    .trim();
            };

            for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
                const page = pdfDoc.addPage([pageWidth, pageHeight]);
                let y = pageHeight - margin;

                // 1. Faixa Superior Roxa Institucional BCV (#7e22ce)
                page.drawRectangle({
                    x: margin,
                    y: y - 52,
                    width: pageWidth - (margin * 2),
                    height: 52,
                    color: rgb(0.494, 0.133, 0.808)
                });

                // Título Clube
                page.drawText('BASKET CLUBE DE VALENCA', {
                    x: margin + 14,
                    y: y - 24,
                    size: 14,
                    font: fontBold,
                    color: rgb(1, 1, 1)
                });

                // Subtítulo
                page.drawText(`RELATORIO DE ANIVERSARIOS • EPOCA ${epocaVal}`, {
                    x: margin + 14,
                    y: y - 42,
                    size: 9.5,
                    font: fontBold,
                    color: rgb(0.92, 0.86, 1)
                });

                // Data de Emissão (canto direito do banner)
                page.drawText(`Emitido em: ${dataEmissao}`, {
                    x: pageWidth - margin - 150,
                    y: y - 30,
                    size: 8,
                    font: fontRegular,
                    color: rgb(0.95, 0.95, 0.95)
                });

                y -= 64;

                // 2. Barra de Metadados / Filtros
                const metaText = cleanText(`Filtros: Epoca: ${epocaVal} | Escalao: ${escalaoVal} | Mes: ${mesVal} | Total: ${totalAtletas} Membro(s)`);
                page.drawText(metaText, {
                    x: margin,
                    y: y,
                    size: 8.5,
                    font: fontBold,
                    color: rgb(0.25, 0.25, 0.25)
                });

                y -= 14;

                // 3. Cabeçalho da Tabela
                // Colunas: Nº(24), Nome(195), Escalão(85), Data Nasc.(68), Aniversário(115), Idade(44) = total 531 pt
                const colWidths = [24, 195, 85, 68, 115, 44];
                const colHeaders = ['Nº', 'Nome do Atleta / Membro', 'Escalao', 'Data Nasc.', 'Aniversario', 'Idade'];

                page.drawRectangle({
                    x: margin,
                    y: y - 18,
                    width: pageWidth - (margin * 2),
                    height: 20,
                    color: rgb(0.94, 0.95, 0.97)
                });

                let curX = margin + 4;
                colHeaders.forEach((header, i) => {
                    page.drawText(header, {
                        x: curX,
                        y: y - 13,
                        size: 8,
                        font: fontBold,
                        color: rgb(0.15, 0.15, 0.15)
                    });
                    curX += colWidths[i];
                });

                y -= 20;

                // 4. Linhas de Dados da Página Atual
                const startIdx = pageIdx * rowsPerPage;
                const endIdx = Math.min(startIdx + rowsPerPage, totalAtletas);
                const pageRows = atletasAniversarioFiltrados.slice(startIdx, endIdx);

                pageRows.forEach((atl, rIdx) => {
                    const rowHeight = 20;
                    const isEven = rIdx % 2 === 0;

                    if (isEven) {
                        page.drawRectangle({
                            x: margin,
                            y: y - 15,
                            width: pageWidth - (margin * 2),
                            height: rowHeight,
                            color: rgb(0.985, 0.985, 0.995)
                        });
                    }

                    // Linha divisória suave
                    page.drawLine({
                        start: { x: margin, y: y - 15 },
                        end: { x: pageWidth - margin, y: y - 15 },
                        thickness: 0.5,
                        color: rgb(0.88, 0.88, 0.9)
                    });

                    const nasc = atl._nasc;
                    const nomeCompleto = atl.nickname ? `${atl.nome} (${atl.nickname})` : (atl.nome || '-');

                    const rowVals = [
                        String(startIdx + rIdx + 1),
                        cleanText(nomeCompleto).slice(0, 34),
                        cleanText(atl.escalao || '-').slice(0, 16),
                        nasc ? nasc.dataFmt : '-',
                        nasc ? cleanText(nasc.aniversarioExtenso) : '-',
                        nasc ? `${nasc.idade} anos` : '-'
                    ];

                    let cellX = margin + 4;
                    rowVals.forEach((val, cIdx) => {
                        const isBoldCell = (cIdx === 1 || cIdx === 4);
                        page.drawText(val, {
                            x: cellX,
                            y: y - 10,
                            size: 8,
                            font: isBoldCell ? fontBold : fontRegular,
                            color: cIdx === 4 ? rgb(0.49, 0.13, 0.81) : rgb(0.15, 0.15, 0.15)
                        });
                        cellX += colWidths[cIdx];
                    });

                    y -= rowHeight;
                });

                // 5. Rodapé
                const rodapeY = 22;
                page.drawLine({
                    start: { x: margin, y: rodapeY + 12 },
                    end: { x: pageWidth - margin, y: rodapeY + 12 },
                    thickness: 0.5,
                    color: rgb(0.8, 0.8, 0.85)
                });

                page.drawText('Basket Clube de Valenca • Relatorio Oficial de Aniversarios', {
                    x: margin,
                    y: rodapeY + 2,
                    size: 7.5,
                    font: fontRegular,
                    color: rgb(0.5, 0.5, 0.55)
                });

                page.drawText(`Pagina ${pageIdx + 1} de ${totalPages}`, {
                    x: pageWidth - margin - 60,
                    y: rodapeY + 2,
                    size: 7.5,
                    font: fontBold,
                    color: rgb(0.4, 0.4, 0.45)
                });
            }

            const pdfBytes = await pdfDoc.save();
            const blob = new Blob([pdfBytes], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            const dataHoje = new Date().toISOString().split('T')[0];
            const epocaClean = epocaVal.replace(/[^a-zA-Z0-9]/g, '_');
            link.download = `Relatorio_Aniversarios_BCV_Epoca_${epocaClean}_${dataHoje}.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);

        } catch (err) {
            console.error('Erro ao gerar PDF de aniversários:', err);
            alert('Ocorreu um erro ao gerar o PDF: ' + err.message);
        }
    };

    window.abrirModalCriarStaff = function() {
        resetAtletaForm();
        if (formAtletaTitle) formAtletaTitle.textContent = 'Registar Treinador / Membro de Staff';
        if (btnSaveAtleta) btnSaveAtleta.textContent = 'Guardar Membro de Staff';
        const funcEl = document.getElementById('atleta-funcao');
        if (funcEl) funcEl.value = 'Treinador';
        const escEl = document.getElementById('atleta-escalao');
        if (escEl) escEl.value = 'Staff / Clube';
        const epEl = document.getElementById('atleta-epoca');
        if (epEl) epEl.value = '2026/2027';
        openAtletaModal();
    };

    window.loadAtletas = async function() {
        if (!atletasTableBody) return;
        
        try {
            atletasTableBody.innerHTML = '<tr><td colspan="8" style="padding: 10px;">A carregar atletas...</td></tr>';
            
            const { data: atletas, error } = await supabase
                .from('atletasbcv')
                .select('*')
                .order('nome', { ascending: true });

            if (error) {
                if (error.code === '42P01') {
                    atletasTableBody.innerHTML = '<tr><td colspan="8" style="padding: 10px;">A tabela "atletasbcv" não existe na base de dados. Por favor, crie-a no Supabase.</td></tr>';
                    return;
                }
                throw error;
            }

            currentAtletas = atletas || [];
            applyAtletasFilters();
            
        } catch (error) {
            console.error("Erro ao carregar atletas:", error);
            atletasTableBody.innerHTML = `<tr><td colspan="8" style="color: red; padding: 10px;">Erro: ${error.message}</td></tr>`;
        }
    }

    function renderAtletasTable(lista) {
        atletasTableBody.innerHTML = '';
        
        if (!lista || lista.length === 0) {
            atletasTableBody.innerHTML = '<tr><td colspan="8" style="padding: 10px;">Nenhum atleta encontrado com os filtros selecionados.</td></tr>';
            return;
        }

        lista.forEach(atleta => {
            const tr = document.createElement('tr');
            tr.style.borderBottom = '1px solid rgba(0,0,0,0.05)';
            const atletaJson = JSON.stringify(atleta).replace(/'/g, "&apos;").replace(/"/g, "&quot;");
            
            const fotoHtml = atleta.foto 
                ? `<img src="${atleta.foto}" style="width: 40px; height: 40px; object-fit: cover; border-radius: 50%;">` 
                : '<div style="width: 40px; height: 40px; background: rgba(0,0,0,0.05); border-radius: 50%; display:flex; align-items:center; justify-content:center; font-size: 1.2rem;">👤</div>';

            const numCamisolaVal = (atleta.numero_camisola !== null && atleta.numero_camisola !== undefined && atleta.numero_camisola !== '') 
                ? atleta.numero_camisola 
                : (atleta.equipamento_numero_1 !== null && atleta.equipamento_numero_1 !== undefined && atleta.equipamento_numero_1 !== '' ? atleta.equipamento_numero_1 : null);

            const numCamisolaHtml = numCamisolaVal !== null
                ? `<span style="font-weight: 800; color: #7e22ce; background: rgba(126, 34, 206, 0.1); padding: 3px 8px; border-radius: 6px; font-size: 0.9rem;">#${numCamisolaVal}</span>`
                : '<span style="color: #a0a0ab;">-</span>';

            const isInscrito2627 = atleta.epoca === '2026/2027';
            const statusBadgeHtml = isInscrito2627
                ? '<span style="background: rgba(22, 163, 74, 0.12); color: #16a34a; padding: 3px 8px; border-radius: 4px; font-weight: 700; font-size: 0.78rem; border: 1px solid rgba(22, 163, 74, 0.3); white-space: nowrap;">🟢 2026/2027</span>'
                : `<span style="background: rgba(217, 119, 6, 0.12); color: #b45309; padding: 3px 8px; border-radius: 4px; font-weight: 600; font-size: 0.78rem; border: 1px solid rgba(217, 119, 6, 0.3); white-space: nowrap;">🟡 ${atleta.epoca || '2025/2026'} (Pendente)</span>`;

            const isInscritoFPB = !!atleta.inscrito_fpb;
            const fpbCellHtml = `
                <div style="display: flex; align-items: center; justify-content: center; gap: 6px;">
                    <input type="checkbox" id="chk-fpb-${atleta.id}" ${isInscritoFPB ? 'checked' : ''} 
                        onchange="window.toggleInscritoFPB(${atleta.id}, this.checked)"
                        style="width: 17px; height: 17px; cursor: pointer; accent-color: #16a34a;"
                        title="${isInscritoFPB ? 'Inscrito na FPB (Clique para desmarcar)' : 'Marcar como Inscrito na FPB'}">
                    <span id="badge-fpb-${atleta.id}" style="font-size: 0.78rem; font-weight: 700; color: ${isInscritoFPB ? '#16a34a' : '#94a3b8'};">
                        ${isInscritoFPB ? 'Sim' : 'Não'}
                    </span>
                </div>
            `;

            tr.innerHTML = `
                <td style="padding: 10px;">${fotoHtml}</td>
                <td style="padding: 10px;"><strong>${atleta.nome || '-'}</strong></td>
                <td style="padding: 10px;"><span style="background: rgba(0,0,0,0.04); border: 1px solid var(--border-color); padding: 3px 8px; border-radius: 6px; font-size: 0.85rem;">${atleta.escalao || '-'}</span></td>
                <td style="padding: 10px;">${statusBadgeHtml}</td>
                <td style="padding: 10px; text-align: center;">${fpbCellHtml}</td>
                <td style="padding: 10px;">${atleta.nickname ? `<span style="color: var(--accent-primary); font-weight: 600;">"${atleta.nickname}"</span>` : '<span style="color: #a0a0ab;">-</span>'}</td>
                <td style="padding: 10px; text-align: center;">${numCamisolaHtml}</td>
                <td style="padding: 10px; text-align: center; white-space: nowrap;">
                    <button class="btn-action" onclick="window.exportAtletaPDF(${atleta.id})" title="Descarregar Ficha FPB (PDF)" style="background: rgba(126, 34, 206, 0.15); color: #7e22ce; border: 1px solid rgba(126, 34, 206, 0.3); font-weight: bold; margin-right: 4px; padding: 4px 8px;">📄 FPB</button>
                    <button class="btn-action" onclick="window.exportAtletaEMDPDF(${atleta.id})" title="Descarregar Exame Médico Desportivo (PDF)" style="background: rgba(16, 185, 129, 0.15); color: #10b981; border: 1px solid rgba(16, 185, 129, 0.3); font-weight: bold; margin-right: 4px; padding: 4px 8px;">🩺 EMD</button>
                    <button class="btn-action" onclick="window.editAtleta(${atleta.id})" title="Editar" style="padding: 4px 8px; margin-right: 4px;">✏️ Editar</button>
                    <button class="btn-action delete" onclick="window.deleteAtleta(${atleta.id})" title="Anular Atleta" style="padding: 4px 8px;">🗑️ Anular</button>
                </td>
            `;
            atletasTableBody.appendChild(tr);
        });
    }

    // Toggle rápido de 1 clique para inscrição oficial na FPB
    window.toggleInscritoFPB = async function(id, isChecked) {
        const badgeEl = document.getElementById(`badge-fpb-${id}`);
        const chkEl = document.getElementById(`chk-fpb-${id}`);

        // Atualização visual otimista
        if (badgeEl) {
            badgeEl.textContent = isChecked ? 'Sim' : 'Não';
            badgeEl.style.color = isChecked ? '#16a34a' : '#94a3b8';
        }

        try {
            const { error } = await supabase
                .from('atletasbcv')
                .update({ inscrito_fpb: isChecked })
                .eq('id', id);

            if (error) {
                if (error.code === '42703' || (error.message && error.message.includes('inscrito_fpb'))) {
                    alert('Aviso: A coluna "inscrito_fpb" ainda não foi criada no Supabase.\nPor favor, execute o ficheiro SQL setup_atleta_inscrito_fpb.sql no Editor SQL do Supabase.');
                } else {
                    alert('Erro ao atualizar estado FPB: ' + error.message);
                }
                // Reverter interface
                if (chkEl) chkEl.checked = !isChecked;
                if (badgeEl) {
                    badgeEl.textContent = !isChecked ? 'Sim' : 'Não';
                    badgeEl.style.color = !isChecked ? '#16a34a' : '#94a3b8';
                }
                return;
            }

            // Atualizar cache de atletas local
            const at = currentAtletas.find(a => String(a.id) === String(id));
            if (at) {
                at.inscrito_fpb = isChecked;
            }

            // Se o filtro ativo for de estado FPB, reaplicar filtros para refletir a mudança
            const fpbFilter = document.getElementById('filter-inscrito-fpb')?.value;
            if (fpbFilter) {
                applyAtletasFilters();
            }

        } catch (err) {
            console.error('Erro ao atualizar inscrito_fpb:', err);
            if (chkEl) chkEl.checked = !isChecked;
            if (badgeEl) {
                badgeEl.textContent = !isChecked ? 'Sim' : 'Não';
                badgeEl.style.color = !isChecked ? '#16a34a' : '#94a3b8';
            }
            alert('Erro de comunicação: ' + err.message);
        }
    };

    // Função para exportar PDF Oficial do Modelo 1 da FPB usando pdf-lib
    window.exportAtletaPDF = async function(atletaArg) {
        try {
            let atleta = null;
            if (typeof atletaArg === 'object' && atletaArg !== null) {
                atleta = atletaArg;
            } else if (typeof atletaArg === 'number' || typeof atletaArg === 'string') {
                atleta = currentAtletas.find(a => String(a.id) === String(atletaArg));
                if (!atleta) {
                    try { atleta = JSON.parse(atletaArg); } catch(e) {}
                }
            }
            if (!atleta) throw new Error('Atleta não encontrado.');
            
            if (!window.PDFLib) {
                await new Promise((resolve, reject) => {
                    const s = document.createElement('script');
                    s.src = 'js/pdf-lib.min.js';
                    s.onload = resolve;
                    s.onerror = () => {
                        const s2 = document.createElement('script');
                        s2.src = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js';
                        s2.onload = resolve;
                        s2.onerror = () => reject(new Error('Falha ao carregar biblioteca PDF'));
                        document.head.appendChild(s2);
                    };
                    document.head.appendChild(s);
                });
            }

            const { PDFDocument } = window.PDFLib;

            // Carregar o ficheiro PDF oficial do Modelo 1 da FPB
            const response = await fetch('assets/Modelo_1_FPB.pdf');
            if (!response.ok) {
                throw new Error('Não foi possível carregar o ficheiro template assets/Modelo_1_FPB.pdf');
            }
            const existingPdfBytes = await response.arrayBuffer();

            // Carregar no PDFDocument
            const pdfDoc = await PDFDocument.load(existingPdfBytes);
            const form = pdfDoc.getForm();

            const safeSetText = (fieldName, value) => {
                try {
                    if (value !== undefined && value !== null && value !== '') {
                        const field = form.getTextField(fieldName);
                        field.setText(String(value));
                    }
                } catch (err) {
                    console.warn(`Campo texto não encontrado no PDF: ${fieldName}`, err);
                }
            };

            const safeSetCheckbox = (fieldName, isChecked = true) => {
                try {
                    const cb = form.getCheckBox(fieldName);
                    if (isChecked) {
                        cb.check();
                    } else {
                        cb.uncheck();
                    }
                } catch (err) {
                    console.warn(`Checkbox não encontrada no PDF: ${fieldName}`, err);
                }
            };

            const safeCheck = (fieldName, condition = true) => {
                safeSetCheckbox(fieldName, Boolean(condition));
            };

            // 1. Dados do Clube e Época
            safeSetText('Clube', 'BASKET CLUBE DE VALENÇA');
            safeSetText('associacao', 'AB Viana do Castelo');

            let ep1 = '2026', ep2 = '2027';
            if (atleta.epoca && atleta.epoca.includes('/')) {
                const epParts = atleta.epoca.split('/');
                ep1 = epParts[0].trim();
                ep2 = epParts[1].trim();
            }
            // No template oficial da FPB, 'epoca2' é o campo à esquerda (ano inicial) e 'epoca1' à direita (ano final)
            safeSetText('epoca2', ep1);
            safeSetText('epoca1', ep2);

            // 2. Tipo de Inscrição e Licença
            const isPrimeira = (atleta.tipo_inscricao === 'Primeira Inscrição');
            safeSetCheckbox('primeira', isPrimeira);
            safeSetCheckbox('revalidacao', !isPrimeira);
            safeSetText('nr_licenca', atleta.licenca || '');

            // 3. Sexo e Escalão (Garante desmarcação mútua explícita)
            const isFeminino = (atleta.sexo === 'F' || atleta.sexo === 'Feminino');
            safeSetCheckbox('Feminino', isFeminino);
            safeSetCheckbox('Masculino', !isFeminino);

            const escaloes = ['BabyBasket', 'Mini8', 'Mini10', 'Mini12', 'Sub14', 'Sub16', 'Sub18', 'Sénior', 'Master', 'BCR'];
            escaloes.forEach(e => safeSetCheckbox(e, false));

            const esc = (atleta.escalao || '').toLowerCase().replace(/[\s\-_]/g, '');
            if (esc.includes('baby')) safeSetCheckbox('BabyBasket', true);
            else if (esc.includes('mini8') || esc === 'sub8') safeSetCheckbox('Mini8', true);
            else if (esc.includes('mini10') || esc === 'sub10') safeSetCheckbox('Mini10', true);
            else if (esc.includes('mini12') || esc === 'sub12') safeSetCheckbox('Mini12', true);
            else if (esc.includes('sub14')) safeSetCheckbox('Sub14', true);
            else if (esc.includes('sub16')) safeSetCheckbox('Sub16', true);
            else if (esc.includes('sub18')) safeSetCheckbox('Sub18', true);
            else if (esc.includes('senior') || esc.includes('sénior')) safeSetCheckbox('Sénior', true);
            else if (esc.includes('master')) safeSetCheckbox('Master', true);
            else if (esc.includes('bcr')) safeSetCheckbox('BCR', true);

            // 4. Identificação do Jogador
            safeSetText('Nome Completo', atleta.nome || '');
            safeSetText('Nacionalidade', atleta.nacionalidade || 'Portuguesa');
            safeSetText('País de Nascimento', atleta.pais_nascimento || 'Portugal');

            if (atleta.data_nascimento) {
                const parts = atleta.data_nascimento.includes('-') 
                    ? atleta.data_nascimento.split('-') 
                    : atleta.data_nascimento.split('/');
                if (parts.length === 3) {
                    if (parts[0].length === 4) { // YYYY-MM-DD
                        safeSetText('dn_ano', parts[0]);
                        safeSetText('dn_mes', parts[1]);
                        safeSetText('dn_dia', parts[2]);
                    } else { // DD-MM-YYYY
                        safeSetText('dn_dia', parts[0]);
                        safeSetText('dn_mes', parts[1]);
                        safeSetText('dn_ano', parts[2]);
                    }
                }
            }

            // 5. Documento de Identificação
            const tipoDoc = (atleta.tipo_doc_id || '').toLowerCase();
            const isPassaporte = tipoDoc.includes('passaporte');
            const isOutro = tipoDoc.includes('outro') || (tipoDoc && !tipoDoc.includes('cidad'));
            const isCC = !isPassaporte && !isOutro;

            safeSetCheckbox('Passaporte', isPassaporte);
            safeSetCheckbox('Outro', isOutro);
            safeSetCheckbox('Cartão Cidadão', isCC);
            if (isOutro) {
                safeSetText('outro_descricao', atleta.tipo_doc_id);
            }

            safeSetText('nr_identificacao', atleta.num_doc_id || '');

            if (atleta.validade_doc_id) {
                const parts = atleta.validade_doc_id.includes('-') 
                    ? atleta.validade_doc_id.split('-') 
                    : atleta.validade_doc_id.split('/');
                if (parts.length === 3) {
                    if (parts[0].length === 4) {
                        safeSetText('val_ano', parts[0]);
                        safeSetText('val_mes', parts[1]);
                        safeSetText('val_dia', parts[2]);
                    } else {
                        safeSetText('val_dia', parts[0]);
                        safeSetText('val_mes', parts[1]);
                        safeSetText('val_ano', parts[2]);
                    }
                }
            }

            safeSetText('Nr Contribuinte', atleta.nif || '');

            // 6. Contactos e Morada
            safeSetText('Morada', atleta.morada || '');
            safeSetText('Localidade', atleta.localidade || 'Valença');

            if (atleta.codigo_postal) {
                const cpClean = atleta.codigo_postal.replace(/[^\d\-]/g, '');
                if (cpClean.includes('-')) {
                    const cpParts = cpClean.split('-');
                    safeSetText('codpostal', cpParts[0]);
                    safeSetText('cp3', cpParts[1]);
                } else if (cpClean.length >= 4) {
                    safeSetText('codpostal', cpClean.substring(0, 4));
                    if (cpClean.length > 4) safeSetText('cp3', cpClean.substring(4, 7));
                } else {
                    safeSetText('codpostal', cpClean);
                }
            }

            safeSetText('Concelho', atleta.concelho || 'Valença');
            safeSetText('Distrito', atleta.distrito || 'Viana do Castelo');
            safeSetText('Telemóvel', atleta.telefone || '');
            safeSetText('Telefone', atleta.telefone || '');
            safeSetText('Email', atleta.email || '');

            // 7. Seguro Desportivo
            const isSeguroClube = (atleta.tipo_seguro === 'Seguro Clube');
            safeSetCheckbox('Seguro Clube', isSeguroClube);
            safeSetCheckbox('Seguro FPB', !isSeguroClube);
            if (isSeguroClube) {
                safeSetText('N Apólice', atleta.seguro_apolice || '');
                safeSetText('Companhia', atleta.seguro_companhia || '');
            }

            // 8. Autorizações / RGPD
            safeCheck('SIM');
            safeCheck('SIM_2');
            safeCheck('SIM_3');
            safeCheck('fpb');

            // 9. Poder Paternal (Menores de Idade)
            safeSetCheckbox('mae', false);
            safeSetCheckbox('pai', false);
            safeSetCheckbox('Tutor', false);
            safeSetCheckbox('passaporte_2', false);
            safeSetCheckbox('Outro_2', false);
            safeSetCheckbox('titular do Cartão Cidadão', false);

            if (atleta.encarregado_nome) {
                safeSetText('nome_paternal', atleta.encarregado_nome);
                
                const qual = (atleta.encarregado_qualidade || '').toLowerCase();
                if (qual.includes('mãe') || qual.includes('mae')) safeSetCheckbox('mae', true);
                else if (qual.includes('pai')) safeSetCheckbox('pai', true);
                else if (qual.includes('tutor')) safeSetCheckbox('Tutor', true);

                const encTipoDoc = (atleta.encarregado_tipo_doc || '').toLowerCase();
                if (encTipoDoc.includes('passaporte')) safeSetCheckbox('passaporte_2', true);
                else if (encTipoDoc.includes('outro')) safeSetCheckbox('Outro_2', true);
                else if (atleta.encarregado_num_doc) safeSetCheckbox('titular do Cartão Cidadão', true);

                safeSetText('paternal_id', atleta.encarregado_num_doc || '');

                if (atleta.encarregado_validade_doc) {
                    const parts = atleta.encarregado_validade_doc.includes('-') 
                        ? atleta.encarregado_validade_doc.split('-') 
                        : atleta.encarregado_validade_doc.split('/');
                    if (parts.length === 3) {
                        if (parts[0].length === 4) {
                            safeSetText('paternal_ano', parts[0]);
                            safeSetText('paternal_mes', parts[1]);
                            safeSetText('paternal_dia', parts[2]);
                        } else {
                            safeSetText('paternal_dia', parts[0]);
                            safeSetText('paternal_mes', parts[1]);
                            safeSetText('paternal_ano', parts[2]);
                        }
                    }
                }

                safeSetText('paternal_telefone', atleta.encarregado_telefone || '');
                safeSetText('email_paternal', atleta.encarregado_email || '');
            }

            // 10. Data de Emissão / Assinatura
            const hoje = new Date();
            safeSetText('ass_dia', String(hoje.getDate()).padStart(2, '0'));
            safeSetText('ass_mes', String(hoje.getMonth() + 1).padStart(2, '0'));
            safeSetText('ass_ano', String(hoje.getFullYear()));

            // 11. Carimbo Oficial e Assinatura do Clube (Diretor e Carimbo)
            try {
                let carimboBytes = null;
                let isPng = true;
                const carimboResp = await fetch('assets/carimbo_assinatura_bcv.png');
                if (carimboResp.ok) {
                    carimboBytes = await carimboResp.arrayBuffer();
                } else {
                    const fallbackResp = await fetch('assets/assinatura_bcv.jpeg');
                    if (fallbackResp.ok) {
                        carimboBytes = await fallbackResp.arrayBuffer();
                        isPng = false;
                    }
                }

                if (carimboBytes) {
                    const carimboImg = isPng ? await pdfDoc.embedPng(carimboBytes) : await pdfDoc.embedJpg(carimboBytes);
                    const pages = pdfDoc.getPages();
                    if (pages.length > 0) {
                        const firstPage = pages[0];
                        const imgW = 165;
                        const imgH = imgW * (carimboImg.height / carimboImg.width);
                        firstPage.drawImage(carimboImg, {
                            x: 365,
                            y: 173,
                            width: imgW,
                            height: imgH
                        });
                    }
                }
            } catch (errCarimbo) {
                console.warn('Aviso: Não foi possível anexar carimbo/assinatura do clube no PDF:', errCarimbo);
            }

            // Gerar bytes e efetuar download
            const pdfBytes = await pdfDoc.save();
            const blob = new Blob([pdfBytes], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Inscricao_FPB_${(atleta.nome || 'Atleta').replace(/\s+/g, '_')}.pdf`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

        } catch (error) {
            console.error('Erro ao gerar PDF da FPB:', error);
            alert('Erro ao gerar ficha oficial da FPB: ' + error.message);
        }
    };

    // Função para exportar PDF Oficial do Exame Médico Desportivo (IPDJ) usando pdf-lib
    window.exportAtletaEMDPDF = async function(atletaArg) {
        try {
            let atleta = null;
            if (typeof atletaArg === 'object' && atletaArg !== null) {
                atleta = atletaArg;
            } else if (typeof atletaArg === 'number' || typeof atletaArg === 'string') {
                atleta = (typeof currentAtletas !== 'undefined' ? currentAtletas.find(a => String(a.id) === String(atletaArg)) : null)
                      || (typeof currentEquipamentos !== 'undefined' ? currentEquipamentos.find(a => String(a.id) === String(atletaArg)) : null)
                      || (typeof filteredEquipamentos !== 'undefined' ? filteredEquipamentos.find(a => String(a.id) === String(atletaArg)) : null);
                if (!atleta) {
                    try { atleta = JSON.parse(atletaArg); } catch(e) {}
                }
            }
            if (!atleta) throw new Error('Atleta não encontrado.');
            
            if (!window.PDFLib) {
                await new Promise((resolve, reject) => {
                    const s = document.createElement('script');
                    s.src = 'js/pdf-lib.min.js';
                    s.onload = resolve;
                    s.onerror = () => {
                        const s2 = document.createElement('script');
                        s2.src = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js';
                        s2.onload = resolve;
                        s2.onerror = () => reject(new Error('Falha ao carregar biblioteca PDF'));
                        document.head.appendChild(s2);
                    };
                    document.head.appendChild(s);
                });
            }

            const { PDFDocument } = window.PDFLib;

            // Carregar o ficheiro PDF oficial do IPDJ
            const response = await fetch('assets/ipdj-exame-medico.pdf');
            if (!response.ok) {
                throw new Error('Não foi possível carregar o ficheiro template assets/ipdj-exame-medico.pdf');
            }
            const existingPdfBytes = await response.arrayBuffer();

            const pdfDoc = await PDFDocument.load(existingPdfBytes);
            const form = pdfDoc.getForm();

            const safeSetText = (fieldName, value) => {
                try {
                    if (value !== undefined && value !== null && value !== '') {
                        const field = form.getTextField(fieldName);
                        field.setText(String(value));
                    }
                } catch (err) {
                    console.warn(`Campo texto não encontrado no PDF EMD: ${fieldName}`, err);
                }
            };

            const safeSelectRadio = (radioName, value) => {
                try {
                    const radio = form.getRadioGroup(radioName);
                    radio.select(value);
                } catch (err) {
                    console.warn(`Radio não encontrado no PDF EMD: ${radioName}`, err);
                }
            };

            // 1. Identificação Geral
            safeSetText('nome', atleta.nome || '');
            safeSetText('cc', atleta.num_doc_id || '');
            safeSetText('nacionalidade', atleta.nacionalidade || 'Portuguesa');
            safeSetText('morada', atleta.morada || '');
            safeSetText('cpostal', atleta.codigo_postal || '');
            safeSetText('localidade', atleta.localidade || 'Valença');
            safeSetText('telemovel', atleta.telefone || atleta.encarregado_telefone || '');
            safeSetText('clube', 'BASKET CLUBE DE VALENÇA');
            safeSetText('modalidade', 'BASQUETEBOL');
            safeSetText('escalao', atleta.escalao || '');

            // Formatação da Data de Nascimento
            if (atleta.data_nascimento) {
                const parts = atleta.data_nascimento.includes('-')
                    ? atleta.data_nascimento.split('-')
                    : atleta.data_nascimento.split('/');
                if (parts.length === 3) {
                    const dnFormatada = parts[0].length === 4
                        ? `${parts[2]}/${parts[1]}/${parts[0]}`
                        : `${parts[0]}/${parts[1]}/${parts[2]}`;
                    safeSetText('datanasc', dnFormatada);
                } else {
                    safeSetText('datanasc', atleta.data_nascimento);
                }
            }

            // Data Atual
            const hoje = new Date();
            const dataHojeFormatada = `${String(hoje.getDate()).padStart(2, '0')}/${String(hoje.getMonth() + 1).padStart(2, '0')}/${hoje.getFullYear()}`;
            safeSetText('data', dataHojeFormatada);

            // 2. Mapeamento das 19 Perguntas EMD
            let emdResp = atleta.emd_respostas || {};
            if (typeof emdResp === 'string') {
                try { emdResp = JSON.parse(emdResp); } catch(e) { emdResp = {}; }
            }
            if (!emdResp || typeof emdResp !== 'object') {
                emdResp = {};
            }
            const anoFieldNames = {
                1: 'ANO1Esteve internado no Hospital ou Clínica',
                2: 'ANO2Foi operado',
                3: 'ANO3Perdas de consciencia Epilepsia',
                4: 'ANO4Teve alguma lesão no desporto',
                5: 'ANO5Hábitos alcoólicos  tabágicos',
                6: 'ANO6Consome narcóticos estimulantesou outras substancias',
                7: 'ANO7Toma regularmente algum medicamento',
                8: 'ANO8Doenças alérgicas',
                9: 'ANO9Asma pneumotorax tuberculoseoutras doenças pulmonares',
                10: 'ANO10Doenças do aparelho digestivo',
                11: 'ANO11Doenças do coração',
                12: 'ANO12Doenças renais',
                13: 'ANO13Doenças ósseas coluna ou articulações',
                14: 'ANO14Diabetes',
                15: 'ANO15Doenças do sangue',
                16: 'ANO16Doenças mentais',
                17: 'ANO17Doenças da pele',
                18: 'ANO18Teve alguma doença aqui não mencionada',
                19: 'ANO19Já fez um exame médico desportivo'
            };

            for (let i = 1; i <= 19; i++) {
                const qKey = 'q' + i;
                const item = emdResp[qKey];
                const isSim = item && item.resposta === 'SIM';
                const radioName = '1.' + i;
                const anoFieldName = anoFieldNames[i];

                if (isSim) {
                    safeSelectRadio(radioName, 'Escolha1');
                    if (item.ano) {
                        safeSetText(anoFieldName, item.ano);
                    }
                } else {
                    safeSelectRadio(radioName, i === 4 ? '2' : '0');
                }
            }

            // 3. Pergunta 20 (Resultado Anterior)
            safeSetText('20Resultado do exame anterior', atleta.emd_resultado_anterior || 'Apto sem restrições');

            // Gerar bytes e efetuar download
            const pdfBytes = await pdfDoc.save();
            const blob = new Blob([pdfBytes], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Exame_Medico_${(atleta.nome || 'Atleta').replace(/\s+/g, '_')}.pdf`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

        } catch (error) {
            console.error('Erro ao gerar PDF do Exame Médico:', error);
            alert('❌ Erro ao gerar PDF do Exame Médico: ' + error.message);
        }
    };

    // Modal Popup de Atleta (Criar / Editar)
    const btnToggleFormAtleta = document.getElementById('btn-toggle-form-atleta');
    const formAtletaContainer = document.getElementById('form-atleta-container');
    const btnCloseModalAtleta = document.getElementById('btn-close-modal-atleta');

    function openAtletaModal() {
        if (formAtletaContainer) {
            formAtletaContainer.classList.remove('hidden');
        }
    }

    function closeAtletaModal() {
        if (formAtletaContainer) {
            formAtletaContainer.classList.add('hidden');
            resetAtletaForm();
        }
    }

    if (btnToggleFormAtleta) {
        btnToggleFormAtleta.addEventListener('click', () => {
            resetAtletaForm();
            formAtletaTitle.textContent = 'Adicionar Novo Atleta';
            btnSaveAtleta.textContent = 'Adicionar Atleta';
            openAtletaModal();
        });
    }

    if (btnCloseModalAtleta) {
        btnCloseModalAtleta.addEventListener('click', closeAtletaModal);
    }

    // Fechar a modal se clicar no fundo escuro
    if (formAtletaContainer) {
        formAtletaContainer.addEventListener('click', (e) => {
            if (e.target === formAtletaContainer) {
                closeAtletaModal();
            }
        });
    }

    window.editAtleta = function(atletaArg) {
        let atleta = null;
        if (typeof atletaArg === 'object' && atletaArg !== null) {
            atleta = atletaArg;
        } else if (typeof atletaArg === 'number' || typeof atletaArg === 'string') {
            atleta = (typeof currentAtletas !== 'undefined' ? currentAtletas.find(a => String(a.id) === String(atletaArg)) : null)
                  || (typeof currentEquipamentos !== 'undefined' ? currentEquipamentos.find(a => String(a.id) === String(atletaArg)) : null)
                  || (typeof filteredEquipamentos !== 'undefined' ? filteredEquipamentos.find(a => String(a.id) === String(atletaArg)) : null);
            if (!atleta) {
                try { atleta = JSON.parse(atletaArg); } catch(e) {}
            }
        }
        if (!atleta) {
            console.error("Atleta não encontrado para edição:", atletaArg);
            return;
        }
        
        editAtletaIdInput.value = atleta.id;
        document.getElementById('atleta-nome').value = atleta.nome || '';
        document.getElementById('atleta-nickname').value = atleta.nickname || '';
        
        // Época
        const selectEpoca = document.getElementById('atleta-epoca');
        if (selectEpoca) {
            const epNorm = (atleta.epoca || '').replace('-', '/');
            selectEpoca.value = epNorm;
            if (!selectEpoca.value && atleta.epoca) {
                for (let i = 0; i < selectEpoca.options.length; i++) {
                    if (selectEpoca.options[i].value.replace('-', '/') === epNorm) {
                        selectEpoca.selectedIndex = i;
                        break;
                    }
                }
            }
        }

        document.getElementById('atleta-funcao').value = atleta.funcao || 'Jogador';

        // Número de Camisola (#) com fallback para primeira opção de equipamento
        const numCamisola = (atleta.numero_camisola !== null && atleta.numero_camisola !== undefined && atleta.numero_camisola !== '')
            ? atleta.numero_camisola
            : (atleta.equipamento_numero_1 || '');
        document.getElementById('atleta-numero').value = numCamisola;
        
        const atletaEscalaoSelect = document.getElementById('atleta-escalao');
        if (atletaEscalaoSelect) {
            atletaEscalaoSelect.value = atleta.escalao || '';
            if (!atletaEscalaoSelect.value && atleta.escalao) {
                const norm = normalizeEscalao(atleta.escalao);
                for (let i = 0; i < atletaEscalaoSelect.options.length; i++) {
                    if (normalizeEscalao(atletaEscalaoSelect.options[i].value) === norm) {
                        atletaEscalaoSelect.selectedIndex = i;
                        break;
                    }
                }
            }
        }

        // Sexo (M / F / Masculino / Feminino)
        const selectSexo = document.getElementById('atleta-sexo');
        if (selectSexo) {
            const sVal = (atleta.sexo || '').toUpperCase();
            if (sVal === 'M' || sVal.startsWith('MASC')) {
                selectSexo.value = 'M';
            } else if (sVal === 'F' || sVal.startsWith('FEM')) {
                selectSexo.value = 'F';
            } else {
                selectSexo.value = atleta.sexo || '';
            }
        }

        document.getElementById('atleta-nascimento').value = atleta.data_nascimento || '';
        document.getElementById('atleta-nacionalidade').value = atleta.nacionalidade || 'Portugal';
        document.getElementById('atleta-licenca').value = atleta.licenca || '';
        if (document.getElementById('atleta-inscrito-fpb')) {
            document.getElementById('atleta-inscrito-fpb').checked = !!atleta.inscrito_fpb;
        }

        if (document.getElementById('atleta-nif')) document.getElementById('atleta-nif').value = atleta.nif || '';
        if (document.getElementById('atleta-email')) document.getElementById('atleta-email').value = atleta.email || '';
        if (document.getElementById('atleta-telefone')) document.getElementById('atleta-telefone').value = atleta.telefone || '';

        if (document.getElementById('atleta-tipo-doc')) document.getElementById('atleta-tipo-doc').value = atleta.tipo_doc_id || 'Cartão Cidadão';
        if (document.getElementById('atleta-num-doc')) document.getElementById('atleta-num-doc').value = atleta.num_doc_id || '';
        if (document.getElementById('atleta-validade-doc')) document.getElementById('atleta-validade-doc').value = atleta.validade_doc_id || '';
        if (document.getElementById('atleta-morada')) document.getElementById('atleta-morada').value = atleta.morada || '';
        if (document.getElementById('atleta-cp')) document.getElementById('atleta-cp').value = atleta.codigo_postal || '';
        if (document.getElementById('atleta-localidade')) document.getElementById('atleta-localidade').value = atleta.localidade || '';
        if (document.getElementById('atleta-pais-nasc')) document.getElementById('atleta-pais-nasc').value = atleta.pais_nascimento || '';

        // Encarregado de Educação
        if (document.getElementById('atleta-encarregado-nome')) document.getElementById('atleta-encarregado-nome').value = atleta.encarregado_nome || '';
        if (document.getElementById('atleta-encarregado-qualidade')) document.getElementById('atleta-encarregado-qualidade').value = atleta.encarregado_qualidade || '';
        
        const encTipoDocSelect = document.getElementById('atleta-encarregado-tipo-doc');
        if (encTipoDocSelect) {
            encTipoDocSelect.value = atleta.encarregado_tipo_doc || 'Cartão Cidadão';
            if (!encTipoDocSelect.value && atleta.encarregado_tipo_doc) {
                const norm = normalizeEscalao(atleta.encarregado_tipo_doc);
                for (let i = 0; i < encTipoDocSelect.options.length; i++) {
                    if (normalizeEscalao(encTipoDocSelect.options[i].value) === norm) {
                        encTipoDocSelect.selectedIndex = i;
                        break;
                    }
                }
            }
        }

        if (document.getElementById('atleta-encarregado-num-doc')) {
            document.getElementById('atleta-encarregado-num-doc').value = atleta.encarregado_num_doc || atleta.encarregado_doc || '';
        }
        if (document.getElementById('atleta-encarregado-validade-doc')) {
            document.getElementById('atleta-encarregado-validade-doc').value = atleta.encarregado_validade_doc || '';
        }
        if (document.getElementById('atleta-encarregado-email')) {
            document.getElementById('atleta-encarregado-email').value = atleta.encarregado_email || '';
        }
        if (document.getElementById('atleta-encarregado-telefone')) {
            document.getElementById('atleta-encarregado-telefone').value = atleta.encarregado_telefone || '';
        }

        // Equipamento
        if (document.getElementById('atleta-equip-tam')) {
            const tCam = String(atleta.equipamento_tamanho || '').trim().toUpperCase() === '14' ? 'XS' : (atleta.equipamento_tamanho || '');
            document.getElementById('atleta-equip-tam').value = tCam;
        }
        if (document.getElementById('atleta-equip-calcao')) {
            const tCalc = String(atleta.equipamento_tamanho_calcao || '').trim().toUpperCase() === '14' ? 'XS' : (atleta.equipamento_tamanho_calcao || '');
            document.getElementById('atleta-equip-calcao').value = tCalc;
        }
        if (document.getElementById('atleta-equip-num1')) document.getElementById('atleta-equip-num1').value = atleta.equipamento_numero_1 || atleta.numero_camisola || '';
        if (document.getElementById('atleta-equip-num2')) document.getElementById('atleta-equip-num2').value = atleta.equipamento_numero_2 || '';
        if (document.getElementById('atleta-equip-nome')) document.getElementById('atleta-equip-nome').value = atleta.equipamento_nome_camisola || atleta.nickname || '';
        
        if (atleta.foto) {
            fotoUrlInput.value = atleta.foto;
            fotoImg.src = atleta.foto;
            fotoPreviewDiv.style.display = 'block';
        } else {
            fotoUrlInput.value = '';
            fotoPreviewDiv.style.display = 'none';
        }
        
        formAtletaTitle.textContent = 'Editar Atleta: ' + atleta.nome;
        btnSaveAtleta.textContent = 'Guardar Alterações';
        
        openAtletaModal();
        if (btnCancelAtleta) btnCancelAtleta.classList.remove('hidden');
        if (atletaMsg) atletaMsg.classList.add('hidden');
        
        if (formAtletaContainer) {
            formAtletaContainer.classList.remove('hidden');
            formAtletaContainer.scrollIntoView({ behavior: 'smooth' });
        }
    };

    window.deleteAtleta = async function(id) {
        if (!confirm('Tem a certeza que deseja apagar este atleta?')) return;

        try {
            const { error } = await supabase.from('atletasbcv').delete().eq('id', id);
            if (error) throw error;
            
            alert('Atleta apagado com sucesso!');
            loadAtletas();
            if (editAtletaIdInput.value === id) {
                resetAtletaForm();
            }
        } catch (error) {
            console.error("Erro ao eliminar atleta:", error);
            alert("Erro ao eliminar atleta: " + error.message);
        }
    };

    if (formAtleta) {
        formAtleta.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const atletaId = editAtletaIdInput.value;
            const isEditMode = !!atletaId;
            
            btnSaveAtleta.textContent = isEditMode ? "A guardar..." : "A adicionar...";
            btnSaveAtleta.disabled = true;
            atletaMsg.classList.add('hidden');

            const numVal = document.getElementById('atleta-numero').value;
            const equipNum1Val = document.getElementById('atleta-equip-num1') ? document.getElementById('atleta-equip-num1').value : null;

            const atletaData = {
                nome: document.getElementById('atleta-nome').value,
                nickname: document.getElementById('atleta-nickname').value || null,
                epoca: document.getElementById('atleta-epoca').value,
                funcao: document.getElementById('atleta-funcao').value,
                numero_camisola: numVal ? parseInt(numVal) : (equipNum1Val ? parseInt(equipNum1Val) : null),
                escalao: document.getElementById('atleta-escalao').value,
                sexo: document.getElementById('atleta-sexo').value,
                data_nascimento: document.getElementById('atleta-nascimento').value || null,
                nacionalidade: document.getElementById('atleta-nacionalidade').value,
                licenca: document.getElementById('atleta-licenca').value,
                inscrito_fpb: document.getElementById('atleta-inscrito-fpb') ? document.getElementById('atleta-inscrito-fpb').checked : false,
                foto: fotoUrlInput.value,

                // Documentos e Residência
                nif: document.getElementById('atleta-nif') ? document.getElementById('atleta-nif').value : null,
                email: document.getElementById('atleta-email') ? document.getElementById('atleta-email').value : null,
                telefone: document.getElementById('atleta-telefone') ? document.getElementById('atleta-telefone').value : null,
                tipo_doc_id: document.getElementById('atleta-tipo-doc') ? document.getElementById('atleta-tipo-doc').value : 'Cartão Cidadão',
                num_doc_id: document.getElementById('atleta-num-doc') ? document.getElementById('atleta-num-doc').value : null,
                validade_doc_id: document.getElementById('atleta-validade-doc') ? (document.getElementById('atleta-validade-doc').value || null) : null,
                morada: document.getElementById('atleta-morada') ? document.getElementById('atleta-morada').value : null,
                codigo_postal: document.getElementById('atleta-cp') ? document.getElementById('atleta-cp').value : null,
                localidade: document.getElementById('atleta-localidade') ? document.getElementById('atleta-localidade').value : null,
                pais_nascimento: document.getElementById('atleta-pais-nasc') ? document.getElementById('atleta-pais-nasc').value : null,

                // Encarregado de Educação
                encarregado_nome: document.getElementById('atleta-encarregado-nome') ? (document.getElementById('atleta-encarregado-nome').value || null) : null,
                encarregado_qualidade: document.getElementById('atleta-encarregado-qualidade') ? (document.getElementById('atleta-encarregado-qualidade').value || null) : null,
                encarregado_tipo_doc: document.getElementById('atleta-encarregado-tipo-doc') ? (document.getElementById('atleta-encarregado-tipo-doc').value || null) : null,
                encarregado_num_doc: document.getElementById('atleta-encarregado-num-doc') ? (document.getElementById('atleta-encarregado-num-doc').value || null) : null,
                encarregado_validade_doc: document.getElementById('atleta-encarregado-validade-doc') ? (document.getElementById('atleta-encarregado-validade-doc').value || null) : null,
                encarregado_email: document.getElementById('atleta-encarregado-email') ? (document.getElementById('atleta-encarregado-email').value || null) : null,
                encarregado_telefone: document.getElementById('atleta-encarregado-telefone') ? (document.getElementById('atleta-encarregado-telefone').value || null) : null,

                // Equipamento
                equipamento_tamanho: document.getElementById('atleta-equip-tam') ? document.getElementById('atleta-equip-tam').value : null,
                equipamento_tamanho_calcao: document.getElementById('atleta-equip-calcao') ? document.getElementById('atleta-equip-calcao').value : null,
                equipamento_numero_1: document.getElementById('atleta-equip-num1') ? document.getElementById('atleta-equip-num1').value : null,
                equipamento_numero_2: document.getElementById('atleta-equip-num2') ? document.getElementById('atleta-equip-num2').value : null,
                equipamento_nome_camisola: document.getElementById('atleta-equip-nome') ? document.getElementById('atleta-equip-nome').value : null
            };

            try {
                // Handle Foto Upload se houver ficheiro
                const fotoFile = fotoFileInput.files[0];
                if (fotoFile) {
                    const fileName = `atleta_${Date.now()}_${fotoFile.name.replace(/\s/g, '_')}`;
                    const { error: uploadError } = await supabase.storage.from('fotos').upload(fileName, fotoFile);
                    
                    if (uploadError) throw uploadError;
                    
                    const { data: publicData } = supabase.storage.from('fotos').getPublicUrl(fileName);
                    atletaData.foto = publicData.publicUrl;
                }

                if (isEditMode) {
                    const { error } = await supabase.from('atletasbcv').update(atletaData).eq('id', atletaId);
                    if (error) throw error;
                    atletaMsg.textContent = "✅ Atleta atualizado com sucesso!";
                } else {
                    const { error } = await supabase.from('atletasbcv').insert([atletaData]);
                    if (error) throw error;
                    atletaMsg.textContent = "✅ Atleta adicionado com sucesso!";
                }

                atletaMsg.style.color = "#4caf50";
                atletaMsg.classList.remove('hidden');
                
                resetAtletaForm();
                if (typeof loadAtletas === 'function') loadAtletas();
                if (typeof loadEquipamentos === 'function') loadEquipamentos();
                
                // Recarregar dados de plantel se modal estiver aberto
                allAtletasClub = [];
                if (currentPlantelEquipa && typeof reloadPlantelData === 'function') {
                    reloadPlantelData();
                }

                setTimeout(() => {
                    closeAtletaModal();
                }, 700);

            } catch (error) {
                console.error("Erro ao guardar atleta:", error);
                // Improve error message if table doesn't exist
                if (error.code === '42P01') {
                     atletaMsg.textContent = "❌ Erro: A tabela 'atletasbcv' não existe no Supabase.";
                } else {
                     atletaMsg.textContent = "❌ Erro: " + error.message;
                }
                atletaMsg.style.color = "#ff5252";
                atletaMsg.classList.remove('hidden');
            } finally {
                btnSaveAtleta.textContent = isEditMode ? "Guardar Alterações" : "Adicionar Atleta";
                btnSaveAtleta.disabled = false;
            }
        });
    }


    // =========================================================================
    // GESTÃO DE NOTÍCIAS DO CLUBE (CRUD COMPLETO NO ADMIN)
    // =========================================================================
    let currentAdminNoticias = [];

    const btnToggleFormNoticia = document.getElementById('btn-toggle-form-noticia');
    const btnRefreshNoticias = document.getElementById('btn-refresh-noticias');
    const containerFormNoticia = document.getElementById('container-form-noticia');
    const btnFecharFormNoticia = document.getElementById('btn-fechar-form-noticia');
    const formNoticiaAdmin = document.getElementById('form-noticia-admin');
    const formNoticiaAdminTitle = document.getElementById('form-noticia-admin-title');
    const adminNoticiaId = document.getElementById('admin-noticia-id');
    const adminNoticiaTitulo = document.getElementById('admin-noticia-titulo');
    const adminNoticiaCategoria = document.getElementById('admin-noticia-categoria');
    const adminNoticiaSubtitulo = document.getElementById('admin-noticia-subtitulo');
    const adminNoticiaData = document.getElementById('admin-noticia-data');
    const adminNoticiaAutor = document.getElementById('admin-noticia-autor');
    const adminNoticiaFile = document.getElementById('admin-noticia-file');
    const adminNoticiaUrl = document.getElementById('admin-noticia-url');
    const adminNoticiaPreviewBox = document.getElementById('admin-noticia-preview-box');
    const adminNoticiaPreviewImg = document.getElementById('admin-noticia-preview-img');
    const adminNoticiaDestaque = document.getElementById('admin-noticia-destaque');
    const adminNoticiaConteudo = document.getElementById('admin-noticia-conteudo');
    const adminNoticiaMsg = document.getElementById('admin-noticia-msg');
    const btnAdminPublicar = document.getElementById('btn-admin-publicar-noticia');
    const btnAdminRascunho = document.getElementById('btn-admin-rascunho-noticia');
    const btnAdminCancelar = document.getElementById('btn-admin-cancelar-noticia');

    const metricNoticiasTotal = document.getElementById('metric-noticias-total');
    const metricNoticiasPub = document.getElementById('metric-noticias-pub');
    const metricNoticiasDraft = document.getElementById('metric-noticias-draft');
    const noticiasTableBody = document.getElementById('noticias-table-body');
    const adminFiltroNoticias = document.getElementById('admin-filtro-noticias');
    const adminFiltroStatusNoticias = document.getElementById('admin-filtro-status-noticias');
    const adminFiltroCatNoticias = document.getElementById('admin-filtro-cat-noticias');

    // Toggle formulário
    if (btnToggleFormNoticia) {
        btnToggleFormNoticia.addEventListener('click', () => {
            resetAdminNoticiaForm();
            if (containerFormNoticia) {
                containerFormNoticia.style.display = 'block';
                containerFormNoticia.scrollIntoView({ behavior: 'smooth' });
            }
        });
    }

    if (btnFecharFormNoticia) {
        btnFecharFormNoticia.addEventListener('click', () => {
            if (containerFormNoticia) containerFormNoticia.style.display = 'none';
        });
    }

    if (btnAdminCancelar) {
        btnAdminCancelar.addEventListener('click', () => {
            if (containerFormNoticia) containerFormNoticia.style.display = 'none';
            resetAdminNoticiaForm();
        });
    }

    if (btnRefreshNoticias) {
        btnRefreshNoticias.addEventListener('click', loadNoticiasAdmin);
    }

    function updateAdminImagePreview(src) {
        if (src && src.trim() !== '') {
            if (adminNoticiaPreviewImg) adminNoticiaPreviewImg.src = src;
            if (adminNoticiaPreviewBox) adminNoticiaPreviewBox.style.display = 'flex';
        } else {
            if (adminNoticiaPreviewImg) adminNoticiaPreviewImg.src = '';
            if (adminNoticiaPreviewBox) adminNoticiaPreviewBox.style.display = 'none';
        }
    }

    if (adminNoticiaUrl) {
        adminNoticiaUrl.addEventListener('input', () => {
            updateAdminImagePreview(adminNoticiaUrl.value);
        });
    }

    if (adminNoticiaFile) {
        adminNoticiaFile.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (ev) => {
                updateAdminImagePreview(ev.target.result);
            };
            reader.readAsDataURL(file);
        });
    }

    async function resolveAdminImageUrl() {
        if (adminNoticiaFile && adminNoticiaFile.files && adminNoticiaFile.files.length > 0) {
            const file = adminNoticiaFile.files[0];
            const fileExt = file.name.split('.').pop();
            const fileName = `noticia_${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
            const filePath = `noticias/${fileName}`;

            try {
                let { error: uploadError } = await supabase.storage.from('noticias').upload(filePath, file);
                if (uploadError) {
                    const { error: galeriaErr } = await supabase.storage.from('galeria').upload(filePath, file);
                    if (galeriaErr) {
                        return adminNoticiaPreviewImg?.src || '';
                    } else {
                        const { data: urlData } = supabase.storage.from('galeria').getPublicUrl(filePath);
                        return urlData.publicUrl;
                    }
                } else {
                    const { data: urlData } = supabase.storage.from('noticias').getPublicUrl(filePath);
                    return urlData.publicUrl;
                }
            } catch (err) {
                return adminNoticiaPreviewImg?.src || '';
            }
        }
        return adminNoticiaUrl?.value.trim() || adminNoticiaPreviewImg?.src || '';
    }

    function resetAdminNoticiaForm() {
        if (formNoticiaAdmin) formNoticiaAdmin.reset();
        if (adminNoticiaId) adminNoticiaId.value = '';
        if (formNoticiaAdminTitle) formNoticiaAdminTitle.textContent = 'Criar Nova Notícia';
        if (adminNoticiaData) adminNoticiaData.value = new Date().toISOString().split('T')[0];
        if (adminNoticiaAutor) adminNoticiaAutor.value = adminNameSpan?.textContent || 'Comunicação BCV';
        if (adminNoticiaMsg) adminNoticiaMsg.style.display = 'none';
        updateAdminImagePreview('');
    }

    async function loadNoticiasAdmin() {
        if (!noticiasTableBody) return;
        noticiasTableBody.innerHTML = '<tr><td colspan="8" style="padding: 15px; text-align: center;">A carregar notícias...</td></tr>';

        try {
            const { data, error } = await supabase
                .from('noticias')
                .select('*')
                .order('data_publicacao', { ascending: false })
                .order('created_at', { ascending: false });

            if (error) {
                if (error.code === '42P01') {
                    noticiasTableBody.innerHTML = '<tr><td colspan="8" style="padding: 20px; text-align: center; color: #dc2626;">A tabela "noticias" ainda não foi criada no Supabase. Execute o script setup_noticias.sql.</td></tr>';
                    return;
                }
                throw error;
            }

            currentAdminNoticias = data || [];
            updateNoticiasMetrics();
            renderNoticiasAdminTable();

        } catch (err) {
            console.error("Erro ao carregar notícias no admin:", err);
            noticiasTableBody.innerHTML = `<tr><td colspan="8" style="padding: 15px; text-align: center; color: red;">Erro: ${err.message}</td></tr>`;
        }
    }

    function updateNoticiasMetrics() {
        const total = currentAdminNoticias.length;
        const pub = currentAdminNoticias.filter(n => n.publicada).length;
        const draft = total - pub;

        if (metricNoticiasTotal) metricNoticiasTotal.textContent = total;
        if (metricNoticiasPub) metricNoticiasPub.textContent = pub;
        if (metricNoticiasDraft) metricNoticiasDraft.textContent = draft;
    }

    function renderNoticiasAdminTable() {
        if (!noticiasTableBody) return;

        const search = (adminFiltroNoticias?.value || '').toLowerCase().trim();
        const statusFiltro = adminFiltroStatusNoticias?.value || 'todos';
        const catFiltro = adminFiltroCatNoticias?.value || 'todas';

        const filtradas = currentAdminNoticias.filter(n => {
            if (statusFiltro === 'publicadas' && !n.publicada) return false;
            if (statusFiltro === 'rascunhos' && n.publicada) return false;
            if (catFiltro !== 'todas' && (n.categoria || '').toLowerCase() !== catFiltro.toLowerCase()) return false;

            if (search) {
                const tit = (n.titulo || '').toLowerCase();
                const aut = (n.autor || '').toLowerCase();
                const cat = (n.categoria || '').toLowerCase();
                return tit.includes(search) || aut.includes(search) || cat.includes(search);
            }
            return true;
        });

        if (filtradas.length === 0) {
            noticiasTableBody.innerHTML = '<tr><td colspan="8" style="padding: 20px; text-align: center; color: var(--text-secondary);">Nenhuma notícia encontrada.</td></tr>';
            return;
        }

        noticiasTableBody.innerHTML = '';
        filtradas.forEach(n => {
            const tr = document.createElement('tr');
            const dataFmt = n.data_publicacao ? new Date(n.data_publicacao).toLocaleDateString('pt-PT') : '-';
            const imgThumb = n.imagem_url 
                ? `<img src="${n.imagem_url}" style="width: 50px; height: 35px; object-fit: cover; border-radius: 4px;" alt="Thumb">` 
                : `<div style="width: 50px; height: 35px; background: #e2e8f0; border-radius: 4px; display: flex; align-items: center; justify-content: center; font-size: 0.9rem;">🏀</div>`;

            const statusHtml = n.publicada 
                ? `<span style="background: rgba(16, 185, 129, 0.12); color: #059669; padding: 3px 8px; border-radius: 4px; font-weight: 700; font-size: 0.75rem;">🟢 Publicada</span>` 
                : `<span style="background: rgba(245, 158, 11, 0.12); color: #d97706; padding: 3px 8px; border-radius: 4px; font-weight: 700; font-size: 0.75rem;">🟡 Rascunho</span>`;

            const destaqueHtml = n.destaque 
                ? `<button class="btn-action" title="Remover Destaque" onclick="window.toggleDestaqueAdmin(${n.id}, false)" style="color: #f59e0b; font-size: 1.1rem;">⭐</button>` 
                : `<button class="btn-action" title="Marcar Destaque" onclick="window.toggleDestaqueAdmin(${n.id}, true)" style="color: #cbd5e1; font-size: 1.1rem;">☆</button>`;

            tr.innerHTML = `
                <td style="padding: 10px; text-align: center;">${imgThumb}</td>
                <td style="padding: 10px;">
                    <strong style="color: var(--text-primary); font-size: 0.92rem;">${n.titulo}</strong>
                    ${n.subtitulo ? `<br><small style="color: var(--text-secondary);">${n.subtitulo}</small>` : ''}
                </td>
                <td style="padding: 10px;"><span style="background: rgba(126, 34, 206, 0.08); color: #7e22ce; font-weight: 600; padding: 2px 7px; border-radius: 4px; font-size: 0.75rem;">${n.categoria || 'Clube'}</span></td>
                <td style="padding: 10px; font-size: 0.85rem;">${n.autor || 'BCV'}</td>
                <td style="padding: 10px; font-size: 0.85rem; white-space: nowrap;">${dataFmt}</td>
                <td style="padding: 10px;">${statusHtml}</td>
                <td style="padding: 10px; text-align: center;">${destaqueHtml}</td>
                <td style="padding: 10px; text-align: center; white-space: nowrap;">
                    ${n.publicada ? `
                        <button class="btn-action" title="Copiar Link para Redes Sociais" onclick="window.copiarLinkNoticiaAdmin(${n.id})" style="background: rgba(126, 34, 206, 0.12); color: #7e22ce; font-weight: 700; margin-right: 3px;">🔗</button>
                        <button class="btn-action" title="Partilhar no WhatsApp" onclick="window.partilharWhatsAppAdmin(${n.id})" style="background: rgba(37, 211, 102, 0.15); color: #15803d; font-weight: 700; margin-right: 3px;">📲</button>
                    ` : ''}
                    <button class="btn-action" title="Editar Notícia" onclick="window.editNoticiaAdmin(${n.id})">✏️</button>
                    <button class="btn-action" title="${n.publicada ? 'Despublicar' : 'Publicar'}" onclick="window.togglePublishAdmin(${n.id}, ${!n.publicada})">${n.publicada ? '⏸️' : '🚀'}</button>
                    <button class="btn-action delete" title="Eliminar Notícia" onclick="window.deleteNoticiaAdmin(${n.id})">🗑️</button>
                </td>
            `;
            noticiasTableBody.appendChild(tr);
        });
    }

    if (adminFiltroNoticias) adminFiltroNoticias.addEventListener('input', renderNoticiasAdminTable);
    if (adminFiltroStatusNoticias) adminFiltroStatusNoticias.addEventListener('change', renderNoticiasAdminTable);
    if (adminFiltroCatNoticias) adminFiltroCatNoticias.addEventListener('change', renderNoticiasAdminTable);

    async function saveNoticiaAdmin(isPublicar) {
        const titulo = adminNoticiaTitulo.value.trim();
        const conteudo = adminNoticiaConteudo.value.trim();

        if (!titulo || !conteudo) {
            alert('Por favor, preencha o Título e o Conteúdo do artigo.');
            return;
        }

        btnAdminPublicar.disabled = true;
        btnAdminRascunho.disabled = true;
        adminNoticiaMsg.style.display = 'block';
        adminNoticiaMsg.style.background = '#f1f5f9';
        adminNoticiaMsg.style.color = '#475569';
        adminNoticiaMsg.textContent = 'A guardar notícia...';

        try {
            const finalImgUrl = await resolveAdminImageUrl();
            const id = adminNoticiaId.value ? Number(adminNoticiaId.value) : null;

            const payload = {
                titulo: titulo,
                subtitulo: adminNoticiaSubtitulo.value.trim() || null,
                categoria: adminNoticiaCategoria.value || 'Clube',
                data_publicacao: adminNoticiaData.value || new Date().toISOString().split('T')[0],
                conteudo: conteudo,
                imagem_url: finalImgUrl || null,
                destaque: adminNoticiaDestaque.checked,
                publicada: isPublicar,
                autor: adminNoticiaAutor.value.trim() || adminNameSpan?.textContent || 'Comunicação BCV',
                updated_at: new Date()
            };

            let err = null;
            if (id) {
                const { error } = await supabase.from('noticias').update(payload).eq('id', id);
                err = error;
            } else {
                const { error } = await supabase.from('noticias').insert([payload]);
                err = error;
            }

            if (err) throw err;

            adminNoticiaMsg.style.background = 'rgba(16, 185, 129, 0.15)';
            adminNoticiaMsg.style.color = '#059669';
            adminNoticiaMsg.textContent = isPublicar ? '✅ Notícia publicada com sucesso no site!' : '✅ Rascunho guardado com sucesso!';

            setTimeout(() => {
                resetAdminNoticiaForm();
                if (containerFormNoticia) containerFormNoticia.style.display = 'none';
                loadNoticiasAdmin();
            }, 1000);

        } catch (error) {
            console.error("Erro ao guardar notícia:", error);
            adminNoticiaMsg.style.background = 'rgba(239, 68, 68, 0.15)';
            adminNoticiaMsg.style.color = '#dc2626';
            adminNoticiaMsg.textContent = '❌ Erro: ' + error.message;
        } finally {
            btnAdminPublicar.disabled = false;
            btnAdminRascunho.disabled = false;
        }
    }

    if (formNoticiaAdmin) {
        formNoticiaAdmin.addEventListener('submit', (e) => {
            e.preventDefault();
            saveNoticiaAdmin(true);
        });
    }

    if (btnAdminRascunho) {
        btnAdminRascunho.addEventListener('click', () => {
            saveNoticiaAdmin(false);
        });
    }

    window.editNoticiaAdmin = function(id) {
        const n = currentAdminNoticias.find(item => item.id === id);
        if (!n) return;

        adminNoticiaId.value = n.id;
        adminNoticiaTitulo.value = n.titulo || '';
        adminNoticiaSubtitulo.value = n.subtitulo || '';
        adminNoticiaCategoria.value = n.categoria || 'Clube';
        adminNoticiaData.value = n.data_publicacao || new Date().toISOString().split('T')[0];
        adminNoticiaUrl.value = n.imagem_url || '';
        adminNoticiaDestaque.checked = !!n.destaque;
        adminNoticiaConteudo.value = n.conteudo || '';
        adminNoticiaAutor.value = n.autor || '';

        updateAdminImagePreview(n.imagem_url || '');

        formNoticiaAdminTitle.textContent = `Editar Notícia #${n.id}`;
        if (containerFormNoticia) {
            containerFormNoticia.style.display = 'block';
            containerFormNoticia.scrollIntoView({ behavior: 'smooth' });
        }
    };

    window.togglePublishAdmin = async function(id, novoEstado) {
        try {
            const { error } = await supabase.from('noticias').update({ publicada: novoEstado, updated_at: new Date() }).eq('id', id);
            if (error) throw error;
            loadNoticiasAdmin();
        } catch (err) {
            alert('Erro ao alterar publicação: ' + err.message);
        }
    };

    window.toggleDestaqueAdmin = async function(id, novoEstado) {
        try {
            const { error } = await supabase.from('noticias').update({ destaque: novoEstado, updated_at: new Date() }).eq('id', id);
            if (error) throw error;
            loadNoticiasAdmin();
        } catch (err) {
            alert('Erro ao alterar destaque: ' + err.message);
        }
    };

    window.deleteNoticiaAdmin = async function(id) {
        if (!confirm('Tem a certeza absoluta de que deseja eliminar esta notícia?')) return;
        try {
            const { error } = await supabase.from('noticias').delete().eq('id', id);
            if (error) throw error;
            loadNoticiasAdmin();
        } catch (err) {
            alert('Erro ao eliminar notícia: ' + err.message);
        }
    };

    window.getNoticiaShareUrlAdmin = function(id) {
        const origin = (window.location.origin && !window.location.origin.startsWith('file:') && !window.location.origin.includes('localhost') && !window.location.origin.includes('127.0.0.1'))
            ? window.location.origin
            : 'https://bcvalenca.pt';
        return `${origin}/noticia.html?id=${id}`;
    };

    window.copiarLinkNoticiaAdmin = function(id) {
        const url = window.getNoticiaShareUrlAdmin(id);
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).then(() => {
                alert("✅ Link da notícia copiado com sucesso!\n\n" + url + "\n\nJá pode colar e partilhar no Facebook, Instagram, WhatsApp, etc.");
            }).catch(() => {
                prompt("Copia o link da notícia para partilhar:", url);
            });
        } else {
            prompt("Copia o link da notícia para partilhar:", url);
        }
    };

    window.partilharWhatsAppAdmin = function(id) {
        const n = currentAdminNoticias.find(item => item.id === id);
        const tit = n ? n.titulo : 'Notícia BCV';
        const url = window.getNoticiaShareUrlAdmin(id);
        const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(tit + ' - Basket Clube de Valença: ' + url)}`;
        window.open(waUrl, '_blank');
    };

    // ==========================================
    // 12. Gestão Manual de Agenda (CRUD)
    // ==========================================
    const formAgenda = document.getElementById('form-agenda');
    const agendaTableBody = document.getElementById('agenda-table-body');
    const agendaMsg = document.getElementById('agenda-form-msg');
    const btnSaveAgenda = document.getElementById('btn-save-agenda');
    const btnCancelAgenda = document.getElementById('btn-cancel-agenda');
    const btnRefreshAgenda = document.getElementById('btn-refresh-agenda');
    const btnSyncFPBAgenda = document.getElementById('btn-sync-fpb-agenda');
    const btnSyncFPBResultados = document.getElementById('btn-sync-fpb-resultados');

    let currentAgendaGames = [];
    let currentResultadosGames = [];
    let currentFPBGames = [];
    let selectedFPBIndices = new Set();

    async function loadAgenda() {
        if (!agendaTableBody) return;
        agendaTableBody.innerHTML = '<tr><td colspan="6" style="padding: 20px; text-align: center;">A carregar jogos...</td></tr>';

        try {
            const [agendaRes, resResultados, configRes] = await Promise.all([
                supabase.from('agenda_bcv').select('*').order('data_jogo', { ascending: true }),
                supabase.from('resultados_bcv').select('*'),
                supabase.from('clube_config').select('dados').eq('chave', 'competicoes').maybeSingle()
            ]);

            const resultados = resResultados?.data || [];
            if (configRes?.data?.dados && Array.isArray(configRes.data.dados)) {
                configRes.data.dados.forEach(c => {
                    if (Array.isArray(c.jogos_serie)) {
                        c.jogos_serie.forEach(j => {
                            if (/valen[cç]a|bcv/i.test(j.equipa_casa || '') || /valen[cç]a|bcv/i.test(j.equipa_fora || '')) {
                                if (j.pontos_casa !== null && j.pontos_fora !== null && !isNaN(Number(j.pontos_casa))) {
                                    resultados.push({
                                        data_jogo: j.data,
                                        equipa_casa: j.equipa_casa,
                                        equipa_fora: j.equipa_fora
                                    });
                                }
                            }
                        });
                    }
                });
            }

            const rawAgenda = agendaRes?.data || [];
            const idsParaApagar = [];
            currentAgendaGames = rawAgenda.filter(a => {
                const jaJogado = resultados.some(r => {
                    if (a.fpb_id && r.fpb_id && String(a.fpb_id) === String(r.fpb_id)) return true;
                    return a.data_jogo === r.data_jogo && 
                        (typeof compararEquipasIguais === 'function' 
                            ? (compararEquipasIguais(a.equipa_casa, r.equipa_casa) && compararEquipasIguais(a.equipa_fora, r.equipa_fora))
                            : (a.equipa_casa === r.equipa_casa && a.equipa_fora === r.equipa_fora));
                });
                if (jaJogado) {
                    idsParaApagar.push(a.id);
                    return false;
                }
                return true;
            });

            if (idsParaApagar.length > 0) {
                idsParaApagar.forEach(id => {
                    supabase.from('agenda_bcv').delete().eq('id', id).then(() => {}).catch(() => {});
                });
            }

            renderAgendaTable();
        } catch (err) {
            console.error("Erro ao carregar agenda:", err);
            agendaTableBody.innerHTML = '<tr><td colspan="6" style="padding: 20px; text-align: center; color: #ff5252;">Erro ao carregar dados.</td></tr>';
        }
    }

    function obterLinkGoogleMapsAdmin(local, customUrl) {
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

    function atualizarBtnTesteMapsAdmin() {
        const btnTeste = document.getElementById('btn-test-agenda-maps');
        if (!btnTeste) return;
        const localVal = document.getElementById('agenda-local')?.value || '';
        const mapsVal = document.getElementById('agenda-local-maps')?.value || '';
        btnTeste.href = obterLinkGoogleMapsAdmin(localVal, mapsVal);
    }

    const inputAgendaLocal = document.getElementById('agenda-local');
    const inputAgendaMaps = document.getElementById('agenda-local-maps');
    if (inputAgendaLocal) inputAgendaLocal.addEventListener('input', atualizarBtnTesteMapsAdmin);
    if (inputAgendaMaps) inputAgendaMaps.addEventListener('input', atualizarBtnTesteMapsAdmin);

    function matchEscalaoJogo(jogo, filtro) {
        if (!filtro) return true;
        const f = filtro.toLowerCase().trim();
        const esc = (jogo.escalao || '').toLowerCase().trim();
        const comp = (jogo.competicao || '').toLowerCase().trim();

        if (f === 'sub 14 masculino' || f === 'sub 14 masc') {
            const isSub14 = esc.includes('sub 14') || esc.includes('sub-14') || comp.includes('sub 14') || comp.includes('sub-14');
            const isMasc = comp.includes('masc') || esc.includes('masc');
            const isFem = comp.includes('fem') || esc.includes('fem');
            return isSub14 && (isMasc || !isFem);
        }
        if (f === 'sub 14 feminino' || f === 'sub 14 fem') {
            const isSub14 = esc.includes('sub 14') || esc.includes('sub-14') || comp.includes('sub 14') || comp.includes('sub-14');
            const isFem = comp.includes('fem') || esc.includes('fem');
            return isSub14 && isFem;
        }
        if (f === 'sub 14' || f === 'sub-14' || f === 'sub 14 (todos)') {
            return esc.includes('sub 14') || esc.includes('sub-14') || comp.includes('sub 14') || comp.includes('sub-14');
        }
        if (f === 'sub 16' || f === 'sub 16 feminino' || f === 'sub-16') {
            return esc.includes('sub 16') || esc.includes('sub-16') || comp.includes('sub 16') || comp.includes('sub-16');
        }
        if (f === 'sub 18' || f === 'sub 18 masculino' || f === 'sub-18') {
            return esc.includes('sub 18') || esc.includes('sub-18') || comp.includes('sub 18') || comp.includes('sub-18');
        }
        if (f === 'seniores' || f === 'seniores masculinos' || f === 'cn2') {
            return esc.includes('sen') || comp.includes('sen') || comp.includes('cn2');
        }
        if (f === 'mini 12') return esc.includes('mini 12') || comp.includes('mini 12');
        if (f === 'mini 10') return esc.includes('mini 10') || comp.includes('mini 10');
        if (f === 'mini 8') return esc.includes('mini 8') || comp.includes('mini 8');
        if (f === 'babybasket' || f === 'baby') return esc.includes('baby') || comp.includes('baby');

        return esc === f || comp.includes(f);
    }

    function formatarBadgeEscalaoJogo(jogo, contexto = 'resultado') {
        if (!jogo) return 'BCV';
        const esc = (jogo.escalao || '').trim();
        const comp = (jogo.competicao || '').toLowerCase();

        if (esc.toLowerCase() === 'sub 14' || esc.toLowerCase() === 'sub-14') {
            if (comp.includes('fem')) {
                return '<span style="font-size:0.8rem; background:rgba(219, 39, 119, 0.12); color:#db2777; padding:3px 8px; border-radius:4px; font-weight:700;">Sub 14 Fem</span>';
            }
            if (comp.includes('masc')) {
                return '<span style="font-size:0.8rem; background:rgba(37, 99, 235, 0.12); color:#2563eb; padding:3px 8px; border-radius:4px; font-weight:700;">Sub 14 Masc</span>';
            }
            return `<span style="font-size:0.8rem; background:rgba(22, 163, 74, 0.12); color:#16a34a; padding:3px 8px; border-radius:4px; font-weight:600;">${esc}</span>`;
        }
        if (esc.toLowerCase().includes('sub 14 fem')) {
            return '<span style="font-size:0.8rem; background:rgba(219, 39, 119, 0.12); color:#db2777; padding:3px 8px; border-radius:4px; font-weight:700;">Sub 14 Fem</span>';
        }
        if (esc.toLowerCase().includes('sub 14 masc')) {
            return '<span style="font-size:0.8rem; background:rgba(37, 99, 235, 0.12); color:#2563eb; padding:3px 8px; border-radius:4px; font-weight:700;">Sub 14 Masc</span>';
        }
        if (esc.toLowerCase() === 'sub 16' || esc.toLowerCase() === 'sub-16' || esc.toLowerCase().includes('sub 16 fem')) {
            return '<span style="font-size:0.8rem; background:rgba(219, 39, 119, 0.12); color:#db2777; padding:3px 8px; border-radius:4px; font-weight:700;">Sub 16 Fem</span>';
        }
        if (esc.toLowerCase() === 'sub 18' || esc.toLowerCase() === 'sub-18' || esc.toLowerCase().includes('sub 18 masc')) {
            return '<span style="font-size:0.8rem; background:rgba(37, 99, 235, 0.12); color:#2563eb; padding:3px 8px; border-radius:4px; font-weight:700;">Sub 18 Masc</span>';
        }
        if (esc.toLowerCase().includes('sen')) {
            return '<span style="font-size:0.8rem; background:rgba(126, 34, 206, 0.12); color:#7e22ce; padding:3px 8px; border-radius:4px; font-weight:700;">Seniores</span>';
        }
        const cor = contexto === 'agenda' ? '#7e22ce' : '#16a34a';
        const bg = contexto === 'agenda' ? 'rgba(126, 34, 206, 0.12)' : 'rgba(22, 163, 74, 0.12)';
        return `<span style="font-size:0.8rem; background:${bg}; color:${cor}; padding:3px 8px; border-radius:4px; font-weight:600;">${esc || 'BCV'}</span>`;
    }

    function renderAgendaTable() {
        if (!agendaTableBody) return;

        const termoBusca = (document.getElementById('filtro-agenda-busca')?.value || '').toLowerCase().trim();
        const filtroEstado = document.getElementById('filtro-agenda-estado')?.value || '';
        const filtroEscalao = document.getElementById('filtro-agenda-escalao')?.value || '';

        let filtrados = currentAgendaGames.filter(jogo => {
            if (filtroEstado === 'sim' && jogo.publicado === false) return false;
            if (filtroEstado === 'nao' && jogo.publicado !== false) return false;
            if (filtroEscalao && !matchEscalaoJogo(jogo, filtroEscalao)) return false;
            if (termoBusca) {
                const matchCasa = (jogo.equipa_casa || '').toLowerCase().includes(termoBusca);
                const matchFora = (jogo.equipa_fora || '').toLowerCase().includes(termoBusca);
                const matchComp = (jogo.competicao || '').toLowerCase().includes(termoBusca);
                const matchLocal = (jogo.local || '').toLowerCase().includes(termoBusca);
                const matchEsc = (jogo.escalao || '').toLowerCase().includes(termoBusca);
                if (!matchCasa && !matchFora && !matchComp && !matchLocal && !matchEsc) return false;
            }
            return true;
        });

        agendaTableBody.innerHTML = '';
        if (filtrados.length === 0) {
            agendaTableBody.innerHTML = '<tr><td colspan="6" style="padding: 20px; text-align: center; color: var(--text-secondary);">Nenhum jogo encontrado com os filtros selecionados.</td></tr>';
            return;
        }

        filtrados.forEach(jogo => {
            const tr = document.createElement('tr');
            tr.style.borderBottom = "1px solid var(--border-color, rgba(255,255,255,0.05))";

            const isPublicado = jogo.publicado !== false;
            const btnVisibilidade = isPublicado
                ? `<button type="button" class="btn-toggle-vis is-sim" onclick="window.toggleVisibilidadeJogo('${jogo.id}', true)" title="Clique para ocultar este jogo do site público">
                       🟢 SIM (Visível)
                   </button>`
                : `<button type="button" class="btn-toggle-vis is-nao" onclick="window.toggleVisibilidadeJogo('${jogo.id}', false)" title="Clique para publicar este jogo no site público">
                       🔴 NÃO (Oculto)
                   </button>`;

            const localNome = (jogo.local || '').trim();
            const linkMaps = obterLinkGoogleMapsAdmin(localNome, jogo.local_maps_url);
            const localHtml = localNome ? `
                <a href="${linkMaps}" target="_blank" rel="noopener noreferrer" style="color: var(--accent-primary); text-decoration: none; font-weight: 600; display: inline-flex; align-items: center; gap: 4px;" title="Abrir localização no Google Maps">
                    <span>📍 ${localNome}</span>
                    <span style="font-size: 0.72rem; opacity: 0.8;">↗</span>
                </a>
            ` : '<span style="color:var(--text-secondary);">--</span>';

            const isTorneio = (typeof window.verificarSeTorneio === 'function')
                ? window.verificarSeTorneio(jogo)
                : (jogo.tipo_evento === 'torneio' || Boolean(jogo.nome_evento) || Boolean(jogo.equipas_participantes) || /m[úu]ltiplas|tourn|torneio|concentra|circuito|festival/i.test(jogo.equipa_casa || '') || /m[úu]ltiplas|tourn|torneio|concentra|circuito|festival/i.test(jogo.equipa_fora || ''));

            let detalhesHtml = '';
            if (isTorneio) {
                const nomeTorneio = (typeof window.extrairTituloTorneio === 'function')
                    ? window.extrairTituloTorneio(jogo)
                    : (jogo.nome_evento || jogo.equipa_casa || 'Torneio / Concentração');
                const equipas = jogo.equipas_participantes || (jogo.equipa_fora !== 'Múltiplas Equipas' ? jogo.equipa_fora : '');
                detalhesHtml = `
                    <div style="display:inline-flex; align-items:center; gap:6px; margin-bottom:4px;">
                        <span style="font-size:0.75rem; background:rgba(22, 163, 74, 0.15); color:#16a34a; padding:2px 8px; border-radius:4px; font-weight:800;">🏆 Torneio</span>
                        <strong style="color:var(--text-primary); font-size:0.95rem;">${escapeHtml(nomeTorneio)}</strong>
                    </div>
                    ${equipas ? `<div style="font-size:0.8rem; color:var(--text-secondary); margin-top:2px;">👥 <strong>Equipas:</strong> ${escapeHtml(equipas)}</div>` : ''}
                `;
            } else {
                detalhesHtml = `
                    <strong>${escapeHtml(jogo.equipa_casa)}</strong> vs <strong>${escapeHtml(jogo.equipa_fora)}</strong>
                    ${jogo.competicao ? `<br><small style="color:var(--text-secondary);">${escapeHtml(jogo.competicao)}</small>` : ''}
                `;
            }

            tr.innerHTML = `
                <td style="padding: 12px; text-align: center; white-space: nowrap;">
                    ${btnVisibilidade}
                </td>
                <td style="padding: 12px;"><strong>${formatDate(jogo.data_jogo)}</strong><br><small style="color:var(--text-secondary);">${jogo.hora_jogo || 'Hora a definir'}</small></td>
                <td style="padding: 12px;">
                    ${detalhesHtml}
                </td>
                <td style="padding: 12px;">${localHtml}</td>
                <td style="padding: 12px;">${formatarBadgeEscalaoJogo(jogo, 'agenda')}</td>
                <td style="padding: 12px; text-align: center; white-space: nowrap;">
                    ${!isTorneio ? `<button class="btn-action" onclick="abrirModalFinalizarJogo('${jogo.id}')" title="Registar Resultado e Finalizar Jogo" style="background: rgba(22, 163, 74, 0.15); color: #16a34a; border: 1px solid rgba(22, 163, 74, 0.3); font-weight: bold; margin-right: 4px; padding: 4px 8px;">🏁 Resultado</button>` : ''}
                    <button class="btn-action edit" onclick="editGame('${jogo.id}')" title="Editar">✏️</button>
                    <button class="btn-action delete" onclick="deleteGame('${jogo.id}')" title="Eliminar">🗑️</button>
                </td>
            `;
            agendaTableBody.appendChild(tr);
        });
    }

    window.toggleVisibilidadeJogo = async (id, currentStatus) => {
        const novoStatus = !currentStatus;
        const jogo = currentAgendaGames.find(g => String(g.id) === String(id));
        if (jogo) jogo.publicado = novoStatus;
        renderAgendaTable();

        try {
            const { error } = await supabase.from('agenda_bcv').update({ publicado: novoStatus }).eq('id', id);
            if (error) {
                if (jogo) jogo.publicado = currentStatus;
                renderAgendaTable();
                if (error.message && (error.message.includes('column') || error.code === '42703')) {
                    alert("Atenção: A coluna 'publicado' ainda não existe na base de dados. Por favor execute o script SQL setup_agenda_publicado.sql no Supabase SQL Editor.");
                } else {
                    alert("Erro ao alterar visibilidade: " + error.message);
                }
            }
        } catch (e) {
            console.error(e);
        }
    };

    // Filtros de pesquisa em tempo real na Agenda
    const filtroAgendaBusca = document.getElementById('filtro-agenda-busca');
    const filtroAgendaEstado = document.getElementById('filtro-agenda-estado');
    const filtroAgendaEscalao = document.getElementById('filtro-agenda-escalao');

    if (filtroAgendaBusca) filtroAgendaBusca.addEventListener('input', renderAgendaTable);
    if (filtroAgendaEstado) filtroAgendaEstado.addEventListener('change', renderAgendaTable);
    if (filtroAgendaEscalao) filtroAgendaEscalao.addEventListener('change', renderAgendaTable);

    // Controlo de Modo de Evento: Jogo Oficial vs Torneio / Concentração
    function alternarTipoEventoAgenda(tipo) {
        const blocoJogo = document.getElementById('bloco-agenda-jogo');
        const blocoTorneio = document.getElementById('bloco-agenda-torneio');
        const labelJogo = document.getElementById('label-tipo-jogo');
        const labelTorneio = document.getElementById('label-tipo-torneio');
        const inputCasa = document.getElementById('agenda-casa');
        const inputFora = document.getElementById('agenda-fora');
        const inputNomeTorneio = document.getElementById('agenda-nome-torneio');

        if (tipo === 'torneio') {
            if (blocoJogo) blocoJogo.style.display = 'none';
            if (blocoTorneio) blocoTorneio.style.display = 'grid';
            if (inputCasa) inputCasa.required = false;
            if (inputFora) inputFora.required = false;
            if (inputNomeTorneio) inputNomeTorneio.required = true;

            if (labelJogo) {
                labelJogo.style.background = 'transparent';
                labelJogo.style.borderColor = 'var(--border-color, #e2e8f0)';
                labelJogo.style.color = 'var(--text-secondary)';
            }
            if (labelTorneio) {
                labelTorneio.style.background = 'rgba(22, 163, 74, 0.15)';
                labelTorneio.style.borderColor = '#16a34a';
                labelTorneio.style.color = '#15803d';
            }
        } else {
            if (blocoJogo) blocoJogo.style.display = 'grid';
            if (blocoTorneio) blocoTorneio.style.display = 'none';
            if (inputCasa) inputCasa.required = true;
            if (inputFora) inputFora.required = true;
            if (inputNomeTorneio) inputNomeTorneio.required = false;

            if (labelJogo) {
                labelJogo.style.background = 'rgba(126, 34, 206, 0.15)';
                labelJogo.style.borderColor = '#7e22ce';
                labelJogo.style.color = '#7e22ce';
            }
            if (labelTorneio) {
                labelTorneio.style.background = 'transparent';
                labelTorneio.style.borderColor = 'var(--border-color, #e2e8f0)';
                labelTorneio.style.color = 'var(--text-secondary)';
            }
        }
    }

    const radioJogo = document.getElementById('tipo-evento-jogo');
    const radioTorneio = document.getElementById('tipo-evento-torneio');
    if (radioJogo) radioJogo.addEventListener('change', () => alternarTipoEventoAgenda('jogo'));
    if (radioTorneio) radioTorneio.addEventListener('change', () => alternarTipoEventoAgenda('torneio'));

    if (formAgenda) {
        formAgenda.addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = document.getElementById('agenda-id').value;
            const publicadoCb = document.getElementById('agenda-publicado');
            const localVal = document.getElementById('agenda-local')?.value?.trim() || '';
            const localMapsVal = document.getElementById('agenda-local-maps')?.value?.trim() || null;
            const isTorneio = document.getElementById('tipo-evento-torneio')?.checked;

            let equipaCasa = '';
            let equipaFora = '';
            let nomeEvento = null;
            let equipasPart = null;

            if (isTorneio) {
                nomeEvento = document.getElementById('agenda-nome-torneio')?.value?.trim() || 'Torneio / Concentração';
                equipasPart = document.getElementById('agenda-equipas-participantes')?.value?.trim() || '';
                equipaCasa = nomeEvento;
                equipaFora = equipasPart || 'Múltiplas Equipas';
            } else {
                equipaCasa = document.getElementById('agenda-casa')?.value?.trim() || '';
                equipaFora = document.getElementById('agenda-fora')?.value?.trim() || '';
            }

            const gameData = {
                tipo_evento: isTorneio ? 'torneio' : 'jogo',
                nome_evento: nomeEvento,
                equipas_participantes: equipasPart,
                equipa_casa: equipaCasa,
                equipa_fora: equipaFora,
                data_jogo: document.getElementById('agenda-data').value,
                hora_jogo: document.getElementById('agenda-hora').value,
                local: localVal,
                local_maps_url: localMapsVal,
                escalao: document.getElementById('agenda-escalao').value,
                publicado: publicadoCb ? publicadoCb.checked : true
            };

            btnSaveAgenda.disabled = true;
            btnSaveAgenda.textContent = "A guardar...";

            try {
                // Função resiliente de gravação com fallback automático se colunas novas ainda não existirem
                async function salvarAgendaResiliente(payload, targetId) {
                    let err;
                    if (targetId) {
                        const { error } = await supabase.from('agenda_bcv').update(payload).eq('id', targetId);
                        err = error;
                    } else {
                        const { error } = await supabase.from('agenda_bcv').insert([payload]);
                        err = error;
                    }

                    if (err && err.message && (err.message.includes('column') || err.code === '42703')) {
                        console.warn("Aviso de schema em agenda_bcv. Aplicando fallback defensivo:", err.message);
                        const fallbackData = { ...payload };
                        delete fallbackData.local_maps_url;
                        delete fallbackData.tipo_evento;
                        delete fallbackData.nome_evento;
                        delete fallbackData.equipas_participantes;

                        if (targetId) {
                            const { error: retryErr } = await supabase.from('agenda_bcv').update(fallbackData).eq('id', targetId);
                            return retryErr;
                        } else {
                            const { error: retryErr } = await supabase.from('agenda_bcv').insert([fallbackData]);
                            return retryErr;
                        }
                    }
                    return err;
                }

                const error = await salvarAgendaResiliente(gameData, id);
                if (error) throw error;

                agendaMsg.textContent = isTorneio ? "✅ Torneio / Concentração guardado com sucesso!" : "✅ Jogo guardado com sucesso!";
                agendaMsg.style.color = "#4caf50";
                agendaMsg.classList.remove('hidden');
                
                resetAgendaForm();
                loadAgenda();
                setTimeout(() => agendaMsg.classList.add('hidden'), 3000);

            } catch (err) {
                console.error("Erro ao guardar na agenda:", err);
                agendaMsg.textContent = "❌ Erro: " + err.message;
                agendaMsg.style.color = "#ff5252";
                agendaMsg.classList.remove('hidden');
            } finally {
                btnSaveAgenda.disabled = false;
                btnSaveAgenda.textContent = id ? "Guardar Alterações" : (isTorneio ? "Guardar Torneio" : "Guardar Jogo");
            }
        });
    }

    function resetAgendaForm() {
        formAgenda.reset();
        document.getElementById('agenda-id').value = '';
        if (radioJogo) radioJogo.checked = true;
        alternarTipoEventoAgenda('jogo');
        if (document.getElementById('agenda-nome-torneio')) {
            document.getElementById('agenda-nome-torneio').value = '';
        }
        if (document.getElementById('agenda-equipas-participantes')) {
            document.getElementById('agenda-equipas-participantes').value = '';
        }
        if (document.getElementById('agenda-local-maps')) {
            document.getElementById('agenda-local-maps').value = '';
        }
        if (document.getElementById('agenda-publicado')) {
            document.getElementById('agenda-publicado').checked = true;
        }
        document.getElementById('form-agenda-title').textContent = "Adicionar Novo Jogo / Evento na Agenda";
        btnSaveAgenda.textContent = "Guardar Jogo";
        btnCancelAgenda.classList.add('hidden');
        atualizarBtnTesteMapsAdmin();
    }

    if (btnCancelAgenda) btnCancelAgenda.addEventListener('click', resetAgendaForm);
    if (btnRefreshAgenda) btnRefreshAgenda.addEventListener('click', loadAgenda);

    // Expor funções globais para botões na tabela
    window.editGame = async (id) => {
        const { data, error } = await supabase.from('agenda_bcv').select('*').eq('id', id).single();
        if (data) {
            document.getElementById('agenda-id').value = data.id;

            const isTorneio = (typeof window.verificarSeTorneio === 'function')
                ? window.verificarSeTorneio(data)
                : (data.tipo_evento === 'torneio' || Boolean(data.nome_evento) || Boolean(data.equipas_participantes) || /m[úu]ltiplas|tourn|torneio|concentra|circuito|festival/i.test(data.equipa_casa || '') || /m[úu]ltiplas|tourn|torneio|concentra|circuito|festival/i.test(data.equipa_fora || ''));

            if (isTorneio) {
                if (radioTorneio) radioTorneio.checked = true;
                alternarTipoEventoAgenda('torneio');
                if (document.getElementById('agenda-nome-torneio')) {
                    const nomeT = (typeof window.extrairTituloTorneio === 'function')
                        ? window.extrairTituloTorneio(data)
                        : (data.nome_evento || data.equipa_casa || '');
                    document.getElementById('agenda-nome-torneio').value = nomeT;
                }
                if (document.getElementById('agenda-equipas-participantes')) {
                    document.getElementById('agenda-equipas-participantes').value = data.equipas_participantes || (data.equipa_fora !== 'Múltiplas Equipas' ? data.equipa_fora : '');
                }
            } else {
                if (radioJogo) radioJogo.checked = true;
                alternarTipoEventoAgenda('jogo');
                document.getElementById('agenda-casa').value = data.equipa_casa || '';
                document.getElementById('agenda-fora').value = data.equipa_fora || '';
            }

            document.getElementById('agenda-data').value = data.data_jogo || '';
            document.getElementById('agenda-hora').value = data.hora_jogo || '';
            document.getElementById('agenda-local').value = data.local || '';
            if (document.getElementById('agenda-local-maps')) {
                document.getElementById('agenda-local-maps').value = data.local_maps_url || '';
            }

            let escVal = data.escalao || '';
            if (escVal.toLowerCase().includes('sub 14') || escVal.toLowerCase().includes('sub-14')) {
                const comp = (data.competicao || '').toLowerCase();
                escVal = comp.includes('fem') ? 'Sub 14 Feminino' : 'Sub 14 Masculino';
            } else if (escVal.toLowerCase() === 'sub 16' || escVal.toLowerCase() === 'sub-16') {
                escVal = 'Sub 16 Feminino';
            } else if (escVal.toLowerCase() === 'sub 18' || escVal.toLowerCase() === 'sub-18') {
                escVal = 'Sub 18 Masculino';
            } else if (escVal.toLowerCase().includes('sen')) {
                escVal = 'Seniores';
            }
            document.getElementById('agenda-escalao').value = escVal;
            if (document.getElementById('agenda-publicado')) {
                document.getElementById('agenda-publicado').checked = (data.publicado !== false);
            }

            atualizarBtnTesteMapsAdmin();
            document.getElementById('form-agenda-title').textContent = isTorneio ? "Editar Torneio / Concentração" : "Editar Jogo";
            btnSaveAgenda.textContent = "Guardar Alterações";
            btnCancelAgenda.classList.remove('hidden');
            formAgenda.scrollIntoView({ behavior: 'smooth' });
        }
    };

    window.deleteGame = async (id) => {
        if (!confirm("Tem a certeza que deseja eliminar este jogo?")) return;
        const { error } = await supabase.from('agenda_bcv').delete().eq('id', id);
        if (error) alert("Erro ao eliminar: " + error.message);
        else loadAgenda();
    };

    // Modal de Finalizar Jogo (Registar Resultado a partir da Agenda)
    const modalFinalizar = document.getElementById('modal-finalizar-jogo');
    const formFinalizar = document.getElementById('form-finalizar-jogo');
    const btnCloseModalFinalizar = document.getElementById('btn-close-modal-finalizar');
    const btnCancelFinalizar = document.getElementById('btn-cancel-finalizar');
    const finalizarMsg = document.getElementById('finalizar-msg');

    window.abrirModalFinalizarJogo = (id) => {
        const jogo = currentAgendaGames.find(g => String(g.id) === String(id));
        if (!jogo) return;

        document.getElementById('finalizar-agenda-id').value = jogo.id;
        document.getElementById('finalizar-fpb-id').value = jogo.fpb_id || '';
        document.getElementById('finalizar-data').value = jogo.data_jogo || '';
        document.getElementById('finalizar-escalao').value = jogo.escalao || 'BCV';
        document.getElementById('finalizar-local').value = jogo.local || '';
        document.getElementById('finalizar-equipa-casa').textContent = jogo.equipa_casa || 'BC Valença';
        document.getElementById('finalizar-equipa-fora').textContent = jogo.equipa_fora || 'Adversário';
        document.getElementById('finalizar-info-escalao-data').textContent = `${formatDate(jogo.data_jogo)} • Escalão: ${jogo.escalao || 'Geral'}`;
        document.getElementById('finalizar-pontos-casa').value = '';
        document.getElementById('finalizar-pontos-fora').value = '';

        finalizarMsg.classList.add('hidden');
        modalFinalizar.classList.remove('hidden');
    };

    function fecharModalFinalizar() {
        if (modalFinalizar) modalFinalizar.classList.add('hidden');
    }

    if (btnCloseModalFinalizar) btnCloseModalFinalizar.addEventListener('click', fecharModalFinalizar);
    if (btnCancelFinalizar) btnCancelFinalizar.addEventListener('click', fecharModalFinalizar);

    if (formFinalizar) {
        formFinalizar.addEventListener('submit', async (e) => {
            e.preventDefault();
            const agendaId = document.getElementById('finalizar-agenda-id').value;
            const fpbId = document.getElementById('finalizar-fpb-id').value || null;
            const dataJogo = document.getElementById('finalizar-data').value;
            const escalao = document.getElementById('finalizar-escalao').value;
            const local = document.getElementById('finalizar-local').value;
            const equipaCasa = document.getElementById('finalizar-equipa-casa').textContent.trim();
            const equipaFora = document.getElementById('finalizar-equipa-fora').textContent.trim();
            const pontosCasa = parseInt(document.getElementById('finalizar-pontos-casa').value, 10);
            const pontosFora = parseInt(document.getElementById('finalizar-pontos-fora').value, 10);

            const submitBtn = document.getElementById('btn-submit-finalizar');
            submitBtn.disabled = true;
            submitBtn.textContent = "A guardar resultado...";

            try {
                // 1. Verificar se já existe em resultados_bcv para evitar duplicados
                const existente = (currentResultadosGames || []).find(r => {
                    if (fpbId && r.fpb_id && String(r.fpb_id) === String(fpbId)) return true;
                    return r.data_jogo === dataJogo &&
                           compararEquipasIguais(r.equipa_casa, equipaCasa) &&
                           compararEquipasIguais(r.equipa_fora, equipaFora);
                });

                let saveError = null;
                if (existente) {
                    const { error: upErr } = await supabase.from('resultados_bcv').update({
                        equipa_casa: equipaCasa,
                        equipa_fora: equipaFora,
                        pontos_casa: pontosCasa,
                        pontos_fora: pontosFora,
                        data_jogo: dataJogo,
                        escalao: escalao,
                        local: local || existente.local,
                        fpb_id: fpbId || existente.fpb_id
                    }).eq('id', existente.id);
                    saveError = upErr;
                } else {
                    const { error: inErr } = await supabase.from('resultados_bcv').insert([{
                        equipa_casa: equipaCasa,
                        equipa_fora: equipaFora,
                        pontos_casa: pontosCasa,
                        pontos_fora: pontosFora,
                        data_jogo: dataJogo,
                        escalao: escalao,
                        local: local,
                        fpb_id: fpbId
                    }]);
                    saveError = inErr;
                }

                if (saveError) throw saveError;

                // 2. Apagar da agenda_bcv
                if (agendaId) {
                    await supabase.from('agenda_bcv').delete().eq('id', agendaId);
                }

                // 3. Sincronizar com a Série se aplicável
                if (window.sincronizarResultadoComQuadroSerie) {
                    await window.sincronizarResultadoComQuadroSerie({
                        equipa_casa: equipaCasa,
                        equipa_fora: equipaFora,
                        pontos_casa: pontosCasa,
                        pontos_fora: pontosFora,
                        data_jogo: dataJogo,
                        escalao: escalao,
                        fpb_id: fpbId
                    });
                }

                finalizarMsg.textContent = "✅ Resultado registado e jogo arquivado com sucesso!";
                finalizarMsg.style.color = "#16a34a";
                finalizarMsg.classList.remove('hidden');

                loadAgenda();
                loadResultados();
                setTimeout(() => {
                    fecharModalFinalizar();
                    finalizarMsg.classList.add('hidden');
                }, 1200);

            } catch (err) {
                console.error("Erro ao finalizar jogo:", err);
                finalizarMsg.textContent = "❌ Erro ao guardar: " + err.message;
                finalizarMsg.style.color = "#ef4444";
                finalizarMsg.classList.remove('hidden');
            } finally {
                submitBtn.disabled = false;
                submitBtn.textContent = "✅ Guardar Resultado";
            }
        });
    }

    // ==========================================
    // 13. Gestão de Resultados (CRUD Completo)
    // ==========================================
    const resultadosTableBody = document.getElementById('resultados-table-body');
    const containerFormResultado = document.getElementById('container-form-resultado');
    const formResultado = document.getElementById('form-resultado');
    const btnToggleFormResultado = document.getElementById('btn-toggle-form-resultado');
    const btnCancelResultado = document.getElementById('btn-cancel-resultado');
    const btnSaveResultado = document.getElementById('btn-save-resultado');
    const resultadoMsg = document.getElementById('resultado-form-msg');

    if (btnToggleFormResultado) {
        btnToggleFormResultado.addEventListener('click', () => {
            const isHidden = containerFormResultado.classList.contains('hidden');
            if (isHidden) {
                containerFormResultado.classList.remove('hidden');
                formResultado.reset();
                document.getElementById('resultado-id').value = '';
                document.getElementById('form-resultado-title').textContent = "Registar Novo Resultado";
                btnSaveResultado.textContent = "Guardar Resultado";
                btnToggleFormResultado.textContent = "✕ Fechar Formulário";
            } else {
                containerFormResultado.classList.add('hidden');
                btnToggleFormResultado.textContent = "➕ Novo Resultado";
            }
        });
    }

    if (btnCancelResultado) {
        btnCancelResultado.addEventListener('click', () => {
            containerFormResultado.classList.add('hidden');
            if (btnToggleFormResultado) btnToggleFormResultado.textContent = "➕ Novo Resultado";
        });
    }

    if (formResultado) {
        formResultado.addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = document.getElementById('resultado-id').value;
            const publicadoCb = document.getElementById('resultado-publicado');
            const resData = {
                equipa_casa: document.getElementById('resultado-casa').value.trim(),
                equipa_fora: document.getElementById('resultado-fora').value.trim(),
                pontos_casa: parseInt(document.getElementById('resultado-pontos-casa').value, 10),
                pontos_fora: parseInt(document.getElementById('resultado-pontos-fora').value, 10),
                data_jogo: document.getElementById('resultado-data').value,
                escalao: document.getElementById('resultado-escalao').value,
                publicado: publicadoCb ? publicadoCb.checked : true
            };

            btnSaveResultado.disabled = true;
            btnSaveResultado.textContent = "A guardar...";

            try {
                let error;
                let targetId = id;
                if (!targetId) {
                    const dup = (currentResultadosGames || []).find(r => {
                        if (!compararEquipasIguais(r.equipa_casa, resData.equipa_casa) ||
                            !compararEquipasIguais(r.equipa_fora, resData.equipa_fora)) return false;
                        if (r.data_jogo !== resData.data_jogo) return false;
                        const escR = `${r.escalao || ''} ${r.competicao || ''}`.toLowerCase();
                        const escNew = `${resData.escalao || ''} ${resData.competicao || ''}`.toLowerCase();
                        const mR = escR.match(/sub\s*(\d+)/);
                        const mNew = escNew.match(/sub\s*(\d+)/);
                        if (mR && mNew && mR[1] !== mNew[1]) return false;
                        if ((escR.includes('fem') && escNew.includes('mas') && !escNew.includes('fem')) ||
                            (escNew.includes('fem') && escR.includes('mas') && !escR.includes('fem'))) return false;
                        return true;
                    });
                    if (dup) targetId = dup.id;
                }
                if (targetId) {
                    const { error: err } = await supabase.from('resultados_bcv').update(resData).eq('id', targetId);
                    error = err;
                } else {
                    const { error: err } = await supabase.from('resultados_bcv').insert([resData]);
                    error = err;
                }

                if (error) throw error;

                // Sincronizar com o Quadro da Série correspondente se aplicável
                if (window.sincronizarResultadoComQuadroSerie) {
                    await window.sincronizarResultadoComQuadroSerie(resData);
                }

                resultadoMsg.textContent = "✅ Resultado guardado com sucesso!";
                resultadoMsg.style.color = "#16a34a";
                resultadoMsg.classList.remove('hidden');

                formResultado.reset();
                if (document.getElementById('resultado-publicado')) {
                    document.getElementById('resultado-publicado').checked = true;
                }
                loadResultados();
                setTimeout(() => {
                    resultadoMsg.classList.add('hidden');
                    containerFormResultado.classList.add('hidden');
                    if (btnToggleFormResultado) btnToggleFormResultado.textContent = "➕ Novo Resultado";
                }, 1500);

            } catch (err) {
                console.error("Erro ao guardar resultado:", err);
                resultadoMsg.textContent = "❌ Erro: " + err.message;
                resultadoMsg.style.color = "#ef4444";
                resultadoMsg.classList.remove('hidden');
            } finally {
                btnSaveResultado.disabled = false;
                btnSaveResultado.textContent = id ? "Guardar Alterações" : "Guardar Resultado";
            }
        });
    }

    async function loadResultados() {
        if (!resultadosTableBody) return;
        if (!currentResultadosGames || currentResultadosGames.length === 0) {
            resultadosTableBody.innerHTML = '<tr><td colspan="6" style="padding: 20px; text-align: center;">A carregar resultados...</td></tr>';
        }

        try {
            const { data, error } = await supabase
                .from('resultados_bcv')
                .select('*')
                .order('data_jogo', { ascending: false });

            if (error) throw error;
            const rawList = data || [];
            const unicos = [];
            const idsDuplicados = [];

            // Ordenar priorizando registos mais completos (com local e fpb_id) antes de deduplicar
            const sortedForDedup = [...rawList].sort((a, b) => {
                if (a.data_jogo !== b.data_jogo) return (b.data_jogo || '').localeCompare(a.data_jogo || '');
                const scoreA = (a.local ? 2 : 0) + (a.fpb_id ? 1 : 0);
                const scoreB = (b.local ? 2 : 0) + (b.fpb_id ? 1 : 0);
                if (scoreB !== scoreA) return scoreB - scoreA;
                return (Number(a.id) || 0) - (Number(b.id) || 0);
            });

            sortedForDedup.forEach(item => {
                const jaExiste = unicos.find(u => {
                    if (item.fpb_id && u.fpb_id && String(item.fpb_id) === String(u.fpb_id)) return true;
                    const mesmoConfronto = compararEquipasIguais(u.equipa_casa, item.equipa_casa) &&
                                           compararEquipasIguais(u.equipa_fora, item.equipa_fora);
                    if (!mesmoConfronto) return false;
                    const escU = `${u.escalao || ''} ${u.competicao || ''}`.toLowerCase();
                    const escI = `${item.escalao || ''} ${item.competicao || ''}`.toLowerCase();
                    const mU = escU.match(/sub\s*(\d+)/);
                    const mI = escI.match(/sub\s*(\d+)/);
                    if (mU && mI && mU[1] !== mI[1]) return false;
                    if ((escU.includes('fem') && escI.includes('mas') && !escI.includes('fem')) ||
                        (escI.includes('fem') && escU.includes('mas') && !escU.includes('fem'))) return false;

                    const mesmaData = (u.data_jogo === item.data_jogo);
                    const mesmosPontos = (Number(u.pontos_casa) === Number(item.pontos_casa) && Number(u.pontos_fora) === Number(item.pontos_fora));
                    return mesmaData || mesmosPontos;
                });

                if (jaExiste) {
                    if (item.id) idsDuplicados.push(item.id);
                } else {
                    unicos.push(item);
                }
            });

            if (idsDuplicados.length > 0) {
                console.log(`[Limpeza Duplicados]: A remover ${idsDuplicados.length} resultado(s) duplicado(s) da base de dados...`);
                supabase.from('resultados_bcv').delete().in('id', idsDuplicados).then(() => {}).catch(err => console.warn("Aviso ao limpar duplicados:", err));
            }

            currentResultadosGames = unicos;
            renderResultadosTable();
        } catch (err) {
            console.error("Erro ao carregar resultados:", err);
            resultadosTableBody.innerHTML = '<tr><td colspan="6" style="padding: 20px; text-align: center; color: #ff5252;">Erro ao carregar resultados.</td></tr>';
        }
    }

    function renderResultadosTable() {
        if (!resultadosTableBody) return;

        const termoBusca = (document.getElementById('filtro-resultado-busca')?.value || '').toLowerCase().trim();
        const filtroEstado = document.getElementById('filtro-resultado-estado')?.value || '';
        const filtroEscalao = document.getElementById('filtro-resultado-escalao')?.value || '';

        let filtrados = currentResultadosGames.filter(jogo => {
            if (filtroEstado === 'sim' && jogo.publicado === false) return false;
            if (filtroEstado === 'nao' && jogo.publicado !== false) return false;
            if (filtroEscalao && !matchEscalaoJogo(jogo, filtroEscalao)) return false;
            if (termoBusca) {
                const matchCasa = (jogo.equipa_casa || '').toLowerCase().includes(termoBusca);
                const matchFora = (jogo.equipa_fora || '').toLowerCase().includes(termoBusca);
                const matchComp = (jogo.competicao || '').toLowerCase().includes(termoBusca);
                const matchEsc = (jogo.escalao || '').toLowerCase().includes(termoBusca);
                if (!matchCasa && !matchFora && !matchComp && !matchEsc) return false;
            }
            return true;
        });

        resultadosTableBody.innerHTML = '';
        if (filtrados.length === 0) {
            resultadosTableBody.innerHTML = '<tr><td colspan="6" style="padding: 20px; text-align: center; color: var(--text-secondary);">Nenhum resultado encontrado com os filtros selecionados.</td></tr>';
            return;
        }

        filtrados.forEach(jogo => {
            const tr = document.createElement('tr');
            tr.style.borderBottom = "1px solid var(--border-color, rgba(255,255,255,0.05))";

            const isPublicado = jogo.publicado !== false;
            const btnVisibilidade = isPublicado
                ? `<button type="button" class="btn-toggle-vis is-sim" onclick="window.toggleVisibilidadeResultado('${jogo.id}', true)" title="Clique para ocultar do site">
                       🟢 SIM (Visível)
                   </button>`
                : `<button type="button" class="btn-toggle-vis is-nao" onclick="window.toggleVisibilidadeResultado('${jogo.id}', false)" title="Clique para publicar no site">
                       🔴 NÃO (Oculto)
                   </button>`;

            tr.innerHTML = `
                <td style="padding: 12px; text-align: center; white-space: nowrap;">
                    ${btnVisibilidade}
                </td>
                <td style="padding: 12px;"><strong>${formatDate(jogo.data_jogo)}</strong></td>
                <td style="padding: 12px;">
                    <strong>${jogo.equipa_casa}</strong> vs <strong>${jogo.equipa_fora}</strong>
                    ${jogo.local ? `<br><small style="color:var(--text-secondary);">${jogo.local}</small>` : ''}
                </td>
                <td style="padding: 12px;"><span style="background:linear-gradient(135deg, #7e22ce, #a855f7); color:#fff; padding:4px 10px; border-radius:6px; font-weight:800; font-size:0.95rem; box-shadow:0 2px 6px rgba(126,34,206,0.3);">${(jogo.pontos_casa !== null && jogo.pontos_casa !== undefined && jogo.pontos_fora !== null && jogo.pontos_fora !== undefined) ? `${jogo.pontos_casa} - ${jogo.pontos_fora}` : 'Adiado / Pendente'}</span></td>
                <td style="padding: 12px;">${formatarBadgeEscalaoJogo(jogo, 'resultado')}</td>
                <td style="padding: 12px; text-align: center; white-space: nowrap;">
                    <button class="btn-action edit" onclick="window.editResultado('${jogo.id}')" title="Editar Resultado" style="margin-right: 4px;">✏️</button>
                    <button class="btn-action delete" onclick="deleteResultado('${jogo.id}')" title="Eliminar Resultado">🗑️</button>
                </td>
            `;
            resultadosTableBody.appendChild(tr);
        });
    }

    window.toggleVisibilidadeResultado = async (id, currentStatus) => {
        const novoStatus = !currentStatus;
        const jogo = currentResultadosGames.find(g => String(g.id) === String(id));
        if (jogo) jogo.publicado = novoStatus;
        renderResultadosTable();

        try {
            const { error } = await supabase.from('resultados_bcv').update({ publicado: novoStatus }).eq('id', id);
            if (error) {
                if (jogo) jogo.publicado = currentStatus;
                renderResultadosTable();
                if (error.message && (error.message.includes('column') || error.code === '42703')) {
                    alert("Atenção: A coluna 'publicado' ainda não existe na base de dados. Por favor execute o script SQL setup_agenda_publicado.sql no Supabase SQL Editor.");
                } else {
                    alert("Erro ao alterar visibilidade: " + error.message);
                }
            }
        } catch (e) {
            console.error(e);
        }
    };

    window.editResultado = async (id) => {
        const jogo = currentResultadosGames.find(g => String(g.id) === String(id));
        if (!jogo) return;
        if (containerFormResultado.classList.contains('hidden')) {
            containerFormResultado.classList.remove('hidden');
        }
        document.getElementById('resultado-id').value = jogo.id;
        document.getElementById('resultado-casa').value = jogo.equipa_casa || '';
        document.getElementById('resultado-fora').value = jogo.equipa_fora || '';
        document.getElementById('resultado-pontos-casa').value = jogo.pontos_casa ?? '';
        document.getElementById('resultado-pontos-fora').value = jogo.pontos_fora ?? '';
        let escVal = jogo.escalao || '';
        if (escVal.toLowerCase().includes('sub 14') || escVal.toLowerCase().includes('sub-14')) {
            const comp = (jogo.competicao || '').toLowerCase();
            escVal = comp.includes('fem') ? 'Sub 14 Feminino' : 'Sub 14 Masculino';
        } else if (escVal.toLowerCase() === 'sub 16' || escVal.toLowerCase() === 'sub-16') {
            escVal = 'Sub 16 Feminino';
        } else if (escVal.toLowerCase() === 'sub 18' || escVal.toLowerCase() === 'sub-18') {
            escVal = 'Sub 18 Masculino';
        } else if (escVal.toLowerCase().includes('sen')) {
            escVal = 'Seniores';
        }
        document.getElementById('resultado-escalao').value = escVal;
        if (document.getElementById('resultado-publicado')) {
            document.getElementById('resultado-publicado').checked = (jogo.publicado !== false);
        }
        document.getElementById('form-resultado-title').textContent = "Editar Resultado";
        btnSaveResultado.textContent = "Guardar Alterações";
        if (btnToggleFormResultado) btnToggleFormResultado.textContent = "✕ Fechar Formulário";
        containerFormResultado.scrollIntoView({ behavior: 'smooth' });
    };

    // Filtros de pesquisa em tempo real nos Resultados
    const filtroResultadoBusca = document.getElementById('filtro-resultado-busca');
    const filtroResultadoEstado = document.getElementById('filtro-resultado-estado');
    const filtroResultadoEscalao = document.getElementById('filtro-resultado-escalao');

    if (filtroResultadoBusca) filtroResultadoBusca.addEventListener('input', renderResultadosTable);
    if (filtroResultadoEstado) filtroResultadoEstado.addEventListener('change', renderResultadosTable);
    if (filtroResultadoEscalao) filtroResultadoEscalao.addEventListener('change', renderResultadosTable);

    window.deleteResultado = async (id) => {
        if (!confirm("Tem a certeza que deseja eliminar este resultado?")) return;
        const jogoAlvo = (currentResultadosGames || []).find(g => String(g.id) === String(id));
        const { error } = await supabase.from('resultados_bcv').delete().eq('id', id);
        if (error) alert("Erro ao eliminar: " + error.message);
        else loadResultados();
        if (error) {
            alert("Erro ao eliminar: " + error.message);
        } else {
            if (jogoAlvo && typeof window.removerResultadoDoQuadroSerie === 'function') {
                await window.removerResultadoDoQuadroSerie(jogoAlvo);
            }
            loadResultados();
        }
    };

    // ==========================================
    // 14. SISTEMA DE SINCRONIZAÇÃO OFICIAL FPB
    // ==========================================
    const modalSyncFPB = document.getElementById('modal-sync-fpb');
    const btnCloseModalSyncFPB = document.getElementById('btn-close-modal-sync-fpb');
    const btnCancelSyncFPB = document.getElementById('btn-cancel-sync-fpb');
    const btnConfirmImportFPB = document.getElementById('btn-confirm-import-fpb');
    const syncLoading = document.getElementById('sync-fpb-loading');
    const syncSummary = document.getElementById('sync-fpb-summary');
    const syncStatusBox = document.getElementById('sync-fpb-status-box');
    const syncJogosList = document.getElementById('sync-fpb-jogos-list');
    const syncSelectAllCb = document.getElementById('sync-select-all-checkbox');
    const syncSelectedCount = document.getElementById('sync-selected-count');
    const syncConfirmCount = document.getElementById('sync-confirm-count');
    const syncFilterTipo = document.getElementById('sync-filter-tipo');
    const syncFilterEscalao = document.getElementById('sync-filter-escalao');
    const btnSyncQuickInvert = document.getElementById('btn-sync-quick-invert');

    function fecharModalSyncFPB() {
        if (modalSyncFPB) modalSyncFPB.classList.add('hidden');
    }

    if (btnCloseModalSyncFPB) btnCloseModalSyncFPB.addEventListener('click', fecharModalSyncFPB);
    if (btnCancelSyncFPB) btnCancelSyncFPB.addEventListener('click', fecharModalSyncFPB);

    // Parser nativo dos dados da FPB para fallback garantido
    function parseFPBHtml(rawHtml) {
        if (!rawHtml) return [];
        const games = [];
        const monthsMap = {
            'JAN': '01', 'FEV': '02', 'MAR': '03', 'ABR': '04', 'MAI': '05', 'JUN': '06',
            'JUL': '07', 'AGO': '08', 'SET': '09', 'OUT': '10', 'NOV': '11', 'DEZ': '12'
        };

        const dayBlocks = rawHtml.split(/<div class="day-wrapper[^"]*">/i);
        for (let i = 1; i < dayBlocks.length; i++) {
            const block = dayBlocks[i];
            const dateMatch = block.match(/<h3 class="date">([\s\S]*?)<\/h3>/i);
            const rawDate = dateMatch ? dateMatch[1].trim() : '';
            let formattedDate = '';

            if (rawDate) {
                const parts = rawDate.split(/\s+/);
                if (parts.length >= 3) {
                    const day = parts[0].padStart(2, '0');
                    const month = monthsMap[parts[1].toUpperCase()] || '01';
                    const year = parts[2];
                    formattedDate = `${year}-${month}-${day}`;
                }
            }

            const gameItems = block.split(/<a href="([^"]*ficha-de-jogo[^"]*)"/i);
            for (let j = 1; j < gameItems.length; j += 2) {
                const gameLink = gameItems[j];
                const gameContent = gameItems[j + 1];

                const internalIdMatch = gameLink.match(/internalID=(\d+)/i);
                const internalId = internalIdMatch ? internalIdMatch[1] : null;

                const team1Match = gameContent.match(/class="team-container align-self-center">[\s\S]*?class="fullName">([^<]+)<\/span>/i);
                const team1 = team1Match ? team1Match[1].trim() : '';
                const logo1Match = gameContent.match(/class="team-container align-self-center">[\s\S]*?<img[^>]+src="([^">]+)"/i);
                const logo1 = logo1Match ? logo1Match[1].trim() : null;

                const team2Match = gameContent.match(/class="team-container right align-self-center">[\s\S]*?class="fullName">([^<]+)<\/span>/i);
                const team2 = team2Match ? team2Match[1].trim() : '';
                const logo2Match = gameContent.match(/class="team-container right align-self-center">[\s\S]*?<img[^>]+src="([^">]+)"/i);
                const logo2 = logo2Match ? logo2Match[1].trim() : null;

                const locMatch = gameContent.match(/<div class="location-wrapper[^"]*">[\s\S]*?<b>([\s\S]*?)<\/b>/i);
                const local = locMatch ? locMatch[1].replace(/\s+/g, ' ').trim() : '';

                const compMatch = gameContent.match(/<div class="competition">[\s\S]*?<span>([\s\S]*?)<\/span>/i);
                let rawComp = compMatch ? compMatch[1].replace(/<[^>]+>/g, '').replace(/<\?[\s\S]*?\?>/g, '').replace(/\s+/g, ' ').trim() : '';

                let escalao = 'BCV';
                if (/Sub\s*14/i.test(rawComp)) {
                    escalao = /Fem/i.test(rawComp) ? 'Sub 14 Feminino' : 'Sub 14 Masculino';
                }
                else if (/Sub\s*16/i.test(rawComp)) escalao = 'Sub 16 Feminino';
                else if (/Sub\s*18/i.test(rawComp)) escalao = 'Sub 18 Masculino';
                else if (/S[eé]nior|CN2|1ª Div|2ª Div|2\.ª Div/i.test(rawComp)) escalao = 'Seniores';
                else if (/Mini\s*12/i.test(rawComp)) escalao = 'Mini 12';
                else if (/Mini\s*10/i.test(rawComp)) escalao = 'Mini 10';
                else if (/Mini\s*8/i.test(rawComp)) escalao = 'Mini 8';
                else if (/Baby/i.test(rawComp)) escalao = 'BabyBasket';

                // Verificar se é resultado com pontos (estrutura oficial .results_wrapper ou na div.hour)
                let isResult = false;
                let pontosCasa = null;
                let pontosFora = null;
                let horaJogo = null;

                const resMatch = gameContent.match(/class="results_wrapper[^"]*"[\s\S]*?class="results_text[^"]*">\s*(\d+)\s*<\/h3>[\s\S]*?class="results_text[^"]*">\s*(\d+)\s*<\/h3>/i);
                if (resMatch) {
                    isResult = true;
                    pontosCasa = parseInt(resMatch[1], 10);
                    pontosFora = parseInt(resMatch[2], 10);
                } else {
                    const hourMatch = gameContent.match(/<div class="hour align-self-center">[\s\S]*?<h3>([\s\S]*?)<\/h3>/i);
                    const rawHour = hourMatch ? hourMatch[1].replace(/<[^>]+>/g, '').trim() : '';
                    const scoreMatch = rawHour.match(/(\d+)\s*[-:]\s*(\d+)/);

                    if (scoreMatch) {
                        isResult = true;
                        pontosCasa = parseInt(scoreMatch[1], 10);
                        pontosFora = parseInt(scoreMatch[2], 10);
                    } else {
                        const hmMatch = rawHour.match(/(\d{1,2})[:Hh](\d{2})/i);
                        if (hmMatch) {
                            horaJogo = `${hmMatch[1].padStart(2, '0')}:${hmMatch[2]}`;
                        } else {
                            horaJogo = rawHour.toLowerCase().includes('definir') ? 'A definir' : (rawHour || null);
                        }
                    }
                }

                games.push({
                    fpb_id: internalId,
                    data_jogo: formattedDate,
                    raw_data: rawDate,
                    equipa_casa: team1,
                    equipa_fora: team2,
                    hora_jogo: horaJogo,
                    is_resultado: isResult,
                    pontos_casa: pontosCasa,
                    pontos_fora: pontosFora,
                    local: local,
                    competicao: rawComp,
                    escalao: escalao,
                    logo_casa: logo1,
                    logo_fora: logo2
                });
            }
        }
        return games;
    }

    function mergeFPBGames(calendarGames, resultGames) {
        const map = new Map();

        function getKey(g) {
            if (g.fpb_id) return 'id_' + g.fpb_id;
            const c = (g.equipa_casa || '').trim().toLowerCase();
            const f = (g.equipa_fora || '').trim().toLowerCase();
            return `${g.data_jogo}_${c}_${f}`;
        }

        // 1. Inserir todos os jogos de calendário (têm a hora oficial marcada pela FPB)
        for (const g of (calendarGames || [])) {
            map.set(getKey(g), { ...g });
        }

        // 2. Mesclar jogos de resultados sem apagar as horas ou detalhes do calendário
        for (const g of (resultGames || [])) {
            const key = getKey(g);
            const existing = map.get(key);
            const hasValidScore = g.pontos_casa !== null && g.pontos_casa !== undefined && g.pontos_fora !== null && g.pontos_fora !== undefined;

            if (existing) {
                // Preservar hora oficial: a página de resultados não lista hora para jogos futuros ou decorridos sem placar
                const horaFinal = (g.hora_jogo && g.hora_jogo !== 'A definir') 
                    ? g.hora_jogo 
                    : (existing.hora_jogo || g.hora_jogo || null);

                const localFinal = (g.local && g.local.trim()) ? g.local : (existing.local || '');
                const competicaoFinal = (g.competicao && g.competicao.trim()) ? g.competicao : (existing.competicao || '');
                const escalaoFinal = (g.escalao && g.escalao !== 'BCV') ? g.escalao : (existing.escalao || g.escalao || 'BCV');
                const logoCasaFinal = g.logo_casa || existing.logo_casa || null;
                const logoForaFinal = g.logo_fora || existing.logo_fora || null;

                map.set(key, {
                    ...existing,
                    ...g,
                    hora_jogo: horaFinal,
                    local: localFinal,
                    competicao: competicaoFinal,
                    escalao: escalaoFinal,
                    logo_casa: logoCasaFinal,
                    logo_fora: logoForaFinal,
                    is_resultado: hasValidScore ? true : existing.is_resultado,
                    pontos_casa: hasValidScore ? g.pontos_casa : existing.pontos_casa,
                    pontos_fora: hasValidScore ? g.pontos_fora : existing.pontos_fora
                });
            } else {
                map.set(key, {
                    ...g,
                    is_resultado: hasValidScore
                });
            }
        }

        return Array.from(map.values());
    }

    async function fetchFPBHtmlViaProxies(targetUrl) {
        const proxyConfigs = [
            {
                url: `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`,
                extract: async (r) => await r.text()
            },
            {
                url: `https://api.allorigins.win/get?url=${encodeURIComponent(targetUrl)}`,
                extract: async (r) => {
                    const j = await r.json();
                    return j?.contents || '';
                }
            }
        ];

        for (const proxy of proxyConfigs) {
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 12000);
                const res = await fetch(proxy.url, { signal: controller.signal });
                clearTimeout(timeoutId);
                if (res.ok) {
                    const html = await proxy.extract(res);
                    if (html && (html.includes('day-wrapper') || html.includes('ficha-de-jogo') || html.includes('results_wrapper'))) {
                        return html;
                    }
                }
            } catch (eProxy) {
                console.warn(`Proxy ${proxy.url} falhou:`, eProxy);
            }
        }
        return null;
    }

    async function abrirModalSyncFPB(tipoOrigem = 'todos') {
        const modal = document.getElementById('modal-sync-fpb');
        const loading = document.getElementById('sync-fpb-loading');
        const summary = document.getElementById('sync-fpb-summary');
        const statusBox = document.getElementById('sync-fpb-status-box');

        if (!modal) {
            console.error("modal-sync-fpb não encontrado no DOM");
            alert("Aviso: Janela de sincronização FPB não encontrada no ecrã.");
            return;
        }
        modal.classList.remove('hidden');
        if (loading) loading.style.display = 'block';
        if (summary) summary.style.display = 'none';
        if (statusBox) statusBox.style.display = 'none';
        currentFPBGames = [];

        try {
            let jogos = [];

            // 1. Tentar Endpoint da Cloudflare Pages (/api/sync-fpb)
            try {
                const cfRes = await fetch(`/api/sync-fpb?preview=true&tipo=${encodeURIComponent(tipoOrigem)}`);
                if (cfRes.ok) {
                    const data = await cfRes.json();
                    if (data && data.success && Array.isArray(data.jogos) && data.jogos.length > 0) {
                        jogos = data.jogos;
                    }
                }
            } catch (eCf) {
                console.warn("Endpoint Cloudflare /api/sync-fpb indisponível, tentando Edge Function...", eCf);
            }

            // 2. Tentar Edge Function Supabase
            if (jogos.length === 0) {
                try {
                    const edgeRes = await fetch(`${SUPABASE_URL}/functions/v1/sync-fpb?preview=true&tipo=${encodeURIComponent(tipoOrigem)}`, {
                        headers: {
                            'apikey': SUPABASE_ANON_KEY,
                            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
                        }
                    });
                    if (edgeRes.ok) {
                        const data = await edgeRes.json();
                        if (data && data.jogos && data.jogos.length > 0) {
                            jogos = data.jogos;
                        }
                    }
                } catch (eEdge) {
                    console.warn("Edge Function sync-fpb indisponível, a tentar proxies diretos...", eEdge);
                }
            }

            // 3. Fallback: Proxies CORS com URLs canónicas oficiais da FPB (Agenda e/ou Resultados)
            if (jogos.length === 0) {
                let calHtml = null;
                let resHtml = null;

                if (tipoOrigem === 'agenda') {
                    calHtml = await fetchFPBHtmlViaProxies('https://www.fpb.pt/calendario/clube_656/');
                } else if (tipoOrigem === 'resultados') {
                    resHtml = await fetchFPBHtmlViaProxies('https://www.fpb.pt/resultados/clube_656/');
                } else {
                    [calHtml, resHtml] = await Promise.all([
                        fetchFPBHtmlViaProxies('https://www.fpb.pt/calendario/clube_656/'),
                        fetchFPBHtmlViaProxies('https://www.fpb.pt/resultados/clube_656/')
                    ]);
                }

                const calGames = calHtml ? parseFPBHtml(calHtml) : [];
                const resGames = resHtml ? parseFPBHtml(resHtml) : [];
                jogos = mergeFPBGames(calGames, resGames);
            }

            if (!jogos || jogos.length === 0) {
                throw new Error("Não foi possível aceder aos dados da FPB nem pelos serviços do servidor nem pelos proxies auxiliares. Por favor tente novamente dentro de momentos.");
            }

            currentFPBGames = jogos;

            // Renderizar Resumo dos contadores gerais
            const agendados = jogos.filter(j => !j.is_resultado);
            const resultados = jogos.filter(j => j.is_resultado);

            document.getElementById('sync-count-total').textContent = jogos.length;
            document.getElementById('sync-count-agenda').textContent = agendados.length;
            document.getElementById('sync-count-resultados').textContent = resultados.length;

            // Popular filtro de escalões dinamicamente
            if (syncFilterEscalao) {
                syncFilterEscalao.innerHTML = '<option value="todos">Todos os Escalões</option>';
                const escaloesUnicos = [...new Set(jogos.map(j => j.escalao).filter(Boolean))].sort();
                escaloesUnicos.forEach(esc => {
                    const opt = document.createElement('option');
                    opt.value = esc;
                    opt.textContent = esc;
                    syncFilterEscalao.appendChild(opt);
                });
            }

            // Configurar filtro inicial baseado na origem do clique
            if (syncFilterTipo) {
                if (tipoOrigem === 'agenda') syncFilterTipo.value = 'agenda';
                else if (tipoOrigem === 'resultados') syncFilterTipo.value = 'resultados';
                else syncFilterTipo.value = 'todos';
            }

            // Seleção inicial: pre-selecionar os jogos relevantes à origem
            selectedFPBIndices.clear();
            jogos.forEach((j, idx) => {
                if (tipoOrigem === 'agenda') {
                    if (!j.is_resultado) selectedFPBIndices.add(idx);
                } else if (tipoOrigem === 'resultados') {
                    if (j.is_resultado) selectedFPBIndices.add(idx);
                } else {
                    selectedFPBIndices.add(idx);
                }
            });

            renderSyncJogosList();

            if (loading) loading.style.display = 'none';
            if (summary) summary.style.display = 'block';

        } catch (err) {
            console.error("Erro na sincronização FPB:", err);
            const loading = document.getElementById('sync-fpb-loading');
            const statusBox = document.getElementById('sync-fpb-status-box');
            if (loading) loading.style.display = 'none';
            if (statusBox) {
                statusBox.style.display = 'block';
                statusBox.style.background = '#fef2f2';
                statusBox.style.color = '#b91c1c';
                statusBox.style.border = '1px solid #fecaca';
                statusBox.innerHTML = `<strong>Falha ao sincronizar com a FPB:</strong><br>${err.message}`;
            } else {
                alert("Falha ao sincronizar com a FPB: " + err.message);
            }
        }
    }
    window.abrirModalSyncFPB = abrirModalSyncFPB;
    window.fecharModalSyncFPB = function() {
        const modal = document.getElementById('modal-sync-fpb');
        if (modal) modal.classList.add('hidden');
    };

    // Verificar se o jogo já existe na base de dados (agenda ou resultados)
    function isJogoInDb(jogo) {
        if (!jogo) return false;
        if (jogo.is_resultado) {
            return currentResultadosGames.some(r => 
                (jogo.fpb_id && r.fpb_id && r.fpb_id === jogo.fpb_id) ||
                (r.data_jogo === jogo.data_jogo && 
                 r.equipa_casa && jogo.equipa_casa && r.equipa_casa.trim().toLowerCase() === jogo.equipa_casa.trim().toLowerCase() && 
                 r.equipa_fora && jogo.equipa_fora && r.equipa_fora.trim().toLowerCase() === jogo.equipa_fora.trim().toLowerCase())
            );
        } else {
            return currentAgendaGames.some(a => 
                (jogo.fpb_id && a.fpb_id && a.fpb_id === jogo.fpb_id) ||
                (a.data_jogo === jogo.data_jogo && 
                 a.equipa_casa && jogo.equipa_casa && a.equipa_casa.trim().toLowerCase() === jogo.equipa_casa.trim().toLowerCase() && 
                 a.equipa_fora && jogo.equipa_fora && a.equipa_fora.trim().toLowerCase() === jogo.equipa_fora.trim().toLowerCase())
            );
        }
    }

    // Atualizar contadores e estado do botão de confirmação e checkbox principal
    function updateSyncCounters(visibleFiltered) {
        const totalSelected = selectedFPBIndices.size;
        if (syncSelectedCount) syncSelectedCount.textContent = totalSelected;
        if (syncConfirmCount) syncConfirmCount.textContent = totalSelected;

        if (btnConfirmImportFPB) {
            btnConfirmImportFPB.disabled = (totalSelected === 0);
            btnConfirmImportFPB.style.opacity = totalSelected === 0 ? '0.5' : '1';
            btnConfirmImportFPB.style.cursor = totalSelected === 0 ? 'not-allowed' : 'pointer';
            btnConfirmImportFPB.textContent = `📥 Publicar Selecionados (${totalSelected})`;
        }

        if (syncSelectAllCb && visibleFiltered && visibleFiltered.length > 0) {
            const allVisibleSelected = visibleFiltered.every(({ originalIndex }) => selectedFPBIndices.has(originalIndex));
            const someVisibleSelected = visibleFiltered.some(({ originalIndex }) => selectedFPBIndices.has(originalIndex));
            syncSelectAllCb.checked = allVisibleSelected;
            syncSelectAllCb.indeterminate = !allVisibleSelected && someVisibleSelected;
        } else if (syncSelectAllCb) {
            syncSelectAllCb.checked = false;
            syncSelectAllCb.indeterminate = false;
        }
    }

    // Renderizar a lista de jogos com seleção por checkbox
    function renderSyncJogosList() {
        if (!syncJogosList) return;
        syncJogosList.innerHTML = '';

        const filterTipo = syncFilterTipo ? syncFilterTipo.value : 'todos';
        const filterEscalao = syncFilterEscalao ? syncFilterEscalao.value : 'todos';

        const filtered = [];
        currentFPBGames.forEach((jogo, idx) => {
            if (filterTipo === 'agenda' && jogo.is_resultado) return;
            if (filterTipo === 'resultados' && !jogo.is_resultado) return;
            if (filterEscalao !== 'todos' && jogo.escalao !== filterEscalao) return;
            filtered.push({ jogo, originalIndex: idx });
        });

        if (filtered.length === 0) {
            syncJogosList.innerHTML = `
                <div style="padding: 30px 15px; text-align: center; color: var(--text-secondary);">
                    <div style="font-size: 1.5rem; margin-bottom: 6px;">🔍</div>
                    <p style="margin: 0; font-size: 0.9rem;">Nenhum jogo encontrado para os filtros selecionados.</p>
                </div>
            `;
            updateSyncCounters(filtered);
            return;
        }

        filtered.forEach(({ jogo, originalIndex }) => {
            const isSelected = selectedFPBIndices.has(originalIndex);
            const inDb = isJogoInDb(jogo);

            const card = document.createElement('div');
            card.className = 'sync-game-card';
            card.style.cssText = `
                display: flex;
                align-items: center;
                gap: 12px;
                padding: 10px 14px;
                border-radius: 8px;
                background: ${isSelected ? '#fbf8ff' : '#f8fafc'};
                border: 1.5px solid ${isSelected ? '#9333ea' : 'var(--border-color)'};
                box-shadow: ${isSelected ? '0 2px 8px rgba(147, 51, 234, 0.12)' : 'none'};
                cursor: pointer;
                transition: all 0.15s ease;
                user-select: none;
            `;

            const hasScore = jogo.is_resultado && jogo.pontos_casa !== null && jogo.pontos_casa !== undefined && jogo.pontos_fora !== null && jogo.pontos_fora !== undefined;
            const badgeStatus = hasScore 
                ? `<span style="background: rgba(22, 163, 74, 0.15); color: #16a34a; font-weight: 700; font-size: 0.75rem; padding: 2px 8px; border-radius: 4px;">🏆 ${jogo.pontos_casa} - ${jogo.pontos_fora}</span>`
                : `<span style="background: rgba(37, 99, 235, 0.12); color: #2563eb; font-weight: 700; font-size: 0.75rem; padding: 2px 8px; border-radius: 4px;">📅 ${jogo.hora_jogo || (jogo.is_resultado ? 'Sem pontuação' : 'A definir')}</span>`;

            const badgeDb = inDb 
                ? `<span style="font-size: 0.72rem; background: #e0f2fe; color: #0284c7; padding: 1px 6px; border-radius: 4px; font-weight: 600;" title="Este jogo já está registado na base de dados">✓ Já no site</span>`
                : `<span style="font-size: 0.72rem; background: #fef08a; color: #854d0e; padding: 1px 6px; border-radius: 4px; font-weight: 600;" title="Novo jogo ainda não importado">⭐ Novo</span>`;

            card.innerHTML = `
                <input type="checkbox" class="sync-item-cb" data-index="${originalIndex}" ${isSelected ? 'checked' : ''} style="width: 20px; height: 20px; accent-color: #7e22ce; cursor: pointer; flex-shrink: 0;">
                <div style="flex: 1; min-width: 180px;">
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 3px; flex-wrap: wrap;">
                        ${badgeStatus}
                        <strong style="font-size: 0.9rem; color: var(--text-primary);">${jogo.equipa_casa} vs ${jogo.equipa_fora}</strong>
                        <span style="font-size: 0.75rem; background: rgba(126, 34, 206, 0.1); color: #7e22ce; padding: 1px 6px; border-radius: 4px; font-weight: 600;">${jogo.escalao}</span>
                        ${badgeDb}
                    </div>
                    <div style="font-size: 0.77rem; color: var(--text-secondary); display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                        <span>📍 ${jogo.local || 'Pavilhão'}</span>
                        <span>•</span>
                        <span>🏆 ${jogo.competicao || 'Competição Oficial FPB'}</span>
                    </div>
                </div>
                <div style="text-align: right; white-space: nowrap;">
                    <div style="font-weight: 700; font-size: 0.88rem; color: var(--text-primary);">${formatDate(jogo.data_jogo)}</div>
                    <div style="font-size: 0.74rem; color: var(--text-secondary);">${hasScore ? 'Terminado' : (jogo.hora_jogo || 'Hora a definir')}</div>
                </div>
            `;

            const cb = card.querySelector('.sync-item-cb');
            card.addEventListener('click', (e) => {
                if (e.target !== cb) {
                    cb.checked = !cb.checked;
                }
                if (cb.checked) {
                    selectedFPBIndices.add(originalIndex);
                    card.style.background = '#fbf8ff';
                    card.style.borderColor = '#9333ea';
                    card.style.boxShadow = '0 2px 8px rgba(147, 51, 234, 0.12)';
                } else {
                    selectedFPBIndices.delete(originalIndex);
                    card.style.background = '#f8fafc';
                    card.style.borderColor = 'var(--border-color)';
                    card.style.boxShadow = 'none';
                }
                updateSyncCounters(filtered);
            });

            syncJogosList.appendChild(card);
        });

        updateSyncCounters(filtered);
    }

    // Controlos da barra de seleção
    if (syncSelectAllCb) {
        syncSelectAllCb.addEventListener('change', () => {
            const filterTipo = syncFilterTipo ? syncFilterTipo.value : 'todos';
            const filterEscalao = syncFilterEscalao ? syncFilterEscalao.value : 'todos';

            currentFPBGames.forEach((jogo, idx) => {
                if (filterTipo === 'agenda' && jogo.is_resultado) return;
                if (filterTipo === 'resultados' && !jogo.is_resultado) return;
                if (filterEscalao !== 'todos' && jogo.escalao !== filterEscalao) return;

                if (syncSelectAllCb.checked) {
                    selectedFPBIndices.add(idx);
                } else {
                    selectedFPBIndices.delete(idx);
                }
            });
            renderSyncJogosList();
        });
    }

    if (btnSyncQuickInvert) {
        btnSyncQuickInvert.addEventListener('click', () => {
            const filterTipo = syncFilterTipo ? syncFilterTipo.value : 'todos';
            const filterEscalao = syncFilterEscalao ? syncFilterEscalao.value : 'todos';

            currentFPBGames.forEach((jogo, idx) => {
                if (filterTipo === 'agenda' && jogo.is_resultado) return;
                if (filterTipo === 'resultados' && !jogo.is_resultado) return;
                if (filterEscalao !== 'todos' && jogo.escalao !== filterEscalao) return;

                if (selectedFPBIndices.has(idx)) {
                    selectedFPBIndices.delete(idx);
                } else {
                    selectedFPBIndices.add(idx);
                }
            });
            renderSyncJogosList();
        });
    }

    if (syncFilterTipo) syncFilterTipo.addEventListener('change', renderSyncJogosList);
    if (syncFilterEscalao) syncFilterEscalao.addEventListener('change', renderSyncJogosList);

    if (btnSyncFPBAgenda) btnSyncFPBAgenda.addEventListener('click', () => abrirModalSyncFPB('agenda'));
    if (btnSyncFPBResultados) btnSyncFPBResultados.addEventListener('click', () => abrirModalSyncFPB('resultados'));
    window.abrirModalSyncFPB = abrirModalSyncFPB;

    // Confirmar e Executar Importação dos Jogos Selecionados
    if (btnConfirmImportFPB) {
        btnConfirmImportFPB.addEventListener('click', async () => {
            if (!currentFPBGames || currentFPBGames.length === 0) return;

            const jogosParaImportar = currentFPBGames.filter((_, idx) => selectedFPBIndices.has(idx));
            if (!jogosParaImportar || jogosParaImportar.length === 0) {
                alert("Por favor selecione pelo menos um jogo para publicar no site.");
                return;
            }

            btnConfirmImportFPB.disabled = true;
            btnConfirmImportFPB.textContent = `A publicar ${jogosParaImportar.length} jogos...`;

            try {
                // 1. Tentar executar via RPC sincronizar_jogos_fpb
                let rpcSucesso = false;
                try {
                    const { data, error } = await supabase.rpc('sincronizar_jogos_fpb', {
                        jogos_payload: jogosParaImportar
                    });
                    if (!error && data) {
                        rpcSucesso = true;
                    }
                } catch (eRpc) {
                    console.warn("RPC indisponível, a executar upsert manual de fallback...", eRpc);
                }

                // 2. Se a RPC não estiver configurada no Supabase, executa sincronização manual resiliente
                if (!rpcSucesso) {
                    for (const jogo of jogosParaImportar) {
                        try {
                            if (jogo.is_resultado) {
                                // Verificar se jogo já existe em resultados
                                let query = supabase.from('resultados_bcv').select('id');
                                if (jogo.fpb_id) {
                                    query = query.eq('fpb_id', jogo.fpb_id);
                                } else {
                                    query = query.eq('data_jogo', jogo.data_jogo).ilike('equipa_casa', jogo.equipa_casa).ilike('equipa_fora', jogo.equipa_fora);
                                }
                                const { data: existRes } = await query.limit(1);

                                const resData = {
                                    data_jogo: jogo.data_jogo,
                                    equipa_casa: jogo.equipa_casa,
                                    equipa_fora: jogo.equipa_fora,
                                    pontos_casa: jogo.pontos_casa,
                                    pontos_fora: jogo.pontos_fora,
                                    escalao: jogo.escalao,
                                    local: jogo.local,
                                    competicao: jogo.competicao,
                                    fpb_id: jogo.fpb_id,
                                    logo_casa: jogo.logo_casa || null,
                                    logo_fora: jogo.logo_fora || null,
                                    publicado: true
                                };

                                if (existRes && existRes.length > 0) {
                                    const { error: upErr } = await supabase.from('resultados_bcv').update(resData).eq('id', existRes[0].id);
                                    if (upErr && upErr.message && upErr.message.includes('logo_')) {
                                        delete resData.logo_casa;
                                        delete resData.logo_fora;
                                        await supabase.from('resultados_bcv').update(resData).eq('id', existRes[0].id);
                                    }
                                } else {
                                    const { error: inErr } = await supabase.from('resultados_bcv').insert(resData);
                                    if (inErr && inErr.message && inErr.message.includes('logo_')) {
                                        delete resData.logo_casa;
                                        delete resData.logo_fora;
                                        await supabase.from('resultados_bcv').insert(resData);
                                    }
                                }

                                // Remover da agenda se ainda constava como jogo futuro
                                let delQuery = supabase.from('agenda_bcv').delete();
                                if (jogo.fpb_id) {
                                    delQuery = delQuery.eq('fpb_id', jogo.fpb_id);
                                } else {
                                    delQuery = delQuery.eq('data_jogo', jogo.data_jogo).ilike('equipa_casa', jogo.equipa_casa).ilike('equipa_fora', jogo.equipa_fora);
                                }
                                await delQuery;

                            } else {
                                // Verificar se jogo já existe na agenda
                                let query = supabase.from('agenda_bcv').select('id');
                                if (jogo.fpb_id) {
                                    query = query.eq('fpb_id', jogo.fpb_id);
                                } else {
                                    query = query.eq('data_jogo', jogo.data_jogo).ilike('equipa_casa', jogo.equipa_casa).ilike('equipa_fora', jogo.equipa_fora);
                                }
                                const { data: existAg } = await query.limit(1);

                                const agData = {
                                    data_jogo: jogo.data_jogo,
                                    hora_jogo: jogo.hora_jogo,
                                    equipa_casa: jogo.equipa_casa,
                                    equipa_fora: jogo.equipa_fora,
                                    local: jogo.local,
                                    escalao: jogo.escalao,
                                    competicao: jogo.competicao,
                                    fpb_id: jogo.fpb_id,
                                    logo_casa: jogo.logo_casa || null,
                                    logo_fora: jogo.logo_fora || null,
                                    publicado: true
                                };

                                if (existAg && existAg.length > 0) {
                                    const { error: upErr } = await supabase.from('agenda_bcv').update(agData).eq('id', existAg[0].id);
                                    if (upErr && upErr.message && upErr.message.includes('logo_')) {
                                        delete agData.logo_casa;
                                        delete agData.logo_fora;
                                        await supabase.from('agenda_bcv').update(agData).eq('id', existAg[0].id);
                                    }
                                } else {
                                    const { error: inErr } = await supabase.from('agenda_bcv').insert(agData);
                                    if (inErr && inErr.message && inErr.message.includes('logo_')) {
                                        delete agData.logo_casa;
                                        delete agData.logo_fora;
                                        await supabase.from('agenda_bcv').insert(agData);
                                    }
                                }
                            }
                        } catch (errJogo) {
                            console.warn("Aviso ao guardar jogo FPB:", jogo, errJogo);
                        }
                    }
                }

                // Feedback visual de sucesso
                syncSummary.style.display = 'none';
                syncStatusBox.style.display = 'block';
                syncStatusBox.style.background = '#f0fdf4';
                syncStatusBox.style.color = '#15803d';
                syncStatusBox.style.border = '1px solid #bbf7d0';
                syncStatusBox.innerHTML = `
                    <div style="font-size: 1.5rem; margin-bottom: 6px;">🎉</div>
                    <strong style="font-size: 1.1rem;">Publicação Concluída com Sucesso!</strong><br>
                    <span>Foram importados e publicados no site <strong>${jogosParaImportar.length}</strong> jogos selecionados. A página inicial e as competições já refletem estas marcações.</span>
                `;

                loadAgenda();
                loadResultados();

                setTimeout(() => {
                    fecharModalSyncFPB();
                    btnConfirmImportFPB.disabled = false;
                    btnConfirmImportFPB.textContent = "📥 Publicar Selecionados";
                }, 2200);

            } catch (err) {
                console.error("Erro ao importar jogos:", err);
                alert("Erro ao importar para a base de dados: " + err.message);
                btnConfirmImportFPB.disabled = false;
                btnConfirmImportFPB.textContent = "📥 Publicar Selecionados";
            }
        });
    }

    // Auxiliar: Formatar data DD/MM/YYYY
    function formatDate(dateStr) {
        if (!dateStr) return '--/--/----';
        const [year, month, day] = dateStr.split('-');
        return `${day}/${month}/${year}`;
    }

    // =========================================================================
    // 12. CONFIGURAÇÕES DINÂMICAS & ÓRGÃOS SOCIAIS
    // =========================================================================
    
    // Sub-abas de configurações
    const btnSubconfigs = document.querySelectorAll('.btn-subconfig');
    btnSubconfigs.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetSub = btn.getAttribute('data-sub');
            btnSubconfigs.forEach(b => {
                b.classList.remove('active');
                b.style.background = '#f8fafc';
                b.style.color = 'var(--text-primary)';
                b.style.borderColor = 'var(--border-color)';
            });
            btn.classList.add('active');
            btn.style.background = '#7e22ce';
            btn.style.color = '#ffffff';
            btn.style.borderColor = '#7e22ce';

            document.querySelectorAll('.subconfig-content').forEach(c => c.classList.add('hidden'));
            const activeSub = document.getElementById(targetSub);
            if (activeSub) activeSub.classList.remove('hidden');
        });
    });

    // Função Principal de Carregamento de Configurações
    async function loadConfiguracoes() {
        await Promise.all([
            loadClubeConfig(),
            loadOrgaosSociais()
        ]);
    }

    // Carregar e Preencher Configurações de Contactos, Redes e Geral
    async function loadClubeConfig() {
        try {
            const { data, error } = await supabase.from('clube_config').select('*');
            if (error) {
                console.warn("Tabela 'clube_config' ainda não criada ou inacessível:", error);
                return;
            }

            if (!data) return;

            data.forEach(item => {
                const dados = item.dados || {};
                if (item.chave === 'contactos') {
                    if (document.getElementById('cfg-pavilhao')) document.getElementById('cfg-pavilhao').value = dados.pavilhao || '';
                    if (document.getElementById('cfg-morada')) document.getElementById('cfg-morada').value = dados.morada || '';
                    if (document.getElementById('cfg-email')) document.getElementById('cfg-email').value = dados.email || '';
                    if (document.getElementById('cfg-telefone')) document.getElementById('cfg-telefone').value = dados.telefone || '';
                    if (document.getElementById('cfg-horario')) document.getElementById('cfg-horario').value = dados.horario || '';
                } else if (item.chave === 'redes_sociais') {
                    if (document.getElementById('cfg-facebook')) document.getElementById('cfg-facebook').value = dados.facebook || '';
                    if (document.getElementById('cfg-instagram')) document.getElementById('cfg-instagram').value = dados.instagram || '';
                    if (document.getElementById('cfg-youtube')) document.getElementById('cfg-youtube').value = dados.youtube || '';
                    if (document.getElementById('cfg-tiktok')) document.getElementById('cfg-tiktok').value = dados.tiktok || '';
                    if (document.getElementById('cfg-whatsapp')) document.getElementById('cfg-whatsapp').value = dados.whatsapp || '';
                } else if (item.chave === 'historia') {
                    if (document.getElementById('cfg-historia-titulo')) document.getElementById('cfg-historia-titulo').value = dados.titulo || '';
                    if (document.getElementById('cfg-historia-texto')) document.getElementById('cfg-historia-texto').value = dados.texto || '';
                } else if (item.chave === 'geral') {
                    if (document.getElementById('cfg-nome-clube')) document.getElementById('cfg-nome-clube').value = dados.nome_clube || '';
                    if (document.getElementById('cfg-sigla')) document.getElementById('cfg-sigla').value = dados.sigla || '';
                    if (document.getElementById('cfg-ano-fundacao')) document.getElementById('cfg-ano-fundacao').value = dados.ano_fundacao || '';
                    if (document.getElementById('cfg-nif')) document.getElementById('cfg-nif').value = dados.nif || '';
                    if (document.getElementById('cfg-banner')) document.getElementById('cfg-banner').value = dados.banner_aniversario || '';
                } else if (item.chave === 'transmissao_direto') {
                    if (document.getElementById('cfg-direto-ativo')) document.getElementById('cfg-direto-ativo').value = String(dados.ativo === true);
                    if (document.getElementById('cfg-direto-titulo')) document.getElementById('cfg-direto-titulo').value = dados.titulo || '';
                    if (document.getElementById('cfg-direto-comp')) document.getElementById('cfg-direto-comp').value = dados.competicao || '';
                    if (document.getElementById('cfg-direto-url')) document.getElementById('cfg-direto-url').value = dados.video_url || '';
                    if (document.getElementById('cfg-direto-desc')) document.getElementById('cfg-direto-desc').value = dados.descricao || '';
                }
            });
        } catch (err) {
            console.error("Erro ao carregar clube_config:", err);
        }
    }

    // Salvar Configurações (História do Clube)
    const formConfigHistoria = document.getElementById('form-config-historia');
    if (formConfigHistoria) {
        formConfigHistoria.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('btn-save-historia');
            const msg = document.getElementById('msg-historia-status');
            btn.disabled = true;
            btn.textContent = "A guardar...";

            const dados = {
                titulo: document.getElementById('cfg-historia-titulo').value.trim() || 'A Nossa História',
                texto: document.getElementById('cfg-historia-texto').value.trim()
            };

            try {
                const { error } = await supabase.from('clube_config').upsert({
                    chave: 'historia',
                    dados: dados,
                    updated_at: new Date()
                });
                if (error) throw error;
                msg.textContent = "✅ Guardado com sucesso!";
                msg.style.color = "#16a34a";
            } catch (err) {
                console.error("Erro ao guardar história do clube:", err);
                msg.textContent = "❌ Erro ao guardar: " + err.message;
                msg.style.color = "#dc2626";
            } finally {
                btn.disabled = false;
                btn.textContent = "💾 Guardar História do Clube";
                setTimeout(() => { msg.textContent = ''; }, 4000);
            }
        });
    }

    // Salvar Configurações (Contactos)
    const formConfigContactos = document.getElementById('form-config-contactos');
    if (formConfigContactos) {
        formConfigContactos.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('btn-save-contactos');
            const msg = document.getElementById('msg-contactos-status');
            btn.disabled = true;
            btn.textContent = "A guardar...";

            const dados = {
                pavilhao: document.getElementById('cfg-pavilhao').value,
                morada: document.getElementById('cfg-morada').value,
                email: document.getElementById('cfg-email').value,
                telefone: document.getElementById('cfg-telefone').value,
                horario: document.getElementById('cfg-horario').value
            };

            try {
                const { error } = await supabase.from('clube_config').upsert({
                    chave: 'contactos',
                    dados: dados,
                    updated_at: new Date()
                });
                if (error) throw error;
                msg.textContent = "✅ Guardado com sucesso!";
                msg.style.color = "#16a34a";
            } catch (err) {
                console.error("Erro ao guardar contactos:", err);
                msg.textContent = "❌ Erro ao guardar: " + err.message;
                msg.style.color = "#dc2626";
            } finally {
                btn.disabled = false;
                btn.textContent = "💾 Guardar Contactos";
                setTimeout(() => { msg.textContent = ''; }, 4000);
            }
        });
    }

    // Salvar Configurações (Redes Sociais)
    const formConfigRedes = document.getElementById('form-config-redes');
    if (formConfigRedes) {
        formConfigRedes.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('btn-save-redes');
            const msg = document.getElementById('msg-redes-status');
            btn.disabled = true;
            btn.textContent = "A guardar...";

            const dados = {
                facebook: document.getElementById('cfg-facebook').value,
                instagram: document.getElementById('cfg-instagram').value,
                youtube: document.getElementById('cfg-youtube').value,
                tiktok: document.getElementById('cfg-tiktok').value,
                whatsapp: document.getElementById('cfg-whatsapp').value
            };

            try {
                const { error } = await supabase.from('clube_config').upsert({
                    chave: 'redes_sociais',
                    dados: dados,
                    updated_at: new Date()
                });
                if (error) throw error;
                msg.textContent = "✅ Guardado com sucesso!";
                msg.style.color = "#16a34a";
            } catch (err) {
                console.error("Erro ao guardar redes sociais:", err);
                msg.textContent = "❌ Erro ao guardar: " + err.message;
                msg.style.color = "#dc2626";
            } finally {
                btn.disabled = false;
                btn.textContent = "💾 Guardar Redes Sociais";
                setTimeout(() => { msg.textContent = ''; }, 4000);
            }
        });
    }

    // Salvar Configurações (Geral)
    const formConfigGeral = document.getElementById('form-config-geral');
    if (formConfigGeral) {
        formConfigGeral.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('btn-save-geral');
            const msg = document.getElementById('msg-geral-status');
            btn.disabled = true;
            btn.textContent = "A guardar...";

            const dados = {
                nome_clube: document.getElementById('cfg-nome-clube').value,
                sigla: document.getElementById('cfg-sigla').value,
                ano_fundacao: document.getElementById('cfg-ano-fundacao').value,
                nif: document.getElementById('cfg-nif').value,
                banner_aniversario: document.getElementById('cfg-banner').value
            };

            try {
                const { error } = await supabase.from('clube_config').upsert({
                    chave: 'geral',
                    dados: dados,
                    updated_at: new Date()
                });
                if (error) throw error;
                msg.textContent = "✅ Guardado com sucesso!";
                msg.style.color = "#16a34a";
            } catch (err) {
                console.error("Erro ao guardar dados gerais:", err);
                msg.textContent = "❌ Erro ao guardar: " + err.message;
                msg.style.color = "#dc2626";
            } finally {
                btn.disabled = false;
                btn.textContent = "💾 Guardar Dados Gerais";
                setTimeout(() => { msg.textContent = ''; }, 4000);
            }
        });
    }

    // Salvar Configurações (Transmissão em Direto / BCV TV)
    const formConfigDireto = document.getElementById('form-config-direto');
    if (formConfigDireto) {
        formConfigDireto.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('btn-save-direto');
            const msg = document.getElementById('msg-direto-status');
            btn.disabled = true;
            btn.textContent = "A guardar...";

            const dados = {
                ativo: document.getElementById('cfg-direto-ativo').value === 'true',
                titulo: document.getElementById('cfg-direto-titulo').value.trim() || 'Basket Clube de Valença • Canal Oficial YouTube',
                competicao: document.getElementById('cfg-direto-comp').value.trim() || '',
                video_url: document.getElementById('cfg-direto-url').value.trim(),
                canal_id: 'UCEQdDGlXUdcHK5Ym5jqFQUg',
                descricao: document.getElementById('cfg-direto-desc').value.trim() || 'Transmissão direta do Pavilhão Municipal de Valença.',
                mostrar_chat: true
            };

            try {
                const { error } = await supabase.from('clube_config').upsert({
                    chave: 'transmissao_direto',
                    dados: dados,
                    updated_at: new Date()
                });
                if (error) throw error;
                msg.textContent = dados.ativo ? "🔴 Transmissão ATIVADA em direto no site!" : "✅ Guardado com sucesso (Transmissão desligada).";
                msg.style.color = dados.ativo ? "#dc2626" : "#16a34a";
            } catch (err) {
                console.error("Erro ao guardar transmissão em direto:", err);
                msg.textContent = "❌ Erro ao guardar: " + err.message;
                msg.style.color = "#dc2626";
            } finally {
                btn.disabled = false;
                btn.textContent = "💾 Guardar Transmissão";
                setTimeout(() => { msg.textContent = ''; }, 4000);
            }
        });
    }

    // Carregar Lista de Órgãos Sociais
    async function loadOrgaosSociais() {
        const tbody = document.getElementById('orgaos-table-body');
        if (!tbody) return;

        try {
            tbody.innerHTML = '<tr><td colspan="5" style="padding: 10px;">A carregar órgãos sociais...</td></tr>';
            const { data, error } = await supabase
                .from('orgaos_sociais')
                .select('*')
                .order('orgao', { ascending: true })
                .order('ordem', { ascending: true });

            if (error) {
                if (error.code === '42P01') {
                    tbody.innerHTML = '<tr><td colspan="5" style="padding: 10px; color: orange;">A tabela "orgaos_sociais" ainda não existe. Execute o script setup_configuracoes_clube.sql no Supabase.</td></tr>';
                    return;
                }
                throw error;
            }

            tbody.innerHTML = '';
            if (!data || data.length === 0) {
                tbody.innerHTML = '<tr><td colspan="5" style="padding: 15px; text-align: center;">Nenhum membro registado nos órgãos sociais.</td></tr>';
                return;
            }

            data.forEach(membro => {
                const tr = document.createElement('tr');
                tr.style.borderBottom = "1px solid rgba(0,0,0,0.05)";
                const membroJson = JSON.stringify(membro).replace(/'/g, "&apos;").replace(/"/g, "&quot;");

                let badgeCor = '#7e22ce';
                let badgeBg = 'rgba(126, 34, 206, 0.1)';
                if (membro.orgao === 'Assembleia Geral') { badgeCor = '#2563eb'; badgeBg = 'rgba(37, 99, 235, 0.1)'; }
                else if (membro.orgao === 'Conselho Fiscal') { badgeCor = '#059669'; badgeBg = 'rgba(5, 150, 105, 0.1)'; }

                tr.innerHTML = `
                    <td style="padding: 10px;"><span style="background: ${badgeBg}; color: ${badgeCor}; font-weight: 700; font-size: 0.8rem; padding: 3px 8px; border-radius: 4px;">${membro.orgao}</span></td>
                    <td style="padding: 10px; font-weight: 600;">${membro.cargo}</td>
                    <td style="padding: 10px;">${membro.nome}</td>
                    <td style="padding: 10px; text-align: center;"><span style="color: var(--text-secondary); font-weight: 700;">#${membro.ordem || 1}</span></td>
                    <td style="padding: 10px; text-align: center; white-space: nowrap;">
                        <button class="btn-action" onclick="window.editOrgaoSocial('${membroJson}')" title="Editar" style="padding: 4px 8px; margin-right: 4px;">✏️ Editar</button>
                        <button class="btn-action delete" onclick="window.deleteOrgaoSocial('${membro.id}')" title="Eliminar" style="padding: 4px 8px;">🗑️</button>
                    </td>
                `;
                tbody.appendChild(tr);
            });
        } catch (err) {
            console.error("Erro ao carregar órgãos sociais:", err);
            tbody.innerHTML = `<tr><td colspan="5" style="padding: 10px; color: red;">Erro: ${err.message}</td></tr>`;
        }
    }

    // Modal de Órgãos Sociais
    const modalOrgaoContainer = document.getElementById('modal-orgao-container');
    const btnAddOrgao = document.getElementById('btn-add-orgao');
    const btnCloseModalOrgao = document.getElementById('btn-close-modal-orgao');
    const formOrgaoSocial = document.getElementById('form-orgao-social');
    const modalOrgaoTitle = document.getElementById('modal-orgao-title');

    if (btnAddOrgao) {
        btnAddOrgao.addEventListener('click', () => {
            if (formOrgaoSocial) formOrgaoSocial.reset();
            document.getElementById('orgao-id').value = '';
            modalOrgaoTitle.textContent = 'Adicionar Membro';
            modalOrgaoContainer.classList.remove('hidden');
        });
    }

    if (btnCloseModalOrgao) {
        btnCloseModalOrgao.addEventListener('click', () => {
            modalOrgaoContainer.classList.add('hidden');
        });
    }

    if (formOrgaoSocial) {
        formOrgaoSocial.addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = document.getElementById('orgao-id').value;
            const isEdit = !!id;
            const btn = document.getElementById('btn-save-orgao');
            btn.disabled = true;
            btn.textContent = "A guardar...";

            const payload = {
                orgao: document.getElementById('orgao-tipo').value,
                cargo: document.getElementById('orgao-cargo').value,
                nome: document.getElementById('orgao-nome').value,
                ordem: parseInt(document.getElementById('orgao-ordem').value) || 1,
                updated_at: new Date()
            };

            try {
                if (isEdit) {
                    const { error } = await supabase.from('orgaos_sociais').update(payload).eq('id', id);
                    if (error) throw error;
                } else {
                    const { error } = await supabase.from('orgaos_sociais').insert([payload]);
                    if (error) throw error;
                }

                modalOrgaoContainer.classList.add('hidden');
                loadOrgaosSociais();
            } catch (err) {
                console.error("Erro ao guardar membro de órgão social:", err);
                alert("Erro ao guardar: " + err.message);
            } finally {
                btn.disabled = false;
                btn.textContent = "Guardar";
            }
        });
    }

    window.editOrgaoSocial = function(membroStr) {
        const membro = typeof membroStr === 'string' ? JSON.parse(membroStr) : membroStr;
        document.getElementById('orgao-id').value = membro.id;
        document.getElementById('orgao-tipo').value = membro.orgao;
        document.getElementById('orgao-cargo').value = membro.cargo;
        document.getElementById('orgao-nome').value = membro.nome;
        document.getElementById('orgao-ordem').value = membro.ordem || 1;

        modalOrgaoTitle.textContent = 'Editar Membro: ' + membro.nome;
        modalOrgaoContainer.classList.remove('hidden');
    };

    window.deleteOrgaoSocial = async function(id) {
        if (!confirm('Tem a certeza que deseja eliminar este membro dos órgãos sociais?')) return;
        try {
            const { error } = await supabase.from('orgaos_sociais').delete().eq('id', id);
            if (error) throw error;
            loadOrgaosSociais();
        } catch (err) {
            console.error("Erro ao eliminar membro:", err);
            alert("Erro ao eliminar: " + err.message);
        }
    };

    // ==========================================
    // 14. Gestão de Equipamentos
    // ==========================================
    let currentEquipamentos = [];
    let filteredEquipamentos = [];

    const equipTableBody = document.getElementById('equipamentos-table-body');
    const equipStatTotal = document.getElementById('equip-stat-total');
    const equipStatCamisolas = document.getElementById('equip-stat-camisolas');
    const equipStatCalcoes = document.getElementById('equip-stat-calcoes');
    const equipCountInfo = document.getElementById('equip-count-info');

    const filterEquipBusca = document.getElementById('filter-equip-busca');
    const filterEquipEscalao = document.getElementById('filter-equip-escalao');
    const filterEquipGenero = document.getElementById('filter-equip-genero');
    const filterEquipEpoca = document.getElementById('filter-equip-epoca');
    const filterEquipTamCamisola = document.getElementById('filter-equip-tam-camisola');
    const filterEquipTamCalcao = document.getElementById('filter-equip-tam-calcao');
    const btnClearEquipFilters = document.getElementById('btn-clear-equip-filters');
    const btnExportEquipPDF = document.getElementById('btn-export-equipamentos-pdf');
    const btnExportEquipCSV = document.getElementById('btn-export-equipamentos-csv');

    async function loadEquipamentos() {
        if (!equipTableBody) return;
        equipTableBody.innerHTML = '<tr><td colspan="11" style="padding: 20px; text-align: center; color: var(--text-secondary);">A carregar dados de equipamentos...</td></tr>';
        
        try {
            const { data, error } = await supabase
                .from('atletasbcv')
                .select('*')
                .order('nome', { ascending: true });

            if (error) throw error;

            currentEquipamentos = data || [];
            applyEquipamentosFilters();
        } catch (err) {
            console.error('Erro ao carregar equipamentos:', err);
            equipTableBody.innerHTML = `<tr><td colspan="11" style="padding: 20px; text-align: center; color: #ef4444;">Erro ao carregar equipamentos: ${err.message}</td></tr>`;
        }
    }

    function applyEquipamentosFilters() {
        if (!currentEquipamentos) return;

        const busca = (filterEquipBusca?.value || '').toLowerCase().trim();
        const escalao = filterEquipEscalao?.value || '';
        const genero = filterEquipGenero?.value || '';
        const epoca = filterEquipEpoca?.value || '';
        const tamCamisola = filterEquipTamCamisola?.value || '';
        const tamCalcao = filterEquipTamCalcao?.value || '';

        filteredEquipamentos = currentEquipamentos.filter(atleta => {
            // Filtro Busca por Texto
            if (busca) {
                const nomeMatch = (atleta.nome || '').toLowerCase().includes(busca);
                const nickMatch = (atleta.nickname || '').toLowerCase().includes(busca);
                const estampaMatch = (atleta.equipamento_nome_camisola || '').toLowerCase().includes(busca);
                if (!nomeMatch && !nickMatch && !estampaMatch) return false;
            }

            // Filtro Escalão
            if (escalao) {
                if (normalizeEscalao(atleta.escalao) !== normalizeEscalao(escalao)) return false;
            }

            // Filtro Género
            if (genero) {
                const s = (atleta.sexo || '').toUpperCase();
                if (genero === 'M' && !(s === 'M' || s.startsWith('MASC'))) return false;
                if (genero === 'F' && !(s === 'F' || s.startsWith('FEM'))) return false;
            }

            // Filtro Época
            if (epoca) {
                const epNorm = (atleta.epoca || '').replace('-', '/');
                if (epNorm !== epoca.replace('-', '/')) return false;
            }

            // Filtro Tamanho Camisola
            if (tamCamisola) {
                if ((atleta.equipamento_tamanho || '').toUpperCase() !== tamCamisola.toUpperCase()) return false;
            }

            // Filtro Tamanho Calção
            if (tamCalcao) {
                if ((atleta.equipamento_tamanho_calcao || '').toUpperCase() !== tamCalcao.toUpperCase()) return false;
            }

            return true;
        });

        updateEquipamentosStats(filteredEquipamentos);
        renderEquipamentosTable(filteredEquipamentos);
    }

    function updateEquipamentosStats(list) {
        if (equipStatTotal) equipStatTotal.textContent = list.length;
        if (equipCountInfo) equipCountInfo.textContent = `${list.length} ${list.length === 1 ? 'atleta listado' : 'atletas listados'}`;

        // Contagem de Camisolas
        const camisolasCount = {};
        const calcoesCount = {};

        list.forEach(atleta => {
            if (atleta.equipamento_tamanho) {
                let t = atleta.equipamento_tamanho.toUpperCase().trim();
                if (t === '14') t = 'XS';
                camisolasCount[t] = (camisolasCount[t] || 0) + 1;
            }
            if (atleta.equipamento_tamanho_calcao) {
                let t = atleta.equipamento_tamanho_calcao.toUpperCase().trim();
                if (t === '14') t = 'XS';
                calcoesCount[t] = (calcoesCount[t] || 0) + 1;
            }
        });

        const sortSizes = (a, b) => {
            const sizeOrder = ['6', '8', '10', '12', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '14'];
            const idxA = sizeOrder.indexOf(a);
            const idxB = sizeOrder.indexOf(b);
            if (idxA !== -1 && idxB !== -1) return idxA - idxB;
            if (idxA !== -1) return -1;
            if (idxB !== -1) return 1;
            return a.localeCompare(b);
        };

        // Renderizar Camisolas Stats
        if (equipStatCamisolas) {
            const keys = Object.keys(camisolasCount).sort(sortSizes);
            if (keys.length === 0) {
                equipStatCamisolas.innerHTML = '<span style="color: var(--text-secondary); font-size: 0.85rem;">Nenhum registado</span>';
            } else {
                equipStatCamisolas.innerHTML = keys.map(k => `
                    <span style="background: rgba(59, 130, 246, 0.12); color: #2563eb; border: 1px solid rgba(59, 130, 246, 0.25); padding: 3px 8px; border-radius: 6px; font-weight: 600;">
                        ${k}: <strong>${camisolasCount[k]}</strong>
                    </span>
                `).join('');
            }
        }

        // Renderizar Calções Stats
        if (equipStatCalcoes) {
            const keys = Object.keys(calcoesCount).sort(sortSizes);
            if (keys.length === 0) {
                equipStatCalcoes.innerHTML = '<span style="color: var(--text-secondary); font-size: 0.85rem;">Nenhum registado</span>';
            } else {
                equipStatCalcoes.innerHTML = keys.map(k => `
                    <span style="background: rgba(16, 185, 129, 0.12); color: #059669; border: 1px solid rgba(16, 185, 129, 0.25); padding: 3px 8px; border-radius: 6px; font-weight: 600;">
                        ${k}: <strong>${calcoesCount[k]}</strong>
                    </span>
                `).join('');
            }
        }
    }

    function renderEquipamentosTable(list) {
        if (!equipTableBody) return;

        if (list.length === 0) {
            equipTableBody.innerHTML = '<tr><td colspan="11" style="padding: 25px; text-align: center; color: var(--text-secondary);">Nenhum registo encontrado com os filtros selecionados.</td></tr>';
            return;
        }

        equipTableBody.innerHTML = '';
        list.forEach(atleta => {
            const tr = document.createElement('tr');
            tr.style.borderBottom = '1px solid var(--border-color)';

            const fotoHtml = atleta.foto 
                ? `<img src="${atleta.foto}" alt="" style="width: 32px; height: 32px; border-radius: 50%; object-fit: cover;">`
                : `<div style="width: 32px; height: 32px; border-radius: 50%; background: rgba(0,0,0,0.06); display: flex; align-items: center; justify-content: center; font-size: 0.75rem; font-weight: bold; color: var(--text-secondary);">${(atleta.nome || 'A').charAt(0)}</div>`;

            const sexoBadge = (atleta.sexo || '').toUpperCase().startsWith('F')
                ? `<span style="background: rgba(236, 72, 153, 0.15); color: #db2777; padding: 2px 6px; border-radius: 4px; font-size: 0.75rem; font-weight: 700;">F</span>`
                : `<span style="background: rgba(59, 130, 246, 0.15); color: #2563eb; padding: 2px 6px; border-radius: 4px; font-size: 0.75rem; font-weight: 700;">M</span>`;

            const tCamDisplay = (String(atleta.equipamento_tamanho || '').trim().toUpperCase() === '14') ? 'XS' : atleta.equipamento_tamanho;
            const tCalcDisplay = (String(atleta.equipamento_tamanho_calcao || '').trim().toUpperCase() === '14') ? 'XS' : atleta.equipamento_tamanho_calcao;

            const tamCamisolaBadge = tCamDisplay
                ? `<span style="background: rgba(59, 130, 246, 0.12); color: #1d4ed8; font-weight: 700; padding: 3px 8px; border-radius: 6px; font-size: 0.85rem;">${tCamDisplay}</span>`
                : `<span style="color: #a0a0ab;">-</span>`;

            const tamCalcaoBadge = tCalcDisplay
                ? `<span style="background: rgba(16, 185, 129, 0.12); color: #047857; font-weight: 700; padding: 3px 8px; border-radius: 6px; font-size: 0.85rem;">${tCalcDisplay}</span>`
                : `<span style="color: #a0a0ab;">-</span>`;

            const estampaNome = atleta.equipamento_nome_camisola || atleta.nickname
                ? `<span style="color: var(--accent-primary); font-weight: 700;">"${atleta.equipamento_nome_camisola || atleta.nickname}"</span>`
                : `<span style="color: #a0a0ab;">-</span>`;

            const num1Html = atleta.equipamento_numero_1 
                ? `<span style="background: rgba(0,0,0,0.05); font-weight: 600; padding: 2px 6px; border-radius: 4px;">#${atleta.equipamento_numero_1}</span>`
                : '<span style="color: #a0a0ab;">-</span>';

            const num2Html = atleta.equipamento_numero_2 
                ? `<span style="background: rgba(0,0,0,0.05); font-weight: 600; padding: 2px 6px; border-radius: 4px;">#${atleta.equipamento_numero_2}</span>`
                : '<span style="color: #a0a0ab;">-</span>';

            const numOficialHtml = (atleta.numero_camisola !== null && atleta.numero_camisola !== undefined && atleta.numero_camisola !== '')
                ? `<span style="background: #7e22ce; color: #fff; font-weight: 800; padding: 2px 8px; border-radius: 6px; font-size: 0.85rem;">#${atleta.numero_camisola}</span>`
                : '<span style="color: #a0a0ab;">-</span>';

            tr.innerHTML = `
                <td style="padding: 10px;">${fotoHtml}</td>
                <td style="padding: 10px;"><strong>${atleta.nome || '-'}</strong></td>
                <td style="padding: 10px;">
                    <div style="display: flex; align-items: center; gap: 6px;">
                        <span>${atleta.escalao || '-'}</span>
                        ${sexoBadge}
                    </div>
                </td>
                <td style="padding: 10px;"><span style="font-size: 0.85rem; color: var(--text-secondary);">${atleta.epoca || '-'}</span></td>
                <td style="padding: 10px; text-align: center;">${tamCamisolaBadge}</td>
                <td style="padding: 10px; text-align: center;">${tamCalcaoBadge}</td>
                <td style="padding: 10px;">${estampaNome}</td>
                <td style="padding: 10px; text-align: center;">${num1Html}</td>
                <td style="padding: 10px; text-align: center;">${num2Html}</td>
                <td style="padding: 10px; text-align: center;">${numOficialHtml}</td>
                <td style="padding: 10px; text-align: center;">
                    <button class="btn-action" onclick="window.editAtleta(${atleta.id})" title="Editar Atleta" style="padding: 4px 8px;">✏️ Editar</button>
                </td>
            `;
            equipTableBody.appendChild(tr);
        });
    }

    // Listeners dos Filtros de Equipamentos
    if (filterEquipBusca) filterEquipBusca.addEventListener('input', applyEquipamentosFilters);
    if (filterEquipEscalao) filterEquipEscalao.addEventListener('change', applyEquipamentosFilters);
    if (filterEquipGenero) filterEquipGenero.addEventListener('change', applyEquipamentosFilters);
    if (filterEquipEpoca) filterEquipEpoca.addEventListener('change', applyEquipamentosFilters);
    if (filterEquipTamCamisola) filterEquipTamCamisola.addEventListener('change', applyEquipamentosFilters);
    if (filterEquipTamCalcao) filterEquipTamCalcao.addEventListener('change', applyEquipamentosFilters);

    if (btnClearEquipFilters) {
        btnClearEquipFilters.addEventListener('click', () => {
            if (filterEquipBusca) filterEquipBusca.value = '';
            if (filterEquipEscalao) filterEquipEscalao.value = '';
            if (filterEquipGenero) filterEquipGenero.value = '';
            if (filterEquipEpoca) filterEquipEpoca.value = '2026/2027';
            if (filterEquipTamCamisola) filterEquipTamCamisola.value = '';
            if (filterEquipTamCalcao) filterEquipTamCalcao.value = '';
            applyEquipamentosFilters();
        });
    }

    // Exportação em CSV
    if (btnExportEquipCSV) {
        btnExportEquipCSV.addEventListener('click', () => {
            if (!filteredEquipamentos || filteredEquipamentos.length === 0) {
                alert('Não existem registos para exportar com os filtros atuais.');
                return;
            }

            let csvContent = '\uFEFF'; // UTF-8 BOM
            csvContent += 'Nº;Nome Atleta;Escalão;Género;Época;Tam. Camisola;Tam. Calção;Nome Estampa;1ª Opção Nº;2ª Opção Nº;Nº Oficial\n';

            filteredEquipamentos.forEach((a, idx) => {
                const row = [
                    idx + 1,
                    `"${(a.nome || '').replace(/"/g, '""')}"`,
                    `"${(a.escalao || '').replace(/"/g, '""')}"`,
                    `"${(a.sexo || '').replace(/"/g, '""')}"`,
                    `"${(a.epoca || '').replace(/"/g, '""')}"`,
                    `"${(String(a.equipamento_tamanho || '').trim().toUpperCase() === '14' ? 'XS' : (a.equipamento_tamanho || '')).replace(/"/g, '""')}"`,
                    `"${(String(a.equipamento_tamanho_calcao || '').trim().toUpperCase() === '14' ? 'XS' : (a.equipamento_tamanho_calcao || '')).replace(/"/g, '""')}"`,
                    `"${(a.equipamento_nome_camisola || a.nickname || '').replace(/"/g, '""')}"`,
                    `"${(a.equipamento_numero_1 || '').replace(/"/g, '""')}"`,
                    `"${(a.equipamento_numero_2 || '').replace(/"/g, '""')}"`,
                    `"${(a.numero_camisola !== null && a.numero_camisola !== undefined ? a.numero_camisola : '').toString().replace(/"/g, '""')}"`
                ];
                csvContent += row.join(';') + '\n';
            });

            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            const dataHoje = new Date().toISOString().split('T')[0];
            const escalaoStr = filterEquipEscalao?.value ? `_${filterEquipEscalao.value.replace(/\s+/g, '_')}` : '';
            link.download = `Equipamentos_BCV${escalaoStr}_${dataHoje}.csv`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        });
    }

    // Exportação em PDF Oficial (pdf-lib)
    if (btnExportEquipPDF) {
        btnExportEquipPDF.addEventListener('click', async () => {
            if (!filteredEquipamentos || filteredEquipamentos.length === 0) {
                alert('Não existem registos para exportar com os filtros atuais.');
                return;
            }

            try {
                if (!window.PDFLib) {
                    await new Promise((resolve, reject) => {
                        const s = document.createElement('script');
                        s.src = 'js/pdf-lib.min.js';
                        s.onload = resolve;
                        s.onerror = () => {
                            const s2 = document.createElement('script');
                            s2.src = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js';
                            s2.onload = resolve;
                            s2.onerror = () => reject(new Error('Falha ao carregar biblioteca PDF'));
                            document.head.appendChild(s2);
                        };
                        document.head.appendChild(s);
                    });
                }

                const { PDFDocument, rgb, StandardFonts } = window.PDFLib;
                const pdfDoc = await PDFDocument.create();
                const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
                const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

                // Configurações A4 Paisagem (Landscape): 841.89 x 595.28 pt
                const pageWidth = 841.89;
                const pageHeight = 595.28;
                const margin = 35;
                const rowsPerPage = 14;

                const totalPages = Math.ceil(filteredEquipamentos.length / rowsPerPage) || 1;

                // Contagens por tamanho para o resumo
                const camisolasCount = {};
                const calcoesCount = {};
                filteredEquipamentos.forEach(a => {
                    if (a.equipamento_tamanho) {
                        let t = a.equipamento_tamanho.toUpperCase().trim();
                        if (t === '14') t = 'XS';
                        camisolasCount[t] = (camisolasCount[t] || 0) + 1;
                    }
                    if (a.equipamento_tamanho_calcao) {
                        let t = a.equipamento_tamanho_calcao.toUpperCase().trim();
                        if (t === '14') t = 'XS';
                        calcoesCount[t] = (calcoesCount[t] || 0) + 1;
                    }
                });

                const sortSizes = (a, b) => {
                    const sizeOrder = ['6', '8', '10', '12', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '14'];
                    const idxA = sizeOrder.indexOf(a);
                    const idxB = sizeOrder.indexOf(b);
                    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
                    if (idxA !== -1) return -1;
                    if (idxB !== -1) return 1;
                    return a.localeCompare(b);
                };

                const dataEmissao = new Date().toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
                const escalaoFiltro = filterEquipEscalao?.value || 'Todos os Escalões';
                const generoFiltro = filterEquipGenero?.value === 'M' ? 'Masculino' : (filterEquipGenero?.value === 'F' ? 'Feminino' : 'Todos');
                const epocaFiltro = filterEquipEpoca?.value || 'Todas as Épocas';

                for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
                    const page = pdfDoc.addPage([pageWidth, pageHeight]);
                    let y = pageHeight - margin;

                    // 1. Cabeçalho Institucional
                    // Faixa roxa superior
                    page.drawRectangle({
                        x: margin,
                        y: y - 50,
                        width: pageWidth - (margin * 2),
                        height: 50,
                        color: rgb(0.494, 0.133, 0.808) // #7e22ce
                    });

                    page.drawText('BASKET CLUBE DE VALENÇA', {
                        x: margin + 15,
                        y: y - 24,
                        size: 16,
                        font: fontBold,
                        color: rgb(1, 1, 1)
                    });

                    page.drawText('MAPA OFICIAL DE PRODUÇÃO DE EQUIPAMENTOS', {
                        x: margin + 15,
                        y: y - 42,
                        size: 10,
                        font: fontBold,
                        color: rgb(0.9, 0.85, 1)
                    });

                    page.drawText(`Emitido em: ${dataEmissao}`, {
                        x: pageWidth - margin - 180,
                        y: y - 32,
                        size: 9,
                        font: fontRegular,
                        color: rgb(1, 1, 1)
                    });

                    y -= 65;

                    // 2. Linha de Metadados / Filtros
                    const filterInfoText = `Filtros Aplicados: Escalão: ${escalaoFiltro} | Género: ${generoFiltro} | Época: ${epocaFiltro} | Total: ${filteredEquipamentos.length} Atleta(s)`;
                    page.drawText(filterInfoText, {
                        x: margin,
                        y: y,
                        size: 9,
                        font: fontBold,
                        color: rgb(0.2, 0.2, 0.2)
                    });

                    y -= 15;

                    // 3. Tabela de Atletas
                    // Cabeçalho da tabela
                    const colWidths = [30, 200, 75, 45, 60, 60, 130, 55, 55, 60];
                    const colHeaders = ['Nº', 'Nome do Atleta', 'Escalão', 'Sexo', 'Camisola', 'Calção', 'Nome Estampa', '1ª Opção', '2ª Opção', 'Nº Oficial'];

                    page.drawRectangle({
                        x: margin,
                        y: y - 18,
                        width: pageWidth - (margin * 2),
                        height: 20,
                        color: rgb(0.94, 0.95, 0.96)
                    });

                    let curX = margin + 5;
                    colHeaders.forEach((header, i) => {
                        page.drawText(header, {
                            x: curX,
                            y: y - 13,
                            size: 8.5,
                            font: fontBold,
                            color: rgb(0.1, 0.1, 0.1)
                        });
                        curX += colWidths[i];
                    });

                    y -= 20;

                    // Linhas da página atual
                    const startIdx = pageIdx * rowsPerPage;
                    const endIdx = Math.min(startIdx + rowsPerPage, filteredEquipamentos.length);
                    const pageRows = filteredEquipamentos.slice(startIdx, endIdx);

                    pageRows.forEach((atleta, rowIdx) => {
                        const isEven = rowIdx % 2 === 0;
                        const rowHeight = 20;

                        if (isEven) {
                            page.drawRectangle({
                                x: margin,
                                y: y - 15,
                                width: pageWidth - (margin * 2),
                                height: rowHeight,
                                color: rgb(0.98, 0.98, 0.99)
                            });
                        }

                        // Linha separadora inferior
                        page.drawLine({
                            start: { x: margin, y: y - 15 },
                            end: { x: pageWidth - margin, y: y - 15 },
                            thickness: 0.5,
                            color: rgb(0.85, 0.85, 0.85)
                        });

                        const rowValues = [
                            String(startIdx + rowIdx + 1),
                            (atleta.nome || '-').slice(0, 32),
                            (atleta.escalao || '-').slice(0, 12),
                            (atleta.sexo || '').toUpperCase().startsWith('F') ? 'F' : 'M',
                            (String(atleta.equipamento_tamanho || '').trim().toUpperCase() === '14' ? 'XS' : (atleta.equipamento_tamanho || '-')),
                            (String(atleta.equipamento_tamanho_calcao || '').trim().toUpperCase() === '14' ? 'XS' : (atleta.equipamento_tamanho_calcao || '-')),
                            (atleta.equipamento_nome_camisola || atleta.nickname || '-').slice(0, 20),
                            atleta.equipamento_numero_1 ? `#${atleta.equipamento_numero_1}` : '-',
                            atleta.equipamento_numero_2 ? `#${atleta.equipamento_numero_2}` : '-',
                            (atleta.numero_camisola !== null && atleta.numero_camisola !== undefined && atleta.numero_camisola !== '') ? `#${atleta.numero_camisola}` : '-'
                        ];

                        let cellX = margin + 5;
                        rowValues.forEach((val, i) => {
                            const isBold = (i === 1 || i === 4 || i === 5 || i === 6 || i === 9);
                            page.drawText(val, {
                                x: cellX,
                                y: y - 10,
                                size: 8,
                                font: isBold ? fontBold : fontRegular,
                                color: (i === 6 && val !== '-') ? rgb(0.49, 0.13, 0.81) : rgb(0.15, 0.15, 0.15)
                            });
                            cellX += colWidths[i];
                        });

                        y -= rowHeight;
                    });

                    // Se for a última página, desenhar caixa de resumo de totais
                    if (pageIdx === totalPages - 1) {
                        y -= 15;
                        page.drawRectangle({
                            x: margin,
                            y: y - 40,
                            width: pageWidth - (margin * 2),
                            height: 45,
                            color: rgb(0.96, 0.94, 1),
                            borderColor: rgb(0.79, 0.65, 0.95),
                            borderWidth: 1
                        });

                        page.drawText('RESUMO DE QUANTIDADES PARA ENCOMENDA / CONFEÇÃO:', {
                            x: margin + 10,
                            y: y - 14,
                            size: 8.5,
                            font: fontBold,
                            color: rgb(0.4, 0.1, 0.65)
                        });

                        const camisolasKeys = Object.keys(camisolasCount).sort(sortSizes);
                        const calcoesKeys = Object.keys(calcoesCount).sort(sortSizes);

                        const camisolasSummary = camisolasKeys.map(k => `${k}: ${camisolasCount[k]}`).join('  |  ') || 'Nenhum';
                        const calcoesSummary = calcoesKeys.map(k => `${k}: ${calcoesCount[k]}`).join('  |  ') || 'Nenhum';

                        page.drawText(`Camisolas:  ${camisolasSummary}`, {
                            x: margin + 10,
                            y: y - 27,
                            size: 8,
                            font: fontRegular,
                            color: rgb(0.1, 0.1, 0.1)
                        });

                        page.drawText(`Calções:     ${calcoesSummary}`, {
                            x: margin + 10,
                            y: y - 38,
                            size: 8,
                            font: fontRegular,
                            color: rgb(0.1, 0.1, 0.1)
                        });
                    }

                    // Rodapé com Paginação
                    page.drawText(`Página ${pageIdx + 1} de ${totalPages}`, {
                        x: pageWidth - margin - 80,
                        y: margin - 15,
                        size: 8,
                        font: fontRegular,
                        color: rgb(0.5, 0.5, 0.5)
                    });

                    page.drawText('Basket Clube de Valença • Documento Interno de Gestão', {
                        x: margin,
                        y: margin - 15,
                        size: 8,
                        font: fontRegular,
                        color: rgb(0.5, 0.5, 0.5)
                    });
                }

                // Guardar PDF
                const pdfBytes = await pdfDoc.save();
                const blob = new Blob([pdfBytes], { type: 'application/pdf' });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                const dataHoje = new Date().toISOString().split('T')[0];
                const escalaoStr = filterEquipEscalao?.value ? `_${filterEquipEscalao.value.replace(/\s+/g, '_')}` : '';
                link.download = `Mapa_Equipamentos_BCV${escalaoStr}_${dataHoje}.pdf`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                URL.revokeObjectURL(url);

            } catch (err) {
                console.error('Erro ao gerar PDF de Equipamentos:', err);
                alert('Erro ao gerar relatório PDF de equipamentos: ' + err.message);
            }
        });
    }

    // ====================================================================
    // 15. GESTÃO DESPORTIVA (PRESENÇAS & FALTAS)
    // ====================================================================
    let currentDesportivaPresencas = [];
    let currentDesportivaFiltrados = [];

    function matchEscalaoPresenca(p, atl, filtro) {
        if (!filtro) return true;
        const f = filtro.toLowerCase().trim();
        const escP = (p.escalao || '').toLowerCase();
        const escA = (atl.escalao || '').toLowerCase();
        const sexo = (atl.sexo || '').toUpperCase();

        const isBaby = escP.includes('baby') || escA.includes('baby');
        const isMini8 = escP.includes('mini 8') || escA.includes('mini 8') || escP.includes('mini8') || escA.includes('mini8');
        const isMini10 = escP.includes('mini 10') || escA.includes('mini 10') || escP.includes('mini10') || escA.includes('mini10');
        const isMini12 = escP.includes('mini 12') || escA.includes('mini 12') || escP.includes('mini12') || escA.includes('mini12');
        const isSub14 = escP.includes('sub 14') || escP.includes('sub-14') || escP.includes('sub14') || escA.includes('sub 14') || escA.includes('sub-14') || escA.includes('sub14');
        const isSub16 = escP.includes('sub 16') || escP.includes('sub-16') || escP.includes('sub16') || escA.includes('sub 16') || escA.includes('sub-16') || escA.includes('sub16');
        const isSub18 = escP.includes('sub 18') || escP.includes('sub-18') || escP.includes('sub18') || escA.includes('sub 18') || escA.includes('sub-18') || escA.includes('sub18');
        const isSeniores = escP.includes('sen') || escA.includes('sen');

        const isFem = sexo === 'F' || escP.includes(' fem') || escP.includes(' f') || escA.includes('fem');
        const isMasc = sexo === 'M' || escP.includes(' masc') || escP.includes(' m') || escA.includes('masc');

        if (f === 'babybasket' || f === 'baby') return isBaby;
        if (f === 'mini 8') return isMini8;
        if (f === 'mini 10') return isMini10;
        if (f === 'mini 12') return isMini12;
        if (f === 'sub 14') return isSub14;
        if (f === 'sub 14 masculino') return isSub14 && (isMasc || !isFem);
        if (f === 'sub 14 feminino') return isSub14 && isFem;
        if (f === 'sub 16' || f === 'sub 16 feminino') return isSub16;
        if (f === 'sub 18' || f === 'sub 18 masculino') return isSub18;
        if (f === 'seniores' || f === 'seniores masculinos') return isSeniores;

        return escP.includes(f) || escA.includes(f);
    }

    function formatarBadgeEscalaoPresenca(p, atl) {
        const escP = (p.escalao || '').trim();
        const escA = (atl.escalao || '').trim();
        const sexo = (atl.sexo || '').toUpperCase();

        const combined = `${escP} ${escA}`.toLowerCase();
        const isFem = sexo === 'F' || combined.includes(' fem') || combined.includes(' f');
        const isMasc = sexo === 'M' || combined.includes(' masc') || combined.includes(' m');

        if (combined.includes('sub 14') || combined.includes('sub-14') || combined.includes('sub14')) {
            if (isFem) {
                return '<span style="font-size:0.8rem; background:rgba(219, 39, 119, 0.12); color:#db2777; padding:3px 8px; border-radius:4px; font-weight:700; white-space:nowrap;">Sub 14 Fem</span>';
            }
            if (isMasc) {
                return '<span style="font-size:0.8rem; background:rgba(37, 99, 235, 0.12); color:#2563eb; padding:3px 8px; border-radius:4px; font-weight:700; white-space:nowrap;">Sub 14 Masc</span>';
            }
            return '<span style="font-size:0.8rem; background:rgba(126, 34, 206, 0.12); color:#7e22ce; padding:3px 8px; border-radius:4px; font-weight:700; white-space:nowrap;">Sub 14</span>';
        }
        if (combined.includes('sub 16') || combined.includes('sub-16') || combined.includes('sub16')) {
            return '<span style="font-size:0.8rem; background:rgba(219, 39, 119, 0.12); color:#db2777; padding:3px 8px; border-radius:4px; font-weight:700; white-space:nowrap;">Sub 16 Fem</span>';
        }
        if (combined.includes('sub 18') || combined.includes('sub-18') || combined.includes('sub18')) {
            return '<span style="font-size:0.8rem; background:rgba(37, 99, 235, 0.12); color:#2563eb; padding:3px 8px; border-radius:4px; font-weight:700; white-space:nowrap;">Sub 18 Masc</span>';
        }
        if (combined.includes('sen')) {
            return '<span style="font-size:0.8rem; background:rgba(126, 34, 206, 0.12); color:#7e22ce; padding:3px 8px; border-radius:4px; font-weight:700; white-space:nowrap;">Seniores</span>';
        }
        if (combined.includes('mini 12')) {
            return '<span style="font-size:0.8rem; background:rgba(14, 165, 233, 0.12); color:#0284c7; padding:3px 8px; border-radius:4px; font-weight:700; white-space:nowrap;">Mini 12</span>';
        }
        if (combined.includes('mini 10')) {
            return '<span style="font-size:0.8rem; background:rgba(245, 158, 11, 0.12); color:#d97706; padding:3px 8px; border-radius:4px; font-weight:700; white-space:nowrap;">Mini 10</span>';
        }
        if (combined.includes('mini 8')) {
            return '<span style="font-size:0.8rem; background:rgba(16, 185, 129, 0.12); color:#059669; padding:3px 8px; border-radius:4px; font-weight:700; white-space:nowrap;">Mini 8</span>';
        }
        if (combined.includes('baby')) {
            return '<span style="font-size:0.8rem; background:rgba(236, 72, 153, 0.12); color:#db2777; padding:3px 8px; border-radius:4px; font-weight:700; white-space:nowrap;">BabyBasket</span>';
        }

        const fallback = escP || escA || '-';
        return `<span style="font-size:0.8rem; background:rgba(126, 34, 206, 0.08); color:#7e22ce; padding:3px 8px; border-radius:4px; font-weight:700; white-space:nowrap;">${fallback}</span>`;
    }

    function formatarTextoEscalaoPresenca(p, atl) {
        const escP = (p.escalao || '').trim();
        const escA = (atl.escalao || '').trim();
        const sexo = (atl.sexo || '').toUpperCase();
        const combined = `${escP} ${escA}`.toLowerCase();
        const isFem = sexo === 'F' || combined.includes(' fem') || combined.includes(' f');
        const isMasc = sexo === 'M' || combined.includes(' masc') || combined.includes(' m');

        if (combined.includes('sub 14') || combined.includes('sub-14') || combined.includes('sub14')) {
            if (isFem) return 'Sub 14 Feminino';
            if (isMasc) return 'Sub 14 Masculino';
            return 'Sub 14';
        }
        if (combined.includes('sub 16') || combined.includes('sub-16') || combined.includes('sub16')) return 'Sub 16 Feminino';
        if (combined.includes('sub 18') || combined.includes('sub-18') || combined.includes('sub18')) return 'Sub 18 Masculino';
        if (combined.includes('sen')) return 'Seniores';
        if (combined.includes('mini 12')) return 'Mini 12';
        if (combined.includes('mini 10')) return 'Mini 10';
        if (combined.includes('mini 8')) return 'Mini 8';
        if (combined.includes('baby')) return 'BabyBasket';
        return escP || escA || '-';
    }

    const despFilterEscalao = document.getElementById('desp-filter-escalao');
    const despFilterEstado = document.getElementById('desp-filter-estado');
    const despFilterTipo = document.getElementById('desp-filter-tipo');
    const despFilterData = document.getElementById('desp-filter-data');
    const despFilterSearch = document.getElementById('desp-filter-search');
    const btnDespClearFilters = document.getElementById('btn-desp-clear-filters');
    const desportivaTableBody = document.getElementById('desportiva-table-body');
    const despCountInfo = document.getElementById('desp-count-info');

    const despKpiTotal = document.getElementById('desp-kpi-total');
    const despKpiPresentes = document.getElementById('desp-kpi-presentes');
    const despKpiFaltas = document.getElementById('desp-kpi-faltas');
    const despKpiJustificados = document.getElementById('desp-kpi-justificados');
    const despKpiLesionados = document.getElementById('desp-kpi-lesionados');
    const despKpiTaxa = document.getElementById('desp-kpi-taxa');

    const btnExportDesportivaCsv = document.getElementById('btn-export-desportiva-csv');
    const btnExportDesportivaPdf = document.getElementById('btn-export-desportiva-pdf');

    async function loadDesportiva() {
        if (!desportivaTableBody) return;
        desportivaTableBody.innerHTML = '<tr><td colspan="7" style="padding: 15px; text-align: center; color: var(--text-secondary);">A carregar histórico desportivo...</td></tr>';

        try {
            // 1. Carregar atletas para cruzar nomes e fotos
            if (!currentAtletas || currentAtletas.length === 0) {
                const { data: atls } = await supabase.from('atletasbcv').select('*');
                currentAtletas = atls || [];
                window.currentAtletas = currentAtletas;
            }

            // 2. Carregar presenças
            const { data: presencas, error } = await supabase
                .from('presencas')
                .select('*')
                .order('data', { ascending: false });

            if (error && error.code !== '42P01') throw error;
            currentDesportivaPresencas = presencas || [];

            renderDesportivaTable();

        } catch (error) {
            console.error('Erro ao carregar dados desportivos:', error);
            desportivaTableBody.innerHTML = `<tr><td colspan="7" style="padding: 15px; text-align: center; color: #ef4444;">Erro ao carregar dados: ${error.message}</td></tr>`;
        }
    }

    function renderDesportivaTable() {
        if (!desportivaTableBody) return;

        const fEsc = (despFilterEscalao?.value || '').trim();
        const fEst = (despFilterEstado?.value || '').trim();
        const fTipo = (despFilterTipo?.value || '').trim();
        const fData = (despFilterData?.value || '').trim();
        const fSearch = (despFilterSearch?.value || '').toLowerCase().trim();

        // Mapa de atletas por ID
        const atletaMap = {};
        currentAtletas.forEach(a => { atletaMap[a.id] = a; });

        let filtrados = currentDesportivaPresencas.filter(p => {
            const atleta = atletaMap[p.atleta_id] || {};
            const atlNome = (atleta.nome || '').toLowerCase();
            const atlNick = (atleta.nickname || '').toLowerCase();

            if (fEsc && !matchEscalaoPresenca(p, atleta, fEsc)) return false;
            if (fEst && p.estado !== fEst) return false;
            if (fTipo && p.tipo !== fTipo) return false;
            if (fData && p.data !== fData) return false;
            if (fSearch && !atlNome.includes(fSearch) && !atlNick.includes(fSearch)) return false;

            return true;
        });

        currentDesportivaFiltrados = filtrados;

        // Contadores e KPIs
        let total = filtrados.length;
        let cPresentes = 0;
        let cFaltas = 0;
        let cJustificados = 0;
        let cLesionados = 0;

        filtrados.forEach(p => {
            if (p.estado === 'Presente') cPresentes++;
            else if (p.estado === 'Falta') cFaltas++;
            else if (p.estado === 'Justificado') cJustificados++;
            else if (p.estado === 'Lesionado') cLesionados++;
        });

        const taxa = total > 0 ? Math.round((cPresentes / total) * 100) : 0;

        if (despKpiTotal) despKpiTotal.textContent = total;
        if (despKpiPresentes) despKpiPresentes.textContent = cPresentes;
        if (despKpiFaltas) despKpiFaltas.textContent = cFaltas;
        if (despKpiJustificados) despKpiJustificados.textContent = cJustificados;
        if (despKpiLesionados) despKpiLesionados.textContent = cLesionados;
        if (despKpiTaxa) despKpiTaxa.textContent = `${taxa}%`;
        if (despCountInfo) despCountInfo.textContent = `${total} registos encontrados`;

        if (filtrados.length === 0) {
            desportivaTableBody.innerHTML = '<tr><td colspan="7" style="padding: 20px; text-align: center; color: var(--text-secondary);">Nenhum registo desportivo corresponde aos filtros aplicados.</td></tr>';
            return;
        }

        const badgeMap = {
            'Presente': '<span style="background: rgba(16, 185, 129, 0.12); color: #047857; font-weight: 700; padding: 3px 10px; border-radius: 4px; font-size: 0.8rem; border: 1px solid rgba(16, 185, 129, 0.3);">🟢 Presente</span>',
            'Falta': '<span style="background: rgba(239, 68, 68, 0.12); color: #dc2626; font-weight: 700; padding: 3px 10px; border-radius: 4px; font-size: 0.8rem; border: 1px solid rgba(239, 68, 68, 0.3);">🔴 Falta</span>',
            'Justificado': '<span style="background: rgba(245, 158, 11, 0.12); color: #d97706; font-weight: 700; padding: 3px 10px; border-radius: 4px; font-size: 0.8rem; border: 1px solid rgba(245, 158, 11, 0.3);">🟡 Justificado</span>',
            'Lesionado': '<span style="background: rgba(99, 102, 241, 0.12); color: #4f46e5; font-weight: 700; padding: 3px 10px; border-radius: 4px; font-size: 0.8rem; border: 1px solid rgba(99, 102, 241, 0.3);">🏥 Lesionado</span>'
        };

        desportivaTableBody.innerHTML = filtrados.map(p => {
            const atl = atletaMap[p.atleta_id] || {};
            const dorsal = atl.equipamento_numero_1 || atl.equipamento_numero_2 || atl.dorsal || '-';
            const escBadge = formatarBadgeEscalaoPresenca(p, atl);
            const badgeHtml = badgeMap[p.estado] || `<span class="badge">${p.estado}</span>`;
            
            return `
                <tr style="border-bottom: 1px solid var(--border-color);">
                    <td style="padding: 10px; font-weight: 600;">${p.data || '-'}</td>
                    <td style="padding: 10px;"><span style="background: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-size: 0.75rem; font-weight: 700;">${p.tipo || 'Treino'}</span></td>
                    <td style="padding: 10px;">${escBadge}</td>
                    <td style="padding: 10px; font-weight: 600;">${atl.nome || `Atleta #${p.atleta_id}`}</td>
                    <td style="padding: 10px; text-align: center;">${dorsal && dorsal !== '-' ? `<span style="background: #0f172a; color: #fff; padding: 2px 7px; border-radius: 4px; font-size: 0.78rem; font-weight: 700; white-space: nowrap; display: inline-block;">${dorsal}</span>` : '<span style="color: var(--text-secondary); opacity: 0.4;">-</span>'}</td>
                    <td style="padding: 10px; text-align: center;">${badgeHtml}</td>
                    <td style="padding: 10px; color: var(--text-secondary); font-size: 0.85rem;">👤 ${p.registado_por || 'Sistema'}</td>
                </tr>
            `;
        }).join('');
    }

    // Eventos de filtro desportivo
    if (despFilterEscalao) despFilterEscalao.addEventListener('change', renderDesportivaTable);
    if (despFilterEstado) despFilterEstado.addEventListener('change', renderDesportivaTable);
    if (despFilterTipo) despFilterTipo.addEventListener('change', renderDesportivaTable);
    if (despFilterData) despFilterData.addEventListener('change', renderDesportivaTable);
    if (despFilterSearch) despFilterSearch.addEventListener('input', renderDesportivaTable);
    if (btnDespClearFilters) {
        btnDespClearFilters.addEventListener('click', () => {
            if (despFilterEscalao) despFilterEscalao.value = '';
            if (despFilterEstado) despFilterEstado.value = '';
            if (despFilterTipo) despFilterTipo.value = '';
            if (despFilterData) despFilterData.value = '';
            if (despFilterSearch) despFilterSearch.value = '';
            renderDesportivaTable();
        });
    }

    // Exportação CSV Desportiva
    if (btnExportDesportivaCsv) {
        btnExportDesportivaCsv.addEventListener('click', () => {
            const atletaMap = {};
            currentAtletas.forEach(a => { atletaMap[a.id] = a; });

            const listaExport = (currentDesportivaFiltrados && currentDesportivaFiltrados.length > 0) ? currentDesportivaFiltrados : currentDesportivaPresencas;
            const headers = ['Data', 'Tipo', 'Escalao', 'Atleta', 'Dorsal', 'Estado', 'Registado_Por'];
            const rows = listaExport.map(p => {
                const atl = atletaMap[p.atleta_id] || {};
                const dorsal = atl.equipamento_numero_1 || atl.equipamento_numero_2 || atl.dorsal || '';
                const escText = formatarTextoEscalaoPresenca(p, atl);
                return [
                    `"${p.data || ''}"`,
                    `"${p.tipo || 'Treino'}"`,
                    `"${escText}"`,
                    `"${(atl.nome || '').replace(/"/g, '""')}"`,
                    `"${dorsal}"`,
                    `"${p.estado || ''}"`,
                    `"${(p.registado_por || '').replace(/"/g, '""')}"`
                ].join(',');
            });

            const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `Relatorio_Assiduidade_BCV_${new Date().toISOString().split('T')[0]}.csv`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        });
    }

    // Exportação PDF Desportiva (Impressão / PDF estruturado)
    if (btnExportDesportivaPdf) {
        btnExportDesportivaPdf.addEventListener('click', () => {
            const atletaMap = {};
            currentAtletas.forEach(a => { atletaMap[a.id] = a; });

            const listaExport = (currentDesportivaFiltrados && currentDesportivaFiltrados.length > 0) ? currentDesportivaFiltrados : currentDesportivaPresencas;
            const dataHoje = new Date().toLocaleDateString('pt-PT');
            const printWin = window.open('', '_blank');
            if (!printWin) {
                alert('Por favor, permita popups para gerar o relatório PDF.');
                return;
            }

            let rowsHtml = '';
            listaExport.forEach(p => {
                const atl = atletaMap[p.atleta_id] || {};
                const dorsal = atl.equipamento_numero_1 || atl.equipamento_numero_2 || atl.dorsal || '-';
                const escText = formatarTextoEscalaoPresenca(p, atl);
                rowsHtml += `
                    <tr>
                        <td style="padding:6px; border:1px solid #ddd;">${p.data || '-'}</td>
                        <td style="padding:6px; border:1px solid #ddd;">${p.tipo || 'Treino'}</td>
                        <td style="padding:6px; border:1px solid #ddd;">${escText}</td>
                        <td style="padding:6px; border:1px solid #ddd; font-weight:600;">${atl.nome || `Atleta #${p.atleta_id}`}</td>
                        <td style="padding:6px; border:1px solid #ddd; text-align:center;">${dorsal}</td>
                        <td style="padding:6px; border:1px solid #ddd; text-align:center; font-weight:bold;">${p.estado}</td>
                        <td style="padding:6px; border:1px solid #ddd;">${p.registado_por || '-'}</td>
                    </tr>
                `;
            });

            printWin.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <title>Relatório de Assiduidade e Presenças - BCV</title>
                    <style>
                        body { font-family: Arial, sans-serif; font-size: 11px; margin: 20px; color: #111; }
                        h1 { font-size: 16px; margin: 0 0 4px; color: #7e22ce; }
                        table { width: 100%; border-collapse: collapse; margin-top: 12px; }
                        th { background: #f1f5f9; padding: 8px 6px; border: 1px solid #ccc; text-align: left; }
                    </style>
                </head>
                <body>
                    <div style="display:flex; justify-content:space-between; align-items:center; border-bottom: 2px solid #7e22ce; padding-bottom: 8px;">
                        <div>
                            <h1>BASKET CLUBE DE VALENÇA</h1>
                            <div>Relatório Geral de Assiduidade, Presenças e Faltas</div>
                        </div>
                        <div style="text-align:right;">
                            <div>Data de Emissão: <strong>${dataHoje}</strong></div>
                            <div>Total Registos: <strong>${currentDesportivaPresencas.length}</strong></div>
                        </div>
                    </div>
                    <table>
                        <thead>
                            <tr>
                                <th>Data</th>
                                <th>Tipo</th>
                                <th>Escalão</th>
                                <th>Atleta</th>
                                <th>Nº</th>
                                <th>Estado</th>
                                <th>Registado Por</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rowsHtml}
                        </tbody>
                    </table>
                    <script>
                        window.onload = function() { window.print(); };
                    </script>
                </body>
                </html>
            `);
            printWin.document.close();
        });
    }

    // ====================================================================
    // 16. GESTÃO FINANCEIRA & TABELA DE PREÇOS
    // ====================================================================
    let currentFinanceiraPagamentos = [];
    const ESCALOES_PADRAO = ['BabyBasket', 'Mini 8', 'Mini 10', 'Mini 12', 'Sub 14', 'Sub 16', 'Sub 18'];
    let tabelaPrecosQuotas = {};
    let descontosAtletasMap = {};
    window.descontosAtletasMap = descontosAtletasMap;

    const btnSubfins = document.querySelectorAll('.btn-subfin');
    const subfinContents = document.querySelectorAll('.subfin-content');

    const finFilterEscalao = document.getElementById('fin-filter-escalao');
    const finFilterMes = document.getElementById('fin-filter-mes');
    const finFilterMetodo = document.getElementById('fin-filter-metodo');
    const finFilterRecebedor = document.getElementById('fin-filter-recebedor');
    const finFilterSearch = document.getElementById('fin-filter-search');
    const btnFinClearFilters = document.getElementById('btn-fin-clear-filters');
    const financeiraTableBody = document.getElementById('financeira-table-body');
    const finCountInfo = document.getElementById('fin-count-info');

    const finKpiTotalArrecadado = document.getElementById('fin-kpi-total-arrecadado');
    const finKpiTotalAnuais = document.getElementById('fin-kpi-total-anuais');
    const finKpiTotalMensalidades = document.getElementById('fin-kpi-total-mensalidades');
    const finKpiTotalProdutos = document.getElementById('fin-kpi-total-produtos');
    const finKpiMetodos = document.getElementById('fin-kpi-metodos');

    const btnOpenModalPagamentoAdmin = document.getElementById('btn-open-modal-pagamento-admin');
    const modalAdminPagamento = document.getElementById('modal-admin-pagamento');
    const formAdminPagamento = document.getElementById('form-admin-pagamento');
    const modalAdminPagamentoTitle = document.getElementById('modal-admin-pagamento-title');
    const adminPagamentoId = document.getElementById('admin-pagamento-id');
    const adminPagamentoAtleta = document.getElementById('admin-pagamento-atleta');
    const adminPagamentoTipo = document.getElementById('admin-pagamento-tipo');
    const adminPagamentoMes = document.getElementById('admin-pagamento-mes');
    const adminPagamentoValor = document.getElementById('admin-pagamento-valor');
    const adminPagamentoMetodo = document.getElementById('admin-pagamento-metodo');
    const adminPagamentoData = document.getElementById('admin-pagamento-data');
    const adminPagamentoRecebedor = document.getElementById('admin-pagamento-recebedor');
    const adminPagamentoNotas = document.getElementById('admin-pagamento-notas');
    const containerAdminPagamentoMes = document.getElementById('container-admin-pagamento-mes');

    const tabelaPrecosTbody = document.getElementById('tabela-precos-tbody');
    const btnSaveTabelaPrecos = document.getElementById('btn-save-tabela-precos');
    const msgTabelaPrecos = document.getElementById('msg-tabela-precos');

    const btnExportFinanceiraCsv = document.getElementById('btn-export-financeira-csv');
    const btnExportFinanceiraPdf = document.getElementById('btn-export-financeira-pdf');

    // Alternância entre Sub-Secções Financeiras
    btnSubfins.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetSub = btn.getAttribute('data-sub');
            btnSubfins.forEach(b => {
                b.classList.remove('active');
                b.style.background = '#f8fafc';
                b.style.color = 'var(--text-primary)';
                b.style.borderColor = 'var(--border-color)';
            });
            btn.classList.add('active');
            btn.style.background = '#7e22ce';
            btn.style.color = '#fff';
            btn.style.borderColor = '#7e22ce';

            subfinContents.forEach(c => c.classList.add('hidden'));
            const content = document.getElementById(targetSub);
            if (content) content.classList.remove('hidden');

            if (targetSub === 'subfin-tabela-precos') {
                loadTabelaPrecos();
            } else if (targetSub === 'subfin-itens-cobranca') {
                loadItensCobranca();
            } else if (targetSub === 'subfin-entregas-tesouraria') {
                loadEntregasTesourariaAdmin();
            } else if (targetSub === 'subfin-descontos') {
                loadAtletasDescontosAdmin();
            }
        });
    });

    async function loadFinanceira() {
        if (!financeiraTableBody) return;
        financeiraTableBody.innerHTML = '<tr><td colspan="9" style="padding: 15px; text-align: center; color: var(--text-secondary);">A carregar pagamentos globais...</td></tr>';

        try {
            // 1. Carregar atletas se necessário
            if (!currentAtletas || currentAtletas.length === 0) {
                const { data: atls } = await supabase.from('atletasbcv').select('*');
                currentAtletas = atls || [];
                window.currentAtletas = currentAtletas;
            }

            // 1.1 Sincronizar descontos de atletas a partir de clube_config e atletasbcv
            try {
                const { data: dRow } = await supabase.from('clube_config').select('dados').eq('chave', 'descontos_atletas').maybeSingle();
                if (dRow && dRow.dados) {
                    descontosAtletasMap = typeof dRow.dados === 'string' ? JSON.parse(dRow.dados) : dRow.dados;
                }
            } catch (_) {}

            (currentAtletas || []).forEach(a => {
                const dConfig = descontosAtletasMap[a.id];
                const dCol = Number(a.desconto_mensalidade || 0);
                a.mes_inicio_quotas = (dConfig && dConfig.mes_inicio) ? dConfig.mes_inicio : '2026-09';
                if (dCol > 0) {
                    a.desconto_mensalidade = dCol;
                    a.desconto_motivo = a.desconto_motivo || 'Desconto 50%';
                    if (!descontosAtletasMap[a.id]) {
                        descontosAtletasMap[a.id] = { atleta_id: a.id, percentagem: dCol, motivo: a.desconto_motivo, mes_inicio: a.mes_inicio_quotas };
                    }
                } else if (dConfig && (Number(dConfig.percentagem) > 0 || (dConfig.mes_inicio && dConfig.mes_inicio > '2026-09'))) {
                    a.desconto_mensalidade = Number(dConfig.percentagem || 0);
                    a.desconto_motivo = dConfig.motivo || (a.desconto_mensalidade > 0 ? 'Desconto 50%' : 'Entrada a Meio da Época');
                } else {
                    a.desconto_mensalidade = 0;
                    a.desconto_motivo = null;
                }
            });

            // 2. Carregar Tabela de Preços configurada
            await loadTabelaPrecos();

            // 3. Carregar todos os pagamentos da época 2026/2027
            const { data: pagamentos, error } = await supabase
                .from('mensalidades')
                .select('*')
                .eq('epoca', '2026/2027')
                .order('data_pagamento', { ascending: false });

            if (error && error.code !== '42P01') throw error;
            currentFinanceiraPagamentos = pagamentos || [];

            // Povoar filtro de recebedores
            if (finFilterRecebedor) {
                const recebedores = [...new Set(currentFinanceiraPagamentos.map(p => p.registado_por).filter(Boolean))];
                finFilterRecebedor.innerHTML = '<option value="">Todos os Recetores</option>' +
                    recebedores.map(r => `<option value="${r}">${r}</option>`).join('');
            }

            renderFinanceiraTable();

        } catch (error) {
            console.error('Erro ao carregar pagamentos financeiros:', error);
            financeiraTableBody.innerHTML = `<tr><td colspan="9" style="padding: 15px; text-align: center; color: #ef4444;">Erro ao carregar pagamentos: ${error.message}</td></tr>`;
        }
    }

    function renderFinanceiraTable() {
        if (!financeiraTableBody) return;

        const cleanFilterEsc = (finFilterEscalao?.value || '').toLowerCase().replace(/[-\s]/g, '').trim();
        const fServico = (finFilterMes?.value || '').trim();
        const fMet = (finFilterMetodo?.value || '').trim();
        const fRec = (finFilterRecebedor?.value || '').trim();
        const fSearch = (finFilterSearch?.value || '').toLowerCase().trim();

        const atletaMap = {};
        (currentAtletas || []).forEach(a => { atletaMap[a.id] = a; });

        let filtrados = currentFinanceiraPagamentos.filter(p => {
            const atleta = atletaMap[p.atleta_id] || {};
            const cleanAtletaEsc = (atleta.escalao || p.escalao || '').toLowerCase().replace(/[-\s]/g, '').trim();
            const cleanEq1 = (atleta.equipabcv1 || '').toLowerCase().replace(/[-\s]/g, '').trim();
            const cleanEq2 = (atleta.equipabcv2 || '').toLowerCase().replace(/[-\s]/g, '').trim();
            const cleanFpb = (atleta.equipafpb || '').toLowerCase().replace(/[-\s]/g, '').trim();
            const atlNome = (atleta.nome || '').toLowerCase();

            // 1. Filtro de Escalão (resiliente e bidirecional a variações de grafia e sensível ao género quando especificado)
            if (cleanFilterEsc) {
                const filterIsMasc = cleanFilterEsc.includes('masc');
                const filterIsFem = cleanFilterEsc.includes('fem');
                const baseFilter = cleanFilterEsc.replace(/masculin[oa]|feminin[oa]|masc|fem/gi, '').trim();

                const atletaSexo = (atleta.sexo || '').toUpperCase();
                const isAtletaMasc = atletaSexo === 'M' || atletaSexo.startsWith('MASC');
                const isAtletaFem = atletaSexo === 'F' || atletaSexo.startsWith('FEM');

                if (filterIsMasc && !isAtletaMasc) return false;
                if (filterIsFem && !isAtletaFem) return false;

                const baseAtletaEsc = cleanAtletaEsc.replace(/masculin[oa]|feminin[oa]|masc|fem/gi, '').trim();
                const baseFpb = cleanFpb.replace(/masculin[oa]|feminin[oa]|masc|fem/gi, '').trim();

                const matchEsc = baseAtletaEsc.includes(baseFilter) || baseFilter.includes(baseAtletaEsc) ||
                                 baseFpb.includes(baseFilter);
                if (!matchEsc) return false;
            }

            // 2. Filtro de Serviço / Quota / Produto
            if (fServico) {
                const cat = (p.categoria || '').toLowerCase();
                const desc = (p.descricao || '').toLowerCase();
                const mes = (p.mes || '').toUpperCase();

                if (fServico === 'QUOTAS_TODAS') {
                    if (cat !== 'mensalidade' && mes === 'PRODUTO') return false;
                } else if (fServico === 'ANUAL') {
                    if (mes !== 'ANUAL' && !desc.includes('anual')) return false;
                } else if (fServico === 'BIANUAL') {
                    if (mes !== 'BIANUAL' && !desc.includes('bianual')) return false;
                } else if (fServico === 'MENSAL_REGULAR') {
                    if (mes === 'ANUAL' || mes === 'BIANUAL' || mes === 'PRODUTO' || cat !== 'mensalidade') return false;
                } else if (fServico === 'PRODUTOS_TODOS') {
                    if (cat === 'mensalidade' && mes !== 'PRODUTO') return false;
                } else if (fServico === 'SEGURO') {
                    if (!cat.includes('inscri') && !cat.includes('seguro') && !desc.includes('seguro') && !desc.includes('inscri')) return false;
                } else if (fServico === 'EQUIPAMENTO') {
                    if (!cat.includes('equip') && !desc.includes('equip')) return false;
                } else if (fServico === 'EXAME') {
                    if (!cat.includes('exame') && !cat.includes('médic') && !cat.includes('medic') && !desc.includes('exame') && !desc.includes('emd')) return false;
                } else if (fServico === 'OUTRO') {
                    const isKnownProduct = cat.includes('inscri') || cat.includes('seguro') || cat.includes('equip') || cat.includes('exame') || cat.includes('médic') || cat.includes('medic') || cat === 'mensalidade';
                    if (!cat.includes('outro') && isKnownProduct) return false;
                } else {
                    // Mês específico (ex: '2026-09')
                    if (p.mes !== fServico) return false;
                }
            }

            // 3. Filtro de Método de Pagamento
            if (fMet && p.metodo_pagamento !== fMet) return false;

            // 4. Filtro de Quem Recebeu
            if (fRec && p.registado_por !== fRec) return false;

            // 5. Pesquisa por Nome do Atleta
            if (fSearch && !atlNome.includes(fSearch)) return false;

            return true;
        });

        // Totais e KPIs
        let totalArrecadado = 0;
        let totalAnuais = 0;
        let totalMensalidades = 0;
        let totalProdutos = 0;

        filtrados.forEach(p => {
            const val = Number(p.valor || 0);
            totalArrecadado += val;

            const cat = (p.categoria || '').toLowerCase();
            const mes = (p.mes || '').toUpperCase();
            const desc = (p.descricao || '').toLowerCase();

            const isProduto = mes === 'PRODUTO' || 
                              cat.includes('exame') || cat.includes('médic') || cat.includes('medic') ||
                              cat.includes('seguro') || cat.includes('inscri') ||
                              cat.includes('equip') || cat.includes('outro') ||
                              cat === 'produto';

            if (isProduto) {
                totalProdutos += val;
            } else if (mes === 'ANUAL' || cat === 'quota anual' || desc.includes('anual')) {
                totalAnuais += val;
            } else {
                totalMensalidades += val;
            }
        });

        if (finKpiTotalArrecadado) finKpiTotalArrecadado.textContent = `${totalArrecadado.toFixed(2)} €`;
        if (finKpiTotalAnuais) finKpiTotalAnuais.textContent = `${totalAnuais.toFixed(2)} €`;
        if (finKpiTotalMensalidades) finKpiTotalMensalidades.textContent = `${totalMensalidades.toFixed(2)} €`;
        if (finKpiTotalProdutos) finKpiTotalProdutos.textContent = `${totalProdutos.toFixed(2)} €`;
        if (finKpiMetodos) {
            finKpiMetodos.innerHTML = `💵 100% Dinheiro (${totalArrecadado.toFixed(0)}€)`;
        }
        if (finCountInfo) finCountInfo.textContent = `${filtrados.length} pagamentos registados`;

        if (filtrados.length === 0) {
            financeiraTableBody.innerHTML = '<tr><td colspan="9" style="padding: 20px; text-align: center; color: var(--text-secondary);">Nenhum pagamento corresponde aos filtros selecionados.</td></tr>';
            return;
        }

        financeiraTableBody.innerHTML = filtrados.map(p => {
            const atl = atletaMap[p.atleta_id] || {};
            const escFinal = atl.escalao || '-';
            const isAnual = p.mes === 'ANUAL';
            const cat = p.categoria || 'Mensalidade';

            let conceitoHtml = '';
            if (cat === 'Equipamento') {
                conceitoHtml = `<span style="background: rgba(2, 132, 199, 0.12); color: #0284c7; font-weight: 700; padding: 2px 8px; border-radius: 4px; font-size: 0.75rem; border: 1px solid rgba(2, 132, 199, 0.3);">🎽 ${p.descricao || 'Equipamento'}</span>`;
            } else if (cat === 'Exame Médico') {
                conceitoHtml = `<span style="background: rgba(16, 185, 129, 0.12); color: #059669; font-weight: 700; padding: 2px 8px; border-radius: 4px; font-size: 0.75rem; border: 1px solid rgba(16, 185, 129, 0.3);">🩺 ${p.descricao || 'Exame Médico'}</span>`;
            } else if (cat === 'Inscrição' || cat === 'Seguro') {
                conceitoHtml = `<span style="background: rgba(14, 165, 233, 0.12); color: #0284c7; font-weight: 700; padding: 2px 8px; border-radius: 4px; font-size: 0.75rem; border: 1px solid rgba(14, 165, 233, 0.3);">🛡️ ${p.descricao || 'Inscrição / Seguro'}</span>`;
            } else if (cat === 'Outro') {
                conceitoHtml = `<span style="background: rgba(245, 158, 11, 0.12); color: #d97706; font-weight: 700; padding: 2px 8px; border-radius: 4px; font-size: 0.75rem; border: 1px solid rgba(245, 158, 11, 0.3);">📦 ${p.descricao || 'Outro'}</span>`;
            } else if (isAnual) {
                conceitoHtml = '<span style="background: rgba(126, 34, 206, 0.12); color: #7e22ce; font-weight: 700; padding: 2px 8px; border-radius: 4px; font-size: 0.75rem; border: 1px solid rgba(126, 34, 206, 0.3);">⭐ Quota Anual Completa</span>';
            } else if (p.mes === 'BIANUAL') {
                conceitoHtml = '<span style="background: rgba(22, 163, 74, 0.12); color: #16a34a; font-weight: 700; padding: 2px 8px; border-radius: 4px; font-size: 0.75rem; border: 1px solid rgba(22, 163, 74, 0.3);">🌿 Quota Bianual</span>';
            } else if (p.descricao) {
                conceitoHtml = `<span style="background: #f1f5f9; padding: 2px 8px; border-radius: 4px; font-size: 0.78rem; font-weight: 600;">🏷️ ${p.descricao}</span>`;
            } else {
                conceitoHtml = `<span style="background: #f1f5f9; padding: 2px 8px; border-radius: 4px; font-size: 0.78rem; font-weight: 600;">📅 ${p.mes || 'Mensalidade'}</span>`;
            }

            const metHtml = '💵 Dinheiro';

            return `
                <tr style="border-bottom: 1px solid var(--border-color);">
                    <td style="padding: 10px; font-weight: 600;">${p.data_pagamento || '-'}</td>
                    <td style="padding: 10px; font-weight: 700;">${atl.nome || `Atleta #${p.atleta_id}`}</td>
                    <td style="padding: 10px;"><span style="background: rgba(126, 34, 206, 0.08); color: #7e22ce; padding: 3px 8px; border-radius: 4px; font-size: 0.8rem; font-weight: 700; white-space: nowrap;">${escFinal}</span></td>
                    <td style="padding: 10px;">${conceitoHtml}</td>
                    <td style="padding: 10px; text-align: right; font-weight: 800; color: #059669;">${Number(p.valor || 0).toFixed(2)} €</td>
                    <td style="padding: 10px; font-size: 0.85rem;">${metHtml}</td>
                    <td style="padding: 10px; font-weight: 600; color: var(--text-primary);">👤 ${p.registado_por || '-'}</td>
                    <td style="padding: 10px; color: var(--text-secondary); font-size: 0.8rem;">${p.notas || '-'}</td>
                    <td style="padding: 10px; text-align: center; white-space: nowrap;">
                        <button class="btn-action" title="Editar Pagamento" onclick="window.editAdminPagamento(${p.id})">✏️</button>
                        <button class="btn-action delete" title="Anular Pagamento" onclick="window.deleteAdminPagamento(${p.id})">🗑️</button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    // Filtros Financeiros
    if (finFilterEscalao) finFilterEscalao.addEventListener('change', renderFinanceiraTable);
    if (finFilterMes) finFilterMes.addEventListener('change', renderFinanceiraTable);
    if (finFilterMetodo) finFilterMetodo.addEventListener('change', renderFinanceiraTable);
    if (finFilterRecebedor) finFilterRecebedor.addEventListener('change', renderFinanceiraTable);
    if (finFilterSearch) finFilterSearch.addEventListener('input', renderFinanceiraTable);
    if (btnFinClearFilters) {
        btnFinClearFilters.addEventListener('click', () => {
            if (finFilterEscalao) finFilterEscalao.value = '';
            if (finFilterMes) finFilterMes.value = '';
            if (finFilterMetodo) finFilterMetodo.value = '';
            if (finFilterRecebedor) finFilterRecebedor.value = '';
            if (finFilterSearch) finFilterSearch.value = '';
            renderFinanceiraTable();
        });
    }

    // Gestão da Tabela de Preços de Quotas por Escalão (Mensal, Bianual e Anual)
    async function loadTabelaPrecos() {
        // 1. Tentar carregar de cache local para exibição instantânea
        try {
            const localCached = localStorage.getItem('bcv_tabela_quotas');
            if (localCached) {
                const parsed = JSON.parse(localCached);
                if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
                    tabelaPrecosQuotas = parsed;
                    renderTabelaPrecos();
                }
            }
        } catch (_) {}

        // 2. Consultar base de dados Supabase
        try {
            const { data: configRow, error } = await supabase
                .from('clube_config')
                .select('*')
                .eq('chave', 'tabela_quotas')
                .maybeSingle();

            if (error) console.warn('Aviso ao consultar clube_config para tabela_quotas:', error);

            if (configRow && configRow.dados) {
                tabelaPrecosQuotas = typeof configRow.dados === 'string' ? JSON.parse(configRow.dados) : configRow.dados;
                try { localStorage.setItem('bcv_tabela_quotas', JSON.stringify(tabelaPrecosQuotas)); } catch (_) {}
            } else if (!tabelaPrecosQuotas || Object.keys(tabelaPrecosQuotas).length === 0) {
                // Valores padrão se não existir na BD nem na cache
                tabelaPrecosQuotas = {};
                ESCALOES_PADRAO.forEach(esc => {
                    tabelaPrecosQuotas[esc] = esc === 'BabyBasket' 
                        ? { mensal: 0.00, bianual: 0.00, anual: 0.00 }
                        : { mensal: 25.00, bianual: 120.00, anual: 230.00 };
                });
            }
            renderTabelaPrecos();
        } catch (e) {
            console.warn('Erro ao carregar tabela de quotas da BD:', e);
            if (!tabelaPrecosQuotas || Object.keys(tabelaPrecosQuotas).length === 0) {
                tabelaPrecosQuotas = {};
                ESCALOES_PADRAO.forEach(esc => {
                    tabelaPrecosQuotas[esc] = esc === 'BabyBasket' 
                        ? { mensal: 0.00, bianual: 0.00, anual: 0.00 }
                        : { mensal: 25.00, bianual: 120.00, anual: 230.00 };
                });
            }
            renderTabelaPrecos();
        }
    }

    function renderTabelaPrecos() {
        if (!tabelaPrecosTbody) return;
        tabelaPrecosTbody.innerHTML = ESCALOES_PADRAO.map(esc => {
            const cfg = tabelaPrecosQuotas[esc] || {};
            const isBaby = esc === 'BabyBasket';
            const mVal = (cfg.mensal !== undefined && cfg.mensal !== null) ? Number(cfg.mensal) : (isBaby ? 0.00 : 25.00);
            const bVal = (cfg.bianual !== undefined && cfg.bianual !== null) ? Number(cfg.bianual) : (isBaby ? 0.00 : 120.00);
            const aVal = (cfg.anual !== undefined && cfg.anual !== null) ? Number(cfg.anual) : (isBaby ? 0.00 : 230.00);

            return `
                <tr style="border-bottom: 1px solid var(--border-color);">
                    <td style="padding: 10px; font-weight: 700;">${esc}</td>
                    <td style="padding: 10px;">
                        <input type="number" step="0.01" min="0" class="admin-input input-preco-mensal" data-escalao="${esc}" value="${mVal.toFixed(2)}" style="margin: 0; width: 130px;">
                    </td>
                    <td style="padding: 10px;">
                        <input type="number" step="0.01" min="0" class="admin-input input-preco-bianual" data-escalao="${esc}" value="${bVal.toFixed(2)}" style="margin: 0; width: 130px;">
                    </td>
                    <td style="padding: 10px;">
                        <input type="number" step="0.01" min="0" class="admin-input input-preco-anual" data-escalao="${esc}" value="${aVal.toFixed(2)}" style="margin: 0; width: 130px;">
                    </td>
                </tr>
            `;
        }).join('');
    }

    if (btnSaveTabelaPrecos) {
        btnSaveTabelaPrecos.addEventListener('click', async () => {
            btnSaveTabelaPrecos.textContent = 'A guardar...';
            btnSaveTabelaPrecos.disabled = true;

            const novaTabela = {};
            document.querySelectorAll('.input-preco-mensal').forEach(inp => {
                const esc = inp.getAttribute('data-escalao');
                if (!novaTabela[esc]) novaTabela[esc] = {};
                const val = parseFloat(inp.value);
                novaTabela[esc].mensal = (!isNaN(val) && val >= 0) ? Number(val.toFixed(2)) : 0.00;
            });

            document.querySelectorAll('.input-preco-bianual').forEach(inp => {
                const esc = inp.getAttribute('data-escalao');
                if (!novaTabela[esc]) novaTabela[esc] = {};
                const val = parseFloat(inp.value);
                novaTabela[esc].bianual = (!isNaN(val) && val >= 0) ? Number(val.toFixed(2)) : 0.00;
            });

            document.querySelectorAll('.input-preco-anual').forEach(inp => {
                const esc = inp.getAttribute('data-escalao');
                if (!novaTabela[esc]) novaTabela[esc] = {};
                const val = parseFloat(inp.value);
                novaTabela[esc].anual = (!isNaN(val) && val >= 0) ? Number(val.toFixed(2)) : 0.00;
            });

            tabelaPrecosQuotas = novaTabela;
            try { localStorage.setItem('bcv_tabela_quotas', JSON.stringify(novaTabela)); } catch (_) {}

            try {
                const { error } = await supabase
                    .from('clube_config')
                    .upsert({
                        chave: 'tabela_quotas',
                        dados: novaTabela,
                        updated_at: new Date().toISOString()
                    }, { onConflict: 'chave' });

                if (error) throw error;

                // Tentar guardar em configuracoes_clube como salvaguarda
                try {
                    await supabase.from('configuracoes_clube').upsert({
                        chave: 'tabela_quotas',
                        dados: novaTabela,
                        valor: novaTabela,
                        updated_at: new Date().toISOString()
                    }, { onConflict: 'chave' });
                } catch (_) {}

                renderTabelaPrecos();

                if (msgTabelaPrecos) {
                    msgTabelaPrecos.textContent = '✅ Tabela de preços guardada com sucesso!';
                    msgTabelaPrecos.style.color = '#10b981';
                    msgTabelaPrecos.classList.remove('hidden');
                    setTimeout(() => msgTabelaPrecos.classList.add('hidden'), 4000);
                }
            } catch (err) {
                console.error('Erro ao guardar tabela de quotas:', err);
                if (msgTabelaPrecos) {
                    msgTabelaPrecos.textContent = '❌ Erro ao guardar: ' + err.message;
                    msgTabelaPrecos.style.color = '#ef4444';
                    msgTabelaPrecos.classList.remove('hidden');
                }
            } finally {
                btnSaveTabelaPrecos.textContent = '💾 Guardar Tabela de Preços';
                btnSaveTabelaPrecos.disabled = false;
            }
        });
    }

    // ====================================================================
    // GESTÃO DE PRODUTOS & ITENS DE COBRANÇA (Admin)
    // ====================================================================
    let currentItensCobranca = [];
    const itensCobrancaTbody = document.getElementById('itens-cobranca-tbody');
    const btnToggleNovoItemCobranca = document.getElementById('btn-toggle-novo-item-cobranca');
    const formNovoItemCobrancaContainer = document.getElementById('form-novo-item-cobranca-container');
    const formNovoItemCobranca = document.getElementById('form-novo-item-cobranca');
    const btnCancelNovoItem = document.getElementById('btn-cancel-novo-item');
    const formItemCobrancaTitulo = document.getElementById('form-item-cobranca-titulo');
    const btnSubmitItemCobranca = document.getElementById('btn-submit-item-cobranca');
    const novoItemId = document.getElementById('novo-item-id');
    const novoItemAtivo = document.getElementById('novo-item-ativo');

    function resetItemCobrancaForm() {
        if (formNovoItemCobranca) formNovoItemCobranca.reset();
        if (novoItemId) novoItemId.value = '';
        if (novoItemAtivo) novoItemAtivo.value = 'true';
        if (formItemCobrancaTitulo) formItemCobrancaTitulo.textContent = '➕ Adicionar Item de Cobrança';
        if (btnSubmitItemCobranca) {
            btnSubmitItemCobranca.textContent = 'Guardar Item';
            btnSubmitItemCobranca.style.background = '#7e22ce';
        }
    }

    if (btnToggleNovoItemCobranca) {
        btnToggleNovoItemCobranca.addEventListener('click', () => {
            const isHidden = formNovoItemCobrancaContainer.style.display === 'none';
            if (isHidden) {
                resetItemCobrancaForm();
                formNovoItemCobrancaContainer.style.display = 'block';
                formNovoItemCobrancaContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            } else {
                formNovoItemCobrancaContainer.style.display = 'none';
            }
        });
    }

    if (btnCancelNovoItem) {
        btnCancelNovoItem.addEventListener('click', () => {
            resetItemCobrancaForm();
            formNovoItemCobrancaContainer.style.display = 'none';
        });
    }

    async function loadItensCobranca() {
        if (!itensCobrancaTbody) return;
        itensCobrancaTbody.innerHTML = '<tr><td colspan="6" style="padding: 15px; text-align: center; color: var(--text-secondary);">A carregar itens de cobrança...</td></tr>';
        try {
            const { data, error } = await supabase
                .from('itens_cobranca')
                .select('*')
                .eq('epoca', '2026/2027')
                .order('created_at', { ascending: true });

            if (error) {
                if (error.code === '42P01' || error.code === 'PGRST205' || (error.message && error.message.includes('not find the table'))) {
                    itensCobrancaTbody.innerHTML = `<tr><td colspan="6" style="padding: 20px; text-align: center; color: #b45309; background: #fffbeb;">⚠️ Tabela <strong>itens_cobranca</strong> pendente. Execute o script <code>setup_pagamentos_itens.sql</code> no SQL Editor do Supabase.</td></tr>`;
                    return;
                }
                throw error;
            }
            currentItensCobranca = data || [];
            renderItensCobranca();
        } catch (err) {
            console.error('Erro ao carregar itens de cobrança:', err);
            itensCobrancaTbody.innerHTML = `<tr><td colspan="6" style="padding: 15px; text-align: center; color: #ef4444;">Erro ao carregar itens: ${err.message}</td></tr>`;
        }
    }

    function renderItensCobranca() {
        if (!itensCobrancaTbody) return;
        if (currentItensCobranca.length === 0) {
            itensCobrancaTbody.innerHTML = '<tr><td colspan="6" style="padding: 20px; text-align: center; color: var(--text-secondary);">Nenhum item ou produto de cobrança configurado. Clique em "➕ Novo Item" para criar.</td></tr>';
            return;
        }

        const catIcons = {
            'Equipamento': '🎽',
            'Exame Médico': '🩺',
            'Inscrição': '📋',
            'Torneio': '🏆',
            'Outro': '📦'
        };

        itensCobrancaTbody.innerHTML = currentItensCobranca.map(item => {
            const icon = catIcons[item.categoria] || '📦';
            const statusHtml = item.ativo !== false 
                ? '<span style="background: rgba(22, 163, 74, 0.12); color: #16a34a; padding: 2px 8px; border-radius: 4px; font-weight: 700; font-size: 0.78rem;">Ativo</span>'
                : '<span style="background: rgba(148, 163, 184, 0.2); color: #64748b; padding: 2px 8px; border-radius: 4px; font-weight: 600; font-size: 0.78rem;">Inativo</span>';

            return `
                <tr style="border-bottom: 1px solid var(--border-color);">
                    <td style="padding: 10px;">
                        <strong>${escapeHtml(item.titulo)}</strong>
                        ${item.descricao ? `<div style="font-size: 0.78rem; color: var(--text-secondary); margin-top: 2px;">${escapeHtml(item.descricao)}</div>` : ''}
                    </td>
                    <td style="padding: 10px;">${icon} ${escapeHtml(item.categoria)}</td>
                    <td style="padding: 10px;"><span style="background: #f1f5f9; padding: 2px 8px; border-radius: 4px; font-size: 0.8rem; font-weight: 600;">${escapeHtml(item.escalao || 'Todos')}</span></td>
                    <td style="padding: 10px; text-align: right; font-weight: 700; color: #16a34a; font-size: 0.95rem;">${Number(item.valor || 0).toFixed(2)} €</td>
                    <td style="padding: 10px; text-align: center;">${statusHtml}</td>
                    <td style="padding: 10px; text-align: center; white-space: nowrap;">
                        <button type="button" onclick="window.editItemCobranca(${item.id})" title="Editar Produto / Preço" style="background: #eff6ff; border: 1px solid #bfdbfe; color: #0284c7; cursor: pointer; font-size: 0.85rem; font-weight: 600; border-radius: 6px; padding: 4px 8px; margin-right: 6px; transition: all 0.2s;">✏️ Editar</button>
                        <button type="button" onclick="window.deleteItemCobranca(${item.id})" title="Eliminar" style="background: #fef2f2; border: 1px solid #fecaca; color: #ef4444; cursor: pointer; font-size: 0.85rem; border-radius: 6px; padding: 4px 8px; transition: all 0.2s;">🗑️</button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    window.editItemCobranca = function(id) {
        const item = currentItensCobranca.find(i => Number(i.id) === Number(id));
        if (!item) return;

        if (novoItemId) novoItemId.value = item.id;
        const inputTitulo = document.getElementById('novo-item-titulo');
        const selectCategoria = document.getElementById('novo-item-categoria');
        const selectEscalao = document.getElementById('novo-item-escalao');
        const inputValor = document.getElementById('novo-item-valor');

        if (inputTitulo) inputTitulo.value = item.titulo || '';
        if (selectCategoria) selectCategoria.value = item.categoria || 'Equipamento';
        if (selectEscalao) selectEscalao.value = item.escalao || 'Todos';
        if (inputValor) inputValor.value = Number(item.valor || 0).toFixed(2);
        if (novoItemAtivo) novoItemAtivo.value = item.ativo !== false ? 'true' : 'false';

        if (formItemCobrancaTitulo) formItemCobrancaTitulo.textContent = `✏️ Editar Item: ${item.titulo || ''}`;
        if (btnSubmitItemCobranca) {
            btnSubmitItemCobranca.textContent = '💾 Atualizar Produto';
            btnSubmitItemCobranca.style.background = '#0284c7';
        }

        if (formNovoItemCobrancaContainer) {
            formNovoItemCobrancaContainer.style.display = 'block';
            formNovoItemCobrancaContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    };

    if (formNovoItemCobranca) {
        formNovoItemCobranca.addEventListener('submit', async (e) => {
            e.preventDefault();
            const editId = novoItemId && novoItemId.value ? parseInt(novoItemId.value, 10) : null;
            const titulo = document.getElementById('novo-item-titulo').value.trim();
            const categoria = document.getElementById('novo-item-categoria').value;
            const escalao = document.getElementById('novo-item-escalao').value;
            const rawValor = parseFloat(document.getElementById('novo-item-valor').value);
            const ativo = novoItemAtivo ? (novoItemAtivo.value === 'true') : true;

            if (!titulo || isNaN(rawValor) || rawValor < 0) {
                alert("Por favor indique um título e um valor válido em euros (€).");
                return;
            }

            const valor = Number(rawValor.toFixed(2));

            try {
                if (btnSubmitItemCobranca) {
                    btnSubmitItemCobranca.disabled = true;
                    btnSubmitItemCobranca.textContent = 'A guardar...';
                }

                if (editId) {
                    const { data, error } = await supabase
                        .from('itens_cobranca')
                        .update({
                            titulo,
                            categoria,
                            escalao,
                            valor,
                            ativo
                        })
                        .eq('id', editId)
                        .select();

                    if (error) throw error;
                    if (data && data[0]) {
                        const idx = currentItensCobranca.findIndex(i => i.id === editId);
                        if (idx !== -1) currentItensCobranca[idx] = data[0];
                    }
                    alert("Item de cobrança atualizado com sucesso!");
                } else {
                    const { data, error } = await supabase
                        .from('itens_cobranca')
                        .insert([{
                            titulo,
                            categoria,
                            escalao,
                            valor,
                            epoca: '2026/2027',
                            ativo
                        }])
                        .select();

                    if (error) throw error;
                    if (data && data[0]) currentItensCobranca.push(data[0]);
                    alert("Item de cobrança criado com sucesso!");
                }

                renderItensCobranca();
                resetItemCobrancaForm();
                if (formNovoItemCobrancaContainer) formNovoItemCobrancaContainer.style.display = 'none';
            } catch (err) {
                alert("Erro ao guardar item de cobrança: " + err.message);
            } finally {
                if (btnSubmitItemCobranca) {
                    btnSubmitItemCobranca.disabled = false;
                    btnSubmitItemCobranca.textContent = editId ? '💾 Atualizar Produto' : 'Guardar Item';
                    btnSubmitItemCobranca.style.background = editId ? '#0284c7' : '#7e22ce';
                }
            }
        });
    }

    window.deleteItemCobranca = async function(id) {
        if (!confirm("Tem a certeza que deseja eliminar este item de cobrança?")) return;
        try {
            const { error } = await supabase.from('itens_cobranca').delete().eq('id', id);
            if (error) throw error;
            currentItensCobranca = currentItensCobranca.filter(i => i.id !== id);
            renderItensCobranca();
        } catch (err) {
            alert("Erro ao eliminar: " + err.message);
        }
    };

    // ====================================================================
    // AUDITORIA DE ENTREGAS À TESOURARIA (ADMIN)
    // ====================================================================
    let currentAdminEntregas = [];
    const adminTesKpiTotalEntregue = document.getElementById('admin-tes-kpi-total-entregue');
    const adminTesKpiTotalCobrado = document.getElementById('admin-tes-kpi-total-cobrado');
    const adminTesKpiSaldoPendente = document.getElementById('admin-tes-kpi-saldo-pendente');
    const adminTesKpiContagem = document.getElementById('admin-tes-kpi-contagem');
    const adminTesFilterEscalao = document.getElementById('admin-tes-filter-escalao');
    const adminTesFilterSearch = document.getElementById('admin-tes-filter-search');
    const btnAdminTesRefresh = document.getElementById('btn-admin-tes-refresh');
    const adminTesourariaTbody = document.getElementById('admin-tesouraria-tbody');

    async function loadEntregasTesourariaAdmin() {
        if (!adminTesourariaTbody) return;
        adminTesourariaTbody.innerHTML = '<tr><td colspan="7" style="padding: 20px; text-align: center; color: var(--text-secondary);">A carregar movimentos de tesouraria...</td></tr>';

        try {
            // 1. Carregar entregas da época 2026/2027
            const { data: entregas, error: eErr } = await supabase
                .from('entregas_tesouraria')
                .select('*')
                .eq('epoca', '2026/2027')
                .order('data_entrega', { ascending: false })
                .order('id', { ascending: false });

            if (eErr) {
                if (eErr.code === '42P01' || eErr.code === 'PGRST205' || (eErr.message && eErr.message.includes('not find the table'))) {
                    adminTesourariaTbody.innerHTML = `<tr><td colspan="7" style="padding: 25px; text-align: center; color: #b45309; background: #fffbeb;">⚠️ Tabela <strong>entregas_tesouraria</strong> pendente no Supabase.<br>Por favor execute o script <code>setup_movimentos_tesouraria.sql</code> no SQL Editor.</td></tr>`;
                    return;
                }
                throw eErr;
            }

            currentAdminEntregas = entregas || [];

            // 2. Carregar total de pagamentos em dinheiro cobrados na época para calcular saldo em posse global
            const { data: pagsDinheiro } = await supabase
                .from('mensalidades')
                .select('valor, metodo_pagamento')
                .eq('epoca', '2026/2027');

            let totalDinheiroCobrado = 0;
            (pagsDinheiro || []).forEach(p => {
                totalDinheiroCobrado += Number(p.valor || 0);
            });

            let totalEntregue = 0;
            currentAdminEntregas.forEach(ent => {
                totalEntregue += Number(ent.valor || 0);
            });

            const saldoPendente = Math.max(0, totalDinheiroCobrado - totalEntregue);

            if (adminTesKpiTotalEntregue) adminTesKpiTotalEntregue.textContent = `${totalEntregue.toFixed(2)} €`;
            if (adminTesKpiTotalCobrado) adminTesKpiTotalCobrado.textContent = `${totalDinheiroCobrado.toFixed(2)} €`;
            if (adminTesKpiSaldoPendente) adminTesKpiSaldoPendente.textContent = `${saldoPendente.toFixed(2)} €`;
            if (adminTesKpiContagem) adminTesKpiContagem.textContent = currentAdminEntregas.length;

            renderEntregasTesourariaAdmin();

        } catch (err) {
            console.error("Erro ao carregar entregas tesouraria:", err);
            adminTesourariaTbody.innerHTML = `<tr><td colspan="7" style="padding: 15px; text-align: center; color: #ef4444;">Erro ao carregar: ${err.message}</td></tr>`;
        }
    }

    function renderEntregasTesourariaAdmin() {
        if (!adminTesourariaTbody) return;

        const escFiltro = adminTesFilterEscalao?.value || 'todos';
        const searchFiltro = (adminTesFilterSearch?.value || '').toLowerCase().trim();

        const filtradas = currentAdminEntregas.filter(ent => {
            if (escFiltro !== 'todos') {
                const entEsc = ent.escalao || '';
                if (!entEsc.toLowerCase().includes(escFiltro.toLowerCase())) return false;
            }
            if (searchFiltro) {
                const haystack = `${ent.responsavel_nome || ''} ${ent.entregue_a || ''} ${ent.recibo_codigo || ''} ${ent.notas || ''} ${ent.escalao || ''}`.toLowerCase();
                if (!haystack.includes(searchFiltro)) return false;
            }
            return true;
        });

        if (filtradas.length === 0) {
            adminTesourariaTbody.innerHTML = `<tr><td colspan="7" style="padding: 25px; text-align: center; color: var(--text-secondary);">Nenhuma entrega encontrada para os filtros selecionados.</td></tr>`;
            return;
        }

        adminTesourariaTbody.innerHTML = filtradas.map(ent => {
            const dataFmt = ent.data_entrega || '-';
            const valorFmt = Number(ent.valor || 0).toFixed(2);
            const recibo = ent.recibo_codigo || `REC-${ent.id}`;
            const responsavel = ent.responsavel_nome || ent.responsavel_email || 'Responsável';
            const destinatario = ent.entregue_a || 'Tesouraria BCV';
            const notas = ent.notas ? escapeHtml(ent.notas) : '-';

            return `
                <tr style="border-bottom: 1px solid var(--border-color);">
                    <td style="padding: 10px; font-weight: 600;">${dataFmt}</td>
                    <td style="padding: 10px;"><span style="background: #f1f5f9; padding: 2px 8px; border-radius: 4px; font-size: 0.8rem; font-weight: 600;">${escapeHtml(ent.escalao || '-')}</span></td>
                    <td style="padding: 10px; font-weight: 600; color: var(--text-primary);">${escapeHtml(responsavel)}</td>
                    <td style="padding: 10px; color: #047857; font-weight: 600;">${escapeHtml(destinatario)}</td>
                    <td style="padding: 10px; font-weight: 800; color: #059669;">${valorFmt} €</td>
                    <td style="padding: 10px;">
                        <span style="font-family: monospace; font-size: 0.78rem; color: #059669; background: #ecfdf5; padding: 2px 6px; border-radius: 4px; border: 1px solid #a7f3d0;">${escapeHtml(recibo)}</span>
                    </td>
                    <td style="padding: 10px; font-size: 0.82rem; color: var(--text-secondary); max-width: 220px;">${notas}</td>
                </tr>
            `;
        }).join('');
    }

    if (adminTesFilterEscalao) adminTesFilterEscalao.addEventListener('change', renderEntregasTesourariaAdmin);
    if (adminTesFilterSearch) adminTesFilterSearch.addEventListener('input', renderEntregasTesourariaAdmin);
    if (btnAdminTesRefresh) btnAdminTesRefresh.addEventListener('click', loadEntregasTesourariaAdmin);

    // ====================================================================
    // GESTÃO DE ATLETAS COM DESCONTO EM MENSALIDADES (ADMIN)
    // ====================================================================
    const adminDescKpiTotal = document.getElementById('admin-desc-kpi-total');
    const adminDescKpiPoupanca = document.getElementById('admin-desc-kpi-poupanca');
    const adminDescFilterEscalao = document.getElementById('admin-desc-filter-escalao');
    const adminDescFilterSearch = document.getElementById('admin-desc-filter-search');
    const btnAdminDescRefresh = document.getElementById('btn-admin-desc-refresh');
    const adminDescontosTbody = document.getElementById('admin-descontos-tbody');
    const btnAbrirModalAtribuirDesconto = document.getElementById('btn-abrir-modal-atribuir-desconto');
    const modalAtribuirDesconto = document.getElementById('modal-atribuir-desconto');
    const formAtribuirDesconto = document.getElementById('form-atribuir-desconto');
    const descontoEditAtletaId = document.getElementById('desconto-edit-atleta-id');
    const descontoSelectAtleta = document.getElementById('desconto-select-atleta');
    const descontoSelectPercentagem = document.getElementById('desconto-select-percentagem');
    const descontoSelectMesInicio = document.getElementById('desconto-select-mes-inicio');
    const descontoSelectMotivoPadrao = document.getElementById('desconto-select-motivo-padrao');
    const descontoInputMotivo = document.getElementById('desconto-input-motivo');

    async function loadAtletasDescontosAdmin() {
        if (!adminDescontosTbody) return;
        adminDescontosTbody.innerHTML = '<tr><td colspan="6" style="padding: 20px; text-align: center; color: var(--text-secondary);">A carregar atletas com desconto...</td></tr>';

        try {
            // 1. Carregar atletas se necessário
            if (!currentAtletas || currentAtletas.length === 0) {
                const { data: atls } = await supabase.from('atletasbcv').select('*');
                currentAtletas = atls || [];
                window.currentAtletas = currentAtletas;
            }

            // 2. Carregar descontos de clube_config
            try {
                const { data: dRow } = await supabase.from('clube_config').select('dados').eq('chave', 'descontos_atletas').maybeSingle();
                if (dRow && dRow.dados) {
                    descontosAtletasMap = typeof dRow.dados === 'string' ? JSON.parse(dRow.dados) : dRow.dados;
                }
            } catch (e) {
                console.warn("Aviso ao carregar descontos_atletas:", e);
            }

            // 3. Mesclar dados de atletasbcv com clube_config
            (currentAtletas || []).forEach(a => {
                const dConfig = descontosAtletasMap[a.id];
                const dCol = Number(a.desconto_mensalidade || 0);
                a.mes_inicio_quotas = (dConfig && dConfig.mes_inicio) ? dConfig.mes_inicio : '2026-09';
                if (dCol > 0) {
                    a.desconto_mensalidade = dCol;
                    a.desconto_motivo = a.desconto_motivo || 'Desconto 50%';
                    if (!descontosAtletasMap[a.id]) {
                        descontosAtletasMap[a.id] = { atleta_id: a.id, percentagem: dCol, motivo: a.desconto_motivo, mes_inicio: a.mes_inicio_quotas };
                    }
                } else if (dConfig && (Number(dConfig.percentagem) > 0 || (dConfig.mes_inicio && dConfig.mes_inicio > '2026-09'))) {
                    a.desconto_mensalidade = Number(dConfig.percentagem || 0);
                    a.desconto_motivo = dConfig.motivo || (a.desconto_mensalidade > 0 ? 'Desconto 50%' : 'Entrada a Meio da Época');
                } else {
                    a.desconto_mensalidade = 0;
                    a.desconto_motivo = null;
                }
            });

            renderAtletasDescontosAdmin();

        } catch (err) {
            console.error("Erro ao carregar descontos:", err);
            adminDescontosTbody.innerHTML = `<tr><td colspan="6" style="padding: 20px; text-align: center; color: #ef4444;">Erro ao carregar: ${err.message}</td></tr>`;
        }
    }

    function renderAtletasDescontosAdmin() {
        if (!adminDescontosTbody) return;

        const fEsc = (adminDescFilterEscalao?.value || 'todos').toLowerCase();
        const fSearch = (adminDescFilterSearch?.value || '').toLowerCase().trim();

        // Atletas com desconto ativo ou mês de entrada posterior
        const atletasComDesconto = (currentAtletas || []).filter(a => {
            const pct = Number(a.desconto_mensalidade || 0);
            const temMesInicio = a.mes_inicio_quotas && a.mes_inicio_quotas > '2026-09';
            if (pct <= 0 && !temMesInicio) return false;

            if (fEsc !== 'todos') {
                const aEsc = (a.escalao || '').toLowerCase();
                if (!aEsc.includes(fEsc)) return false;
            }

            if (fSearch) {
                const haystack = `${a.nome || ''} ${a.escalao || ''} ${a.desconto_motivo || ''} ${a.nickname || ''}`.toLowerCase();
                if (!haystack.includes(fSearch)) return false;
            }

            return true;
        });

        // Totais e KPIs
        let totalPoupancaMensal = 0;
        atletasComDesconto.forEach(a => {
            const esc = a.escalao || 'Sub 14';
            const cfg = tabelaPrecosQuotas[esc] || { mensal: 25.00 };
            const base = Number(cfg.mensal !== undefined ? cfg.mensal : 25.00);
            const pct = Number(a.desconto_mensalidade || 50);
            totalPoupancaMensal += base * (pct / 100);
        });

        if (adminDescKpiTotal) adminDescKpiTotal.textContent = atletasComDesconto.length;
        if (adminDescKpiPoupanca) adminDescKpiPoupanca.textContent = `${totalPoupancaMensal.toFixed(2)} €`;

        if (atletasComDesconto.length === 0) {
            adminDescontosTbody.innerHTML = `
                <tr>
                    <td colspan="6" style="padding: 30px; text-align: center; color: var(--text-secondary);">
                        Nenhum atleta com desconto registado para os filtros selecionados.<br>
                        <small style="color: var(--text-muted);">Clique no botão <strong>"➕ Atribuir Desconto a Atleta"</strong> para adicionar.</small>
                    </td>
                </tr>
            `;
            return;
        }

        adminDescontosTbody.innerHTML = atletasComDesconto.map(a => {
            const esc = a.escalao || 'Sem Escalão';
            const cfg = tabelaPrecosQuotas[esc] || { mensal: 25.00 };
            const baseVal = Number(cfg.mensal !== undefined ? cfg.mensal : 25.00);
            const pct = Number(a.desconto_mensalidade || 0);
            const fator = Math.max(0, (100 - pct) / 100);
            const valDesc = baseVal * fator;
            const motivo = a.desconto_motivo || (pct > 0 ? `Desconto ${pct}%` : 'Entrada a Meio da Época');
            const mesInicio = a.mes_inicio_quotas && a.mes_inicio_quotas > '2026-09' ? a.mes_inicio_quotas : '';
            const nomesMesesMap = {
                '2026-10': 'Out 2026', '2026-11': 'Nov 2026', '2026-12': 'Dez 2026',
                '2027-01': 'Jan 2027', '2027-02': 'Fev 2027', '2027-03': 'Mar 2027',
                '2027-04': 'Abr 2027', '2027-05': 'Mai 2027', '2027-06': 'Jun 2027'
            };
            const mesInicioBadge = mesInicio
                ? `<span style="background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; padding: 3px 8px; border-radius: 999px; font-weight: 700; font-size: 0.76rem; display: inline-flex; align-items: center; gap: 3px; margin-top: 3px;">📅 Desde ${nomesMesesMap[mesInicio] || mesInicio}</span>`
                : '';

            const avatarHtml = a.foto_url
                ? `<img src="${a.foto_url}" style="width: 34px; height: 34px; border-radius: 50%; object-fit: cover; flex-shrink: 0;" alt="${escapeHtml(a.nome)}">`
                : `<div style="width: 34px; height: 34px; border-radius: 50%; background: #fef3c7; color: #b45309; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 0.85rem; flex-shrink: 0;">${(a.nome || 'A').charAt(0).toUpperCase()}</div>`;

            return `
                <tr style="border-bottom: 1px solid var(--border-color);">
                    <td style="padding: 10px;">
                        <div style="display: flex; align-items: center; gap: 10px;">
                            ${avatarHtml}
                            <div>
                                <strong style="color: var(--text-primary); font-size: 0.9rem;">${escapeHtml(a.nome)}</strong>
                                ${a.numero_camisola ? `<div style="font-size: 0.75rem; color: var(--text-secondary);">Nº ${a.numero_camisola}</div>` : ''}
                            </div>
                        </div>
                    </td>
                    <td style="padding: 10px;">
                        <span style="background: #f1f5f9; padding: 3px 8px; border-radius: 4px; font-size: 0.82rem; font-weight: 600; color: #334155;">
                            ${escapeHtml(esc)}
                        </span>
                    </td>
                    <td style="padding: 10px; text-align: center;">
                        <div style="display: flex; flex-direction: column; align-items: center; gap: 2px;">
                            ${pct > 0 ? `<span style="background: #fef3c7; color: #b45309; border: 1px solid #fde68a; padding: 3px 10px; border-radius: 999px; font-weight: 800; font-size: 0.82rem; display: inline-flex; align-items: center; gap: 4px;">🏷️ ${pct}%</span>` : '<span style="font-size: 0.76rem; color: var(--text-secondary);">Sem desconto</span>'}
                            ${mesInicioBadge}
                        </div>
                    </td>
                    <td style="padding: 10px;">
                        ${pct > 0 ? `<span style="text-decoration: line-through; color: #94a3b8; font-size: 0.82rem; margin-right: 4px;">${baseVal.toFixed(2)}€</span>` : ''}
                        <strong style="color: #059669; font-size: 0.95rem;">${valDesc.toFixed(2)} €</strong>
                        <span style="font-size: 0.75rem; color: var(--text-secondary);">/mês</span>
                    </td>
                    <td style="padding: 10px; font-size: 0.85rem; color: var(--text-primary);">
                        ${escapeHtml(motivo)}
                    </td>
                    <td style="padding: 10px; text-align: center;">
                        <div style="display: flex; gap: 6px; justify-content: center;">
                            <button type="button" class="btn-secondary" onclick="window.openModalAtribuirDesconto(${a.id})" title="Editar Desconto" style="padding: 4px 8px; font-size: 0.8rem; cursor: pointer;">
                                ✏️
                            </button>
                            <button type="button" class="btn-secondary" onclick="window.removerDescontoAtleta(${a.id})" title="Remover Desconto" style="padding: 4px 8px; font-size: 0.8rem; cursor: pointer; color: #ef4444; border-color: #fecaca; background: #fef2f2;">
                                🗑️
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    window.openModalAtribuirDesconto = function(atletaId = null) {
        if (!modalAtribuirDesconto) return;

        // Povoar lista de atletas
        if (descontoSelectAtleta) {
            const sorted = [...(currentAtletas || [])].sort((a, b) => (a.nome || '').localeCompare(b.nome || ''));
            descontoSelectAtleta.innerHTML = '<option value="" disabled selected>Selecionar Atleta</option>' +
                sorted.map(a => {
                    const descInfo = Number(a.desconto_mensalidade || 0) > 0 ? ` (Já tem ${a.desconto_mensalidade}%)` : '';
                    return `<option value="${a.id}">🏀 ${escapeHtml(a.nome)} - ${escapeHtml(a.escalao || 'Sem Escalão')}${descInfo}</option>`;
                }).join('');
        }

        if (atletaId) {
            const a = (currentAtletas || []).find(x => x.id === atletaId);
            if (!a) return;
            const titleEl = document.getElementById('modal-atribuir-desconto-title');
            if (titleEl) titleEl.innerHTML = `<span>🏷️</span> Editar Desconto: ${escapeHtml(a.nome)}`;
            if (descontoEditAtletaId) descontoEditAtletaId.value = a.id;
            if (descontoSelectAtleta) {
                descontoSelectAtleta.value = a.id;
                descontoSelectAtleta.disabled = true;
            }
            if (descontoSelectPercentagem) descontoSelectPercentagem.value = String(a.desconto_mensalidade !== undefined ? a.desconto_mensalidade : '50');
            if (descontoSelectMesInicio) descontoSelectMesInicio.value = a.mes_inicio_quotas || '2026-09';
            if (descontoInputMotivo) descontoInputMotivo.value = a.desconto_motivo || 'Irmão(ã) no Clube (2º Atleta)';
            if (descontoSelectMotivoPadrao) {
                descontoSelectMotivoPadrao.value = ['Irmão(ã) no Clube (2º Atleta)', 'Entrada a Meio da Época', 'Filho de Treinador / Dirigente', 'Apoio Social / Bolseiro', 'Acordo Especial da Direção'].includes(a.desconto_motivo) ? a.desconto_motivo : 'Outro';
            }
        } else {
            const titleEl = document.getElementById('modal-atribuir-desconto-title');
            if (titleEl) titleEl.innerHTML = `<span>🏷️</span> Atribuir Desconto a Atleta`;
            if (descontoEditAtletaId) descontoEditAtletaId.value = '';
            if (descontoSelectAtleta) {
                descontoSelectAtleta.value = '';
                descontoSelectAtleta.disabled = false;
            }
            if (descontoSelectPercentagem) descontoSelectPercentagem.value = '50';
            if (descontoSelectMesInicio) descontoSelectMesInicio.value = '2026-09';
            if (descontoSelectMotivoPadrao) descontoSelectMotivoPadrao.value = 'Irmão(ã) no Clube (2º Atleta)';
            if (descontoInputMotivo) descontoInputMotivo.value = 'Irmão(ã) no Clube (2º Atleta)';
        }

        modalAtribuirDesconto.classList.remove('hidden');
    };

    window.closeModalAtribuirDesconto = function() {
        if (modalAtribuirDesconto) modalAtribuirDesconto.classList.add('hidden');
    };

    if (btnAbrirModalAtribuirDesconto) {
        btnAbrirModalAtribuirDesconto.addEventListener('click', () => {
            window.openModalAtribuirDesconto();
        });
    }

    if (descontoSelectMotivoPadrao) {
        descontoSelectMotivoPadrao.addEventListener('change', () => {
            if (descontoSelectMotivoPadrao.value !== 'Outro') {
                descontoInputMotivo.value = descontoSelectMotivoPadrao.value;
            } else {
                descontoInputMotivo.value = '';
                descontoInputMotivo.focus();
            }
        });
    }

    if (adminDescFilterEscalao) adminDescFilterEscalao.addEventListener('change', renderAtletasDescontosAdmin);
    if (adminDescFilterSearch) adminDescFilterSearch.addEventListener('input', renderAtletasDescontosAdmin);
    if (btnAdminDescRefresh) btnAdminDescRefresh.addEventListener('click', loadAtletasDescontosAdmin);

    if (formAtribuirDesconto) {
        formAtribuirDesconto.addEventListener('submit', async (e) => {
            e.preventDefault();
            const atlId = Number(descontoSelectAtleta?.value || descontoEditAtletaId?.value);
            if (!atlId) {
                alert("Por favor selecione um atleta.");
                return;
            }

            const pct = descontoSelectPercentagem && descontoSelectPercentagem.value !== '' ? Number(descontoSelectPercentagem.value) : 50;
            const mesInicio = descontoSelectMesInicio?.value || '2026-09';
            const motivo = (descontoInputMotivo?.value || (pct > 0 ? `Desconto ${pct}%` : 'Entrada a Meio da Época')).trim();

            const btnSave = document.getElementById('btn-save-atribuir-desconto');
            if (btnSave) {
                btnSave.textContent = 'A guardar...';
                btnSave.disabled = true;
            }

            try {
                // 1. Atualizar mapa de descontos e início de quotas
                descontosAtletasMap[atlId] = {
                    atleta_id: atlId,
                    percentagem: pct,
                    motivo: motivo,
                    mes_inicio: mesInicio,
                    updated_at: new Date().toISOString()
                };

                // 2. Guardar em clube_config para persistência imediata
                await supabase.from('clube_config').upsert({
                    chave: 'descontos_atletas',
                    dados: descontosAtletasMap,
                    updated_at: new Date().toISOString()
                }, { onConflict: 'chave' });

                // 3. Tentar atualizar colunas na tabela atletasbcv
                try {
                    await supabase.from('atletasbcv').update({
                        desconto_mensalidade: pct,
                        desconto_motivo: motivo
                    }).eq('id', atlId);
                } catch (colErr) {
                    console.warn("Aviso ao atualizar coluna desconto_mensalidade em atletasbcv:", colErr);
                }

                // 4. Atualizar objeto do atleta em memória
                const atl = (currentAtletas || []).find(x => x.id === atlId);
                if (atl) {
                    atl.desconto_mensalidade = pct;
                    atl.desconto_motivo = motivo;
                    atl.mes_inicio_quotas = mesInicio;
                }

                window.closeModalAtribuirDesconto();
                renderAtletasDescontosAdmin();

            } catch (err) {
                console.error("Erro ao guardar desconto:", err);
                alert("Erro ao guardar desconto: " + err.message);
            } finally {
                if (btnSave) {
                    btnSave.textContent = '💾 Guardar Desconto';
                    btnSave.disabled = false;
                }
            }
        });
    }

    window.removerDescontoAtleta = async function(atletaId) {
        const atl = (currentAtletas || []).find(x => x.id === atletaId);
        const nome = atl ? atl.nome : 'o atleta';
        if (!confirm(`Deseja remover o desconto de ${nome}? As próximas mensalidades serão cobradas ao valor normal.`)) return;

        try {
            delete descontosAtletasMap[atletaId];

            await supabase.from('clube_config').upsert({
                chave: 'descontos_atletas',
                dados: descontosAtletasMap,
                updated_at: new Date().toISOString()
            }, { onConflict: 'chave' });

            try {
                await supabase.from('atletasbcv').update({
                    desconto_mensalidade: 0,
                    desconto_motivo: null
                }).eq('id', atletaId);
            } catch (_) {}

            if (atl) {
                atl.desconto_mensalidade = 0;
                atl.desconto_motivo = null;
            }

            renderAtletasDescontosAdmin();

        } catch (err) {
            console.error("Erro ao remover desconto:", err);
            alert("Erro ao remover desconto: " + err.message);
        }
    };

    // Modal de Pagamento no Admin
    function populateAtletasSelectInAdminPagamento() {
        if (!adminPagamentoAtleta) return;
        const sorted = [...currentAtletas].sort((a, b) => (a.nome || '').localeCompare(b.nome || ''));
        adminPagamentoAtleta.innerHTML = '<option value="" disabled selected>Selecionar Atleta</option>' +
            sorted.map(a => {
                const descBadge = Number(a.desconto_mensalidade || 0) > 0 ? ` (🏷️ ${a.desconto_mensalidade}%)` : '';
                return `<option value="${a.id}">🏀 ${a.nome} (${a.escalao || 'Sem Escalão'})${descBadge}</option>`;
            }).join('');
    }

    function atualizarPrecoAdminPagamento() {
        const atlId = Number(adminPagamentoAtleta?.value);
        const atl = (currentAtletas || []).find(a => a.id === atlId);
        const badge = document.getElementById('admin-pagamento-desconto-badge');
        const badgeTxt = document.getElementById('admin-pagamento-desconto-txt');

        if (!atl) {
            if (badge) badge.style.display = 'none';
            return;
        }

        const esc = atl.escalao || 'Sub 14';
        const cfg = tabelaPrecosQuotas[esc] || { mensal: 25.00, anual: 250.00 };
        const isAnual = adminPagamentoTipo?.value === 'ANUAL';
        const baseVal = isAnual ? Number(cfg.anual !== undefined ? cfg.anual : 250.00) : Number(cfg.mensal !== undefined ? cfg.mensal : 25.00);

        const descPercent = Number(atl.desconto_mensalidade || descontosAtletasMap[atl.id]?.percentagem || 0);
        if (descPercent > 0) {
            const fator = Math.max(0, (100 - descPercent) / 100);
            const valDesc = Number((baseVal * fator).toFixed(2));
            if (adminPagamentoValor) adminPagamentoValor.value = valDesc.toFixed(2);
            if (badge && badgeTxt) {
                const motivo = atl.desconto_motivo || descontosAtletasMap[atl.id]?.motivo || 'Desconto 50%';
                badgeTxt.textContent = `Atleta com ${descPercent}% de desconto (${motivo}). Valor calculado: ${valDesc.toFixed(2)}€ (Normal: ${baseVal.toFixed(2)}€)`;
                badge.style.display = 'block';
            }
        } else {
            if (adminPagamentoValor) adminPagamentoValor.value = baseVal.toFixed(2);
            if (badge) badge.style.display = 'none';
        }
    }

    window.openAdminPagamentoModal = function(pagamentoId = null) {
        if (!modalAdminPagamento) return;
        populateAtletasSelectInAdminPagamento();

        if (pagamentoId) {
            const p = currentFinanceiraPagamentos.find(x => x.id === pagamentoId);
            if (!p) return;
            modalAdminPagamentoTitle.textContent = 'Editar Pagamento';
            adminPagamentoId.value = p.id;
            adminPagamentoAtleta.value = p.atleta_id;
            adminPagamentoTipo.value = p.mes === 'ANUAL' ? 'ANUAL' : 'MENSAL';
            if (p.mes === 'ANUAL') {
                if (containerAdminPagamentoMes) containerAdminPagamentoMes.style.display = 'none';
            } else {
                if (containerAdminPagamentoMes) containerAdminPagamentoMes.style.display = 'block';
                adminPagamentoMes.value = p.mes || '2026-09';
            }
            adminPagamentoValor.value = Number(p.valor || 0).toFixed(2);
            adminPagamentoMetodo.value = p.metodo_pagamento || 'Dinheiro';
            adminPagamentoData.value = p.data_pagamento || new Date().toISOString().split('T')[0];
            adminPagamentoRecebedor.value = p.registado_por || 'Secretaria';
            adminPagamentoNotas.value = p.notas || '';
            atualizarPrecoAdminPagamento();
        } else {
            modalAdminPagamentoTitle.textContent = 'Registar Novo Pagamento';
            adminPagamentoId.value = '';
            adminPagamentoAtleta.value = '';
            adminPagamentoTipo.value = 'MENSAL';
            if (containerAdminPagamentoMes) containerAdminPagamentoMes.style.display = 'block';
            adminPagamentoMes.value = '2026-09';
            adminPagamentoValor.value = '25.00';
            adminPagamentoMetodo.value = 'Dinheiro';
            adminPagamentoData.value = new Date().toISOString().split('T')[0];
            adminPagamentoRecebedor.value = 'Secretaria Admin';
            adminPagamentoNotas.value = '';
            const badge = document.getElementById('admin-pagamento-desconto-badge');
            if (badge) badge.style.display = 'none';
        }

        modalAdminPagamento.classList.remove('hidden');
    };

    window.editAdminPagamento = function(id) {
        window.openAdminPagamentoModal(id);
    };

    window.closeAdminPagamentoModal = function() {
        if (modalAdminPagamento) modalAdminPagamento.classList.add('hidden');
    };

    if (btnOpenModalPagamentoAdmin) {
        btnOpenModalPagamentoAdmin.addEventListener('click', () => {
            window.openAdminPagamentoModal();
        });
    }

    if (adminPagamentoTipo) {
        adminPagamentoTipo.addEventListener('change', () => {
            const isAnual = adminPagamentoTipo.value === 'ANUAL';
            if (containerAdminPagamentoMes) containerAdminPagamentoMes.style.display = isAnual ? 'none' : 'block';
            atualizarPrecoAdminPagamento();
        });
    }

    if (adminPagamentoAtleta) {
        adminPagamentoAtleta.addEventListener('change', () => {
            atualizarPrecoAdminPagamento();
        });
    }

    if (formAdminPagamento) {
        formAdminPagamento.addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = adminPagamentoId.value;
            const atletaId = Number(adminPagamentoAtleta.value);
            const tipo = adminPagamentoTipo.value;
            const mesFinal = tipo === 'ANUAL' ? 'ANUAL' : adminPagamentoMes.value;
            const valor = Number(adminPagamentoValor.value) || 25.00;
            const metodo = adminPagamentoMetodo.value;
            const dataPag = adminPagamentoData.value || new Date().toISOString().split('T')[0];
            const recebedor = adminPagamentoRecebedor.value || 'Secretaria';
            const notas = adminPagamentoNotas.value || '';

            const btnSave = document.getElementById('btn-save-admin-pagamento');
            btnSave.textContent = 'A guardar...';
            btnSave.disabled = true;

            const payload = {
                atleta_id: atletaId,
                epoca: '2026/2027',
                mes: mesFinal,
                valor: valor,
                estado: 'Pago',
                metodo_pagamento: metodo,
                data_pagamento: dataPag,
                registado_por: recebedor,
                notas: notas
            };

            try {
                if (id) {
                    // Atualizar
                    const { error } = await supabase
                        .from('mensalidades')
                        .update(payload)
                        .eq('id', id);
                    if (error) throw error;
                } else {
                    // Inserir / Upsert
                    const { error } = await supabase
                        .from('mensalidades')
                        .upsert(payload, { onConflict: 'atleta_id, epoca, mes' });
                    if (error) throw error;
                }

                window.closeAdminPagamentoModal();
                await loadFinanceira();

            } catch (err) {
                console.error('Erro ao guardar pagamento no admin:', err);
                alert('Erro ao guardar pagamento: ' + err.message);
            } finally {
                btnSave.textContent = 'Guardar Pagamento';
                btnSave.disabled = false;
            }
        });
    }

    window.deleteAdminPagamento = async function(id) {
        if (!confirm('Tem a certeza de que deseja anular este registo de pagamento?')) return;
        try {
            const { error } = await supabase
                .from('mensalidades')
                .delete()
                .eq('id', id);
            if (error) throw error;
            await loadFinanceira();
        } catch (err) {
            console.error('Erro ao anular pagamento:', err);
            alert('Erro ao anular pagamento: ' + err.message);
        }
    };

    // Exportação CSV Financeira
    if (btnExportFinanceiraCsv) {
        btnExportFinanceiraCsv.addEventListener('click', () => {
            const atletaMap = {};
            currentAtletas.forEach(a => { atletaMap[a.id] = a; });

            const headers = ['Data_Pagamento', 'Atleta', 'Escalao', 'Conceito_Mes', 'Valor_EUR', 'Metodo', 'Quem_Recebeu', 'Notas'];
            const rows = currentFinanceiraPagamentos.map(p => {
                const atl = atletaMap[p.atleta_id] || {};
                return [
                    `"${p.data_pagamento || ''}"`,
                    `"${(atl.nome || '').replace(/"/g, '""')}"`,
                    `"${atl.escalao || ''}"`,
                    `"${p.mes || ''}"`,
                    `"${Number(p.valor || 0).toFixed(2)}"`,
                    `"${p.metodo_pagamento || ''}"`,
                    `"${(p.registado_por || '').replace(/"/g, '""')}"`,
                    `"${(p.notas || '').replace(/"/g, '""')}"`
                ].join(',');
            });

            const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `Extrato_Financeiro_BCV_${new Date().toISOString().split('T')[0]}.csv`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        });
    }

    // Exportação PDF Financeira
    if (btnExportFinanceiraPdf) {
        btnExportFinanceiraPdf.addEventListener('click', () => {
            const atletaMap = {};
            currentAtletas.forEach(a => { atletaMap[a.id] = a; });

            const dataHoje = new Date().toLocaleDateString('pt-PT');
            const printWin = window.open('', '_blank');
            if (!printWin) {
                alert('Por favor, permita popups para gerar o relatório PDF.');
                return;
            }

            let totalArrecadado = 0;
            let rowsHtml = '';
            currentFinanceiraPagamentos.forEach(p => {
                const atl = atletaMap[p.atleta_id] || {};
                const val = Number(p.valor || 0);
                totalArrecadado += val;
                rowsHtml += `
                    <tr>
                        <td style="padding:6px; border:1px solid #ddd;">${p.data_pagamento || '-'}</td>
                        <td style="padding:6px; border:1px solid #ddd; font-weight:600;">${atl.nome || `Atleta #${p.atleta_id}`}</td>
                        <td style="padding:6px; border:1px solid #ddd;">${atl.escalao || '-'}</td>
                        <td style="padding:6px; border:1px solid #ddd;">${p.mes === 'ANUAL' ? '⭐ Quota Anual' : p.mes}</td>
                        <td style="padding:6px; border:1px solid #ddd; text-align:right; font-weight:bold;">${val.toFixed(2)} €</td>
                        <td style="padding:6px; border:1px solid #ddd;">${p.metodo_pagamento || '-'}</td>
                        <td style="padding:6px; border:1px solid #ddd; font-weight:600;">${p.registado_por || '-'}</td>
                        <td style="padding:6px; border:1px solid #ddd;">${p.notas || '-'}</td>
                    </tr>
                `;
            });

            printWin.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <title>Extrato Financeiro e Registo de Pagamentos - BCV</title>
                    <style>
                        body { font-family: Arial, sans-serif; font-size: 11px; margin: 20px; color: #111; }
                        h1 { font-size: 16px; margin: 0 0 4px; color: #059669; }
                        table { width: 100%; border-collapse: collapse; margin-top: 12px; }
                        th { background: #f1f5f9; padding: 8px 6px; border: 1px solid #ccc; text-align: left; }
                    </style>
                </head>
                <body>
                    <div style="display:flex; justify-content:space-between; align-items:center; border-bottom: 2px solid #059669; padding-bottom: 8px;">
                        <div>
                            <h1>BASKET CLUBE DE VALENÇA</h1>
                            <div>Extrato Financeiro Global de Quotas e Mensalidades (Época 2026/2027)</div>
                        </div>
                        <div style="text-align:right;">
                            <div>Data de Emissão: <strong>${dataHoje}</strong></div>
                            <div>Total Arrecadado: <strong style="color:#059669; font-size:14px;">${totalArrecadado.toFixed(2)} €</strong></div>
                        </div>
                    </div>
                    <table>
                        <thead>
                            <tr>
                                <th>Data</th>
                                <th>Atleta</th>
                                <th>Escalão</th>
                                <th>Conceito</th>
                                <th style="text-align:right;">Valor</th>
                                <th>Método</th>
                                <th>Quem Recebeu</th>
                                <th>Notas</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rowsHtml}
                        </tbody>
                    </table>
                    <script>
                        window.onload = function() { window.print(); };
                    </script>
                </body>
                </html>
            `);
            printWin.document.close();
        });
    }

    // =========================================================================
    // 16. GESTÃO DE PATROCINADORES E PARCEIROS COM ATIVOS GRÁFICOS
    // =========================================================================
    let currentPatrocinadores = [];

    // Elementos DOM de Patrocinadores
    const btnNovoPatrocinador = document.getElementById('btn-novo-patrocinador');
    const modalPatrocinador = document.getElementById('modal-patrocinador-container');
    const btnCloseModalPatrocinador = document.getElementById('btn-close-modal-patrocinador');
    const btnCancelModalPatrocinador = document.getElementById('btn-cancel-modal-patrocinador');
    const formPatrocinador = document.getElementById('form-patrocinador');
    const modalPatrocinadorTitle = document.getElementById('modal-patrocinador-title');
    const msgPatrocinadorStatus = document.getElementById('msg-patrocinador-status');

    // Filtros
    const filtroPatBusca = document.getElementById('filtro-patrocinador-busca');
    const filtroPatCanal = document.getElementById('filtro-patrocinador-canal');
    const filtroPatCategoria = document.getElementById('filtro-patrocinador-categoria');
    const filtroPatEstado = document.getElementById('filtro-patrocinador-estado');
    const filtroPatEpoca = document.getElementById('filtro-patrocinador-epoca');

    // Modal de Pré-visualização de Ativo
    const modalPreviewAtivo = document.getElementById('modal-preview-ativo');
    const modalPreviewAtivoTitle = document.getElementById('modal-preview-ativo-title');
    const modalPreviewAtivoImg = document.getElementById('modal-preview-ativo-img');
    const modalPreviewAtivoInfo = document.getElementById('modal-preview-ativo-info');
    const btnDownloadAtivo = document.getElementById('btn-download-ativo');
    const btnCloseModalPreviewAtivo = document.getElementById('btn-close-modal-preview-ativo');
    const btnFecharPreviewAtivo = document.getElementById('btn-fechar-preview-ativo');

    // Upload & Previews no Modal
    const patFileLogo = document.getElementById('pat-file-logo');
    const patUrlLogo = document.getElementById('pat-url-logo');
    const patImgLogo = document.getElementById('pat-preview-logo-img');
    const patTxtLogo = document.getElementById('pat-preview-logo-txt');

    const patFilePavilhao = document.getElementById('pat-file-pavilhao');
    const patUrlPavilhao = document.getElementById('pat-url-pavilhao');
    const patImgPavilhao = document.getElementById('pat-preview-pavilhao-img');
    const patTxtPavilhao = document.getElementById('pat-preview-pavilhao-txt');

    const patFileRedes = document.getElementById('pat-file-redes');
    const patUrlRedes = document.getElementById('pat-url-redes');
    const patImgRedes = document.getElementById('pat-preview-redes-img');
    const patTxtRedes = document.getElementById('pat-preview-redes-txt');

    // Setup de previews em tempo real
    function setupFilePreview(inputEl, imgEl, txtEl) {
        if (!inputEl) return;
        inputEl.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const objectUrl = URL.createObjectURL(file);
                if (imgEl) {
                    imgEl.src = objectUrl;
                    imgEl.style.display = 'block';
                }
                if (txtEl) txtEl.style.display = 'none';
            }
        });
    }
    setupFilePreview(patFileLogo, patImgLogo, patTxtLogo);
    setupFilePreview(patFilePavilhao, patImgPavilhao, patTxtPavilhao);
    setupFilePreview(patFileRedes, patImgRedes, patTxtRedes);

    // Fecho do Modal de Pré-visualização
    if (btnCloseModalPreviewAtivo) btnCloseModalPreviewAtivo.addEventListener('click', () => modalPreviewAtivo.classList.add('hidden'));
    if (btnFecharPreviewAtivo) btnFecharPreviewAtivo.addEventListener('click', () => modalPreviewAtivo.classList.add('hidden'));

    window.previewAtivoGrafico = function(titulo, imgUrl, info) {
        if (!imgUrl) return;
        if (modalPreviewAtivoTitle) modalPreviewAtivoTitle.textContent = titulo || 'Visualização do Ativo';
        if (modalPreviewAtivoImg) modalPreviewAtivoImg.src = imgUrl;
        if (modalPreviewAtivoInfo) modalPreviewAtivoInfo.textContent = info || '';
        if (btnDownloadAtivo) {
            btnDownloadAtivo.href = imgUrl;
            btnDownloadAtivo.download = `${(titulo || 'ativo').toLowerCase().replace(/[^a-z0-9]/g, '_')}.png`;
        }
        if (modalPreviewAtivo) modalPreviewAtivo.classList.remove('hidden');
    };

    // Abertura / Fecho do Modal de Edição
    if (btnNovoPatrocinador) {
        btnNovoPatrocinador.addEventListener('click', () => {
            window.openNovoPatrocinadorModal();
        });
    }
    if (btnCloseModalPatrocinador) {
        btnCloseModalPatrocinador.addEventListener('click', () => {
            if (modalPatrocinador) modalPatrocinador.classList.add('hidden');
        });
    }
    if (btnCancelModalPatrocinador) {
        btnCancelModalPatrocinador.addEventListener('click', () => {
            if (modalPatrocinador) modalPatrocinador.classList.add('hidden');
        });
    }

    window.openNovoPatrocinadorModal = function() {
        if (!formPatrocinador) return;
        formPatrocinador.reset();
        document.getElementById('pat-id').value = '';
        document.getElementById('pat-epoca').value = '2026/2027';
        document.getElementById('pat-ordem').value = '0';
        document.getElementById('pat-ativo').checked = true;
        document.getElementById('pat-expo-site').checked = true;
        document.getElementById('pat-expo-pavilhao').checked = false;
        document.getElementById('pat-expo-facebook').checked = false;
        document.getElementById('pat-expo-instagram').checked = false;
        document.getElementById('pat-expo-equipamento').checked = false;

        // Limpar previews
        if (patUrlLogo) patUrlLogo.value = '';
        if (patImgLogo) { patImgLogo.src = ''; patImgLogo.style.display = 'none'; }
        if (patTxtLogo) patTxtLogo.style.display = 'block';

        if (patUrlPavilhao) patUrlPavilhao.value = '';
        if (patImgPavilhao) { patImgPavilhao.src = ''; patImgPavilhao.style.display = 'none'; }
        if (patTxtPavilhao) patTxtPavilhao.style.display = 'block';

        if (patUrlRedes) patUrlRedes.value = '';
        if (patImgRedes) { patImgRedes.src = ''; patImgRedes.style.display = 'none'; }
        if (patTxtRedes) patTxtRedes.style.display = 'block';

        if (modalPatrocinadorTitle) modalPatrocinadorTitle.textContent = '➕ Adicionar Novo Patrocinador';
        if (msgPatrocinadorStatus) msgPatrocinadorStatus.classList.add('hidden');
        if (modalPatrocinador) modalPatrocinador.classList.remove('hidden');
    };

    window.editPatrocinador = function(id) {
        const p = currentPatrocinadores.find(item => item.id == id);
        if (!p || !formPatrocinador) return;

        document.getElementById('pat-id').value = p.id;
        document.getElementById('pat-nome').value = p.nome || '';
        document.getElementById('pat-categoria').value = p.categoria || 'Oficial';
        document.getElementById('pat-epoca').value = p.epoca || '2026/2027';
        document.getElementById('pat-website').value = p.website || '';
        document.getElementById('pat-valor').value = p.valor || '';
        document.getElementById('pat-ordem').value = p.ordem || 0;
        document.getElementById('pat-contacto-nome').value = p.contacto_nome || '';
        document.getElementById('pat-contacto-telefone').value = p.contacto_telefone || '';
        document.getElementById('pat-contacto-email').value = p.contacto_email || '';
        document.getElementById('pat-notas').value = p.notas || '';
        document.getElementById('pat-ativo').checked = !!p.ativo;

        document.getElementById('pat-expo-site').checked = !!p.expo_site;
        document.getElementById('pat-expo-pavilhao').checked = !!p.expo_pavilhao;
        document.getElementById('pat-expo-facebook').checked = !!p.expo_facebook;
        document.getElementById('pat-expo-instagram').checked = !!p.expo_instagram;
        document.getElementById('pat-expo-equipamento').checked = !!p.expo_equipamento;

        // Ativos Gráficos
        if (patUrlLogo) patUrlLogo.value = p.logo_url || '';
        if (p.logo_url) {
            if (patImgLogo) { patImgLogo.src = p.logo_url; patImgLogo.style.display = 'block'; }
            if (patTxtLogo) patTxtLogo.style.display = 'none';
        } else {
            if (patImgLogo) { patImgLogo.src = ''; patImgLogo.style.display = 'none'; }
            if (patTxtLogo) patTxtLogo.style.display = 'block';
        }

        if (patUrlPavilhao) patUrlPavilhao.value = p.pavilhao_img_url || '';
        if (p.pavilhao_img_url) {
            if (patImgPavilhao) { patImgPavilhao.src = p.pavilhao_img_url; patImgPavilhao.style.display = 'block'; }
            if (patTxtPavilhao) patTxtPavilhao.style.display = 'none';
        } else {
            if (patImgPavilhao) { patImgPavilhao.src = ''; patImgPavilhao.style.display = 'none'; }
            if (patTxtPavilhao) patTxtPavilhao.style.display = 'block';
        }

        if (patUrlRedes) patUrlRedes.value = p.redes_img_url || '';
        if (p.redes_img_url) {
            if (patImgRedes) { patImgRedes.src = p.redes_img_url; patImgRedes.style.display = 'block'; }
            if (patTxtRedes) patTxtRedes.style.display = 'none';
        } else {
            if (patImgRedes) { patImgRedes.src = ''; patImgRedes.style.display = 'none'; }
            if (patTxtRedes) patTxtRedes.style.display = 'block';
        }

        if (modalPatrocinadorTitle) modalPatrocinadorTitle.textContent = `✏️ Editar Patrocinador: ${p.nome}`;
        if (msgPatrocinadorStatus) msgPatrocinadorStatus.classList.add('hidden');
        if (modalPatrocinador) modalPatrocinador.classList.remove('hidden');
    };

    // Helper de Upload com Resiliência de Buckets
    async function uploadPatrocinadorFile(file, prefixo) {
        if (!file) return null;
        const fileExt = file.name.split('.').pop();
        const cleanName = `${prefixo}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${fileExt}`;
        const filePath = `patrocinadores/${cleanName}`;

        // 1. Tenta bucket patrocinadores
        let { error: err1 } = await supabase.storage.from('patrocinadores').upload(filePath, file);
        if (!err1) {
            return supabase.storage.from('patrocinadores').getPublicUrl(filePath).data.publicUrl;
        }

        // 2. Fallback para fotos
        let { error: err2 } = await supabase.storage.from('fotos').upload(filePath, file);
        if (!err2) {
            return supabase.storage.from('fotos').getPublicUrl(filePath).data.publicUrl;
        }

        // 3. Fallback para galeria
        let { error: err3 } = await supabase.storage.from('galeria').upload(filePath, file);
        if (!err3) {
            return supabase.storage.from('galeria').getPublicUrl(filePath).data.publicUrl;
        }

        console.error("Falha em todos os buckets de storage:", err1, err2, err3);
        throw new Error("Não foi possível carregar o ficheiro para o armazenamento.");
    }

    // Submissão do Formulário de Patrocinador
    if (formPatrocinador) {
        formPatrocinador.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btnSave = document.getElementById('btn-save-patrocinador');
            const patId = document.getElementById('pat-id').value;

            btnSave.disabled = true;
            btnSave.textContent = '⏳ A carregar ficheiros e a guardar...';
            if (msgPatrocinadorStatus) {
                msgPatrocinadorStatus.classList.remove('hidden');
                msgPatrocinadorStatus.style.color = '#7e22ce';
                msgPatrocinadorStatus.textContent = 'A processar imagens e a atualizar base de dados...';
            }

            try {
                // 1. Upload dos ficheiros novos se selecionados
                let logoUrl = patUrlLogo ? patUrlLogo.value : null;
                if (patFileLogo && patFileLogo.files && patFileLogo.files[0]) {
                    logoUrl = await uploadPatrocinadorFile(patFileLogo.files[0], 'logo');
                }

                let pavilhaoUrl = patUrlPavilhao ? patUrlPavilhao.value : null;
                if (patFilePavilhao && patFilePavilhao.files && patFilePavilhao.files[0]) {
                    pavilhaoUrl = await uploadPatrocinadorFile(patFilePavilhao.files[0], 'pavilhao');
                }

                let redesUrl = patUrlRedes ? patUrlRedes.value : null;
                if (patFileRedes && patFileRedes.files && patFileRedes.files[0]) {
                    redesUrl = await uploadPatrocinadorFile(patFileRedes.files[0], 'redes');
                }

                const payload = {
                    nome: document.getElementById('pat-nome').value.trim(),
                    categoria: document.getElementById('pat-categoria').value,
                    epoca: document.getElementById('pat-epoca').value.trim() || '2026/2027',
                    website: document.getElementById('pat-website').value.trim() || null,
                    valor: parseFloat(document.getElementById('pat-valor').value) || 0.00,
                    ordem: parseInt(document.getElementById('pat-ordem').value, 10) || 0,
                    contacto_nome: document.getElementById('pat-contacto-nome').value.trim() || null,
                    contacto_telefone: document.getElementById('pat-contacto-telefone').value.trim() || null,
                    contacto_email: document.getElementById('pat-contacto-email').value.trim() || null,
                    notas: document.getElementById('pat-notas').value.trim() || null,
                    ativo: document.getElementById('pat-ativo').checked,
                    expo_site: document.getElementById('pat-expo-site').checked,
                    expo_pavilhao: document.getElementById('pat-expo-pavilhao').checked,
                    expo_facebook: document.getElementById('pat-expo-facebook').checked,
                    expo_instagram: document.getElementById('pat-expo-instagram').checked,
                    expo_equipamento: document.getElementById('pat-expo-equipamento').checked,
                    logo_url: logoUrl,
                    pavilhao_img_url: pavilhaoUrl,
                    redes_img_url: redesUrl,
                    updated_at: new Date().toISOString()
                };

                let dbError = null;
                if (patId) {
                    const { error } = await supabase.from('patrocinadores_bcv').update(payload).eq('id', patId);
                    dbError = error;
                } else {
                    const { error } = await supabase.from('patrocinadores_bcv').insert([payload]);
                    dbError = error;
                }

                if (dbError) throw dbError;

                if (msgPatrocinadorStatus) {
                    msgPatrocinadorStatus.style.color = '#15803d';
                    msgPatrocinadorStatus.textContent = '✅ Patrocinador guardado com sucesso!';
                }

                setTimeout(() => {
                    if (modalPatrocinador) modalPatrocinador.classList.add('hidden');
                    loadPatrocinadores();
                }, 700);

            } catch (err) {
                console.error("Erro ao guardar patrocinador:", err);
                if (msgPatrocinadorStatus) {
                    msgPatrocinadorStatus.style.color = '#b91c1c';
                    msgPatrocinadorStatus.textContent = `❌ Erro: ${err.message || 'Falha ao guardar'}`;
                }
            } finally {
                btnSave.disabled = false;
                btnSave.textContent = '💾 Guardar Patrocinador';
            }
        });
    }

    // Toggle rápido de Ativo / Inativo
    window.togglePatrocinadorAtivo = async function(id, currentStatus) {
        try {
            const { error } = await supabase
                .from('patrocinadores_bcv')
                .update({ ativo: !currentStatus, updated_at: new Date().toISOString() })
                .eq('id', id);
            if (error) throw error;
            loadPatrocinadores();
        } catch (err) {
            console.error("Erro ao alterar estado do patrocinador:", err);
            alert("Erro ao alterar estado: " + err.message);
        }
    };

    // Eliminar Patrocinador
    window.deletePatrocinador = async function(id) {
        const p = currentPatrocinadores.find(item => item.id == id);
        const nome = p ? p.nome : 'este patrocinador';
        if (!confirm(`Tem a certeza de que pretende eliminar o patrocinador "${nome}"?`)) return;

        try {
            const { error } = await supabase.from('patrocinadores_bcv').delete().eq('id', id);
            if (error) throw error;
            loadPatrocinadores();
        } catch (err) {
            console.error("Erro ao eliminar patrocinador:", err);
            alert("Erro ao eliminar: " + err.message);
        }
    };

    // Carregar e Renderizar Patrocinadores
    async function loadPatrocinadores() {
        const container = document.getElementById('lista-patrocinadores');
        if (!container) return;

        try {
            const { data, error } = await supabase
                .from('patrocinadores_bcv')
                .select('*')
                .order('ordem', { ascending: true })
                .order('nome', { ascending: true });

            if (error) {
                // Se a tabela ainda não foi criada na BD
                if (error.code === '42P01') {
                    container.innerHTML = `
                        <tr>
                            <td colspan="9" style="text-align: center; padding: 40px; color: #b91c1c;">
                                ⚠️ A tabela <code>patrocinadores_bcv</code> ainda não foi criada no Supabase.<br>
                                Execute o script <code>setup_patrocinadores.sql</code> no SQL Editor do Supabase para ativar este módulo.
                            </td>
                        </tr>
                    `;
                    return;
                }
                throw error;
            }

            currentPatrocinadores = data || [];

            // Atualizar KPIs
            const total = currentPatrocinadores.length;
            const ativos = currentPatrocinadores.filter(p => p.ativo).length;
            const pavilhao = currentPatrocinadores.filter(p => p.expo_pavilhao && p.ativo).length;
            const redes = currentPatrocinadores.filter(p => (p.expo_facebook || p.expo_instagram) && p.ativo).length;
            const site = currentPatrocinadores.filter(p => p.expo_site && p.ativo).length;

            const elTotal = document.getElementById('kpi-patrocinadores-total');
            const elAtivos = document.getElementById('kpi-patrocinadores-ativos');
            const elPavilhao = document.getElementById('kpi-patrocinadores-pavilhao');
            const elRedes = document.getElementById('kpi-patrocinadores-redes');
            const elSite = document.getElementById('kpi-patrocinadores-site');

            if (elTotal) elTotal.textContent = total;
            if (elAtivos) elAtivos.textContent = ativos;
            if (elPavilhao) elPavilhao.textContent = pavilhao;
            if (elRedes) elRedes.textContent = redes;
            if (elSite) elSite.textContent = site;

            applyPatrocinadoresFilters();

        } catch (err) {
            console.error("Erro ao ler patrocinadores:", err);
            container.innerHTML = `
                <tr>
                    <td colspan="9" style="text-align: center; padding: 30px; color: #b91c1c;">
                        ❌ Erro ao carregar dados: ${err.message}
                    </td>
                </tr>
            `;
        }
    }

    // Filtragem em tempo real
    function applyPatrocinadoresFilters() {
        const busca = (filtroPatBusca ? filtroPatBusca.value : '').toLowerCase().trim();
        const canal = filtroPatCanal ? filtroPatCanal.value : '';
        const categoria = filtroPatCategoria ? filtroPatCategoria.value : '';
        const estado = filtroPatEstado ? filtroPatEstado.value : '';
        const epoca = filtroPatEpoca ? filtroPatEpoca.value : '';

        const filtrados = currentPatrocinadores.filter(p => {
            // Busca
            if (busca) {
                const matchNome = (p.nome || '').toLowerCase().includes(busca);
                const matchContacto = (p.contacto_nome || '').toLowerCase().includes(busca);
                const matchEmail = (p.contacto_email || '').toLowerCase().includes(busca);
                if (!matchNome && !matchContacto && !matchEmail) return false;
            }

            // Canal
            if (canal === 'site' && !p.expo_site) return false;
            if (canal === 'pavilhao' && !p.expo_pavilhao) return false;
            if (canal === 'facebook' && !p.expo_facebook) return false;
            if (canal === 'instagram' && !p.expo_instagram) return false;
            if (canal === 'equipamento' && !p.expo_equipamento) return false;

            // Categoria
            if (categoria && p.categoria !== categoria) return false;

            // Estado
            if (estado === 'ativo' && !p.ativo) return false;
            if (estado === 'inativo' && p.ativo) return false;

            // Época
            if (epoca && p.epoca !== epoca) return false;

            return true;
        });

        renderPatrocinadores(filtrados);
    }

    // Listeners dos Filtros
    if (filtroPatBusca) filtroPatBusca.addEventListener('input', applyPatrocinadoresFilters);
    if (filtroPatCanal) filtroPatCanal.addEventListener('change', applyPatrocinadoresFilters);
    if (filtroPatCategoria) filtroPatCategoria.addEventListener('change', applyPatrocinadoresFilters);
    if (filtroPatEstado) filtroPatEstado.addEventListener('change', applyPatrocinadoresFilters);
    if (filtroPatEpoca) filtroPatEpoca.addEventListener('change', applyPatrocinadoresFilters);

    // Renderização na Tabela
    function renderPatrocinadores(lista) {
        const container = document.getElementById('lista-patrocinadores');
        if (!container) return;

        if (lista.length === 0) {
            container.innerHTML = `
                <tr>
                    <td colspan="9" style="text-align: center; padding: 40px; color: var(--text-secondary);">
                        <div style="font-size: 2.2rem; margin-bottom: 8px;">🤝</div>
                        <strong style="font-size: 1rem; color: var(--text-primary); display: block;">Nenhum patrocinador encontrado</strong>
                        <span style="font-size: 0.85rem;">Não existem parceiros registados com os filtros selecionados.</span>
                        <div style="margin-top: 15px;">
                            <button type="button" onclick="window.openNovoPatrocinadorModal()" class="btn-primary" style="padding: 8px 18px; font-size: 0.85rem;">
                                ➕ Registar Primeiro Patrocinador
                            </button>
                        </div>
                    </td>
                </tr>
            `;
            return;
        }

        const catColors = {
            'Principal': { bg: '#fef3c7', text: '#92400e', border: '#fde68a' },
            'Ouro': { bg: '#fef9c3', text: '#854d0e', border: '#fef08a' },
            'Prata': { bg: '#f1f5f9', text: '#334155', border: '#cbd5e1' },
            'Bronze': { bg: '#ffedd5', text: '#9a3412', border: '#fed7aa' },
            'Apoio Institucional': { bg: '#e0e7ff', text: '#3730a3', border: '#c7d2fe' },
            'Parceiro Desportivo': { bg: '#dcfce7', text: '#166534', border: '#bbf7d0' },
            'Oficial': { bg: '#f3e8ff', text: '#6b21a8', border: '#e9d5ff' }
        };

        container.innerHTML = lista.map(p => {
            const catStyle = catColors[p.categoria] || { bg: '#f3f4f6', text: '#374151', border: '#e5e7eb' };

            // Badges dos Canais
            const canaisBadges = [];
            if (p.expo_site) canaisBadges.push(`<span title="Site BCV" style="background: #f3e8ff; color: #6b21a8; font-size: 0.72rem; font-weight: 700; padding: 3px 7px; border-radius: 6px; display: inline-block; margin: 2px;">🌐 Site</span>`);
            if (p.expo_pavilhao) canaisBadges.push(`<span title="Painel no Pavilhão" style="background: #ffedd5; color: #c2410c; font-size: 0.72rem; font-weight: 700; padding: 3px 7px; border-radius: 6px; display: inline-block; margin: 2px;">🏟️ Pavilhão</span>`);
            if (p.expo_facebook) canaisBadges.push(`<span title="Facebook" style="background: #dbeafe; color: #1d4ed8; font-size: 0.72rem; font-weight: 700; padding: 3px 7px; border-radius: 6px; display: inline-block; margin: 2px;">📘 FB</span>`);
            if (p.expo_instagram) canaisBadges.push(`<span title="Instagram" style="background: #fce7f3; color: #be185d; font-size: 0.72rem; font-weight: 700; padding: 3px 7px; border-radius: 6px; display: inline-block; margin: 2px;">📸 IG</span>`);
            if (p.expo_equipamento) canaisBadges.push(`<span title="Equipamentos Oficiais" style="background: #dcfce7; color: #15803d; font-size: 0.72rem; font-weight: 700; padding: 3px 7px; border-radius: 6px; display: inline-block; margin: 2px;">🎽 Equip.</span>`);
            const canaisHtml = canaisBadges.length > 0 ? canaisBadges.join('') : '<span style="color: #94a3b8; font-size: 0.75rem;">Sem canal ativo</span>';

            // Botões de Ativos Gráficos
            const ativosBtns = [];
            if (p.logo_url) {
                ativosBtns.push(`<button type="button" onclick="window.previewAtivoGrafico('Logótipo: ${escapeHtml(p.nome)}', '${p.logo_url}', 'Ficheiro de Logótipo Oficial')" title="Ver Logótipo Oficial" style="background: #f8fafc; border: 1px solid var(--border-color); border-radius: 6px; padding: 4px 8px; font-size: 0.75rem; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; margin: 2px;">🖼️ Logo</button>`);
            }
            if (p.pavilhao_img_url) {
                ativosBtns.push(`<button type="button" onclick="window.previewAtivoGrafico('Painel Pavilhão: ${escapeHtml(p.nome)}', '${p.pavilhao_img_url}', 'Foto / Maquete do Painel Publicitário no Pavilhão')" title="Ver Painel no Pavilhão" style="background: #fff7ed; border: 1px solid #fdba74; border-radius: 6px; padding: 4px 8px; font-size: 0.75rem; color: #9a3412; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; margin: 2px;">🏟️ Painel</button>`);
            }
            if (p.redes_img_url) {
                ativosBtns.push(`<button type="button" onclick="window.previewAtivoGrafico('Post Redes Sociais: ${escapeHtml(p.nome)}', '${p.redes_img_url}', 'Arte Gráfica preparada para Facebook e Instagram')" title="Ver Arte para Redes" style="background: #eff6ff; border: 1px solid #93c5fd; border-radius: 6px; padding: 4px 8px; font-size: 0.75rem; color: #1e40af; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; margin: 2px;">📱 Post FB/IG</button>`);
            }
            const ativosHtml = ativosBtns.length > 0 ? ativosBtns.join('') : '<span style="color: #94a3b8; font-size: 0.75rem;">Sem ficheiros</span>';

            // Contacto
            let contactoHtml = '<span style="color: #94a3b8; font-size: 0.8rem;">-</span>';
            if (p.contacto_nome || p.contacto_telefone || p.contacto_email) {
                contactoHtml = `
                    <div style="font-size: 0.82rem; line-height: 1.4;">
                        ${p.contacto_nome ? `<strong>${escapeHtml(p.contacto_nome)}</strong><br>` : ''}
                        ${p.contacto_telefone ? `<span style="color: var(--text-secondary);">📞 ${escapeHtml(p.contacto_telefone)}</span><br>` : ''}
                        ${p.contacto_email ? `<span style="color: var(--text-secondary);">✉️ ${escapeHtml(p.contacto_email)}</span>` : ''}
                    </div>
                `;
            }

            return `
                <tr style="border-bottom: 1px solid var(--border-color); transition: background 0.15s ease;">
                    <!-- Logo -->
                    <td style="padding: 10px; text-align: center;">
                        ${p.logo_url ? `
                            <img src="${p.logo_url}" alt="${escapeHtml(p.nome)}" onclick="window.previewAtivoGrafico('Logótipo: ${escapeHtml(p.nome)}', '${p.logo_url}', 'Logótipo Oficial')" style="width: 44px; height: 44px; object-fit: contain; background: #ffffff; border: 1px solid var(--border-color); border-radius: 8px; padding: 3px; cursor: pointer;">
                        ` : `
                            <div style="width: 44px; height: 44px; background: #f1f5f9; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center; font-size: 1.2rem; color: #94a3b8;">🏢</div>
                        `}
                    </td>

                    <!-- Nome & Website -->
                    <td style="padding: 10px;">
                        <strong style="color: var(--text-primary); font-size: 0.95rem;">${escapeHtml(p.nome)}</strong>
                        ${p.website ? `
                            <br><a href="${p.website}" target="_blank" style="font-size: 0.78rem; color: #7e22ce; text-decoration: none; display: inline-flex; align-items: center; gap: 4px; margin-top: 2px;">🔗 ${escapeHtml(p.website.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a>
                        ` : ''}
                        ${p.valor > 0 ? `
                            <div style="font-size: 0.75rem; color: #16a34a; font-weight: 700; margin-top: 3px;">💶 ${parseFloat(p.valor).toFixed(2)}€</div>
                        ` : ''}
                    </td>

                    <!-- Categoria -->
                    <td style="padding: 10px;">
                        <span style="background: ${catStyle.bg}; color: ${catStyle.text}; border: 1px solid ${catStyle.border}; font-size: 0.78rem; font-weight: 700; padding: 4px 9px; border-radius: 6px; display: inline-block;">
                            ${escapeHtml(p.categoria || 'Oficial')}
                        </span>
                    </td>

                    <!-- Época -->
                    <td style="padding: 10px;">
                        <span style="font-size: 0.85rem; font-weight: 600; color: var(--text-secondary);">${escapeHtml(p.epoca || '-')}</span>
                    </td>

                    <!-- Canais -->
                    <td style="padding: 10px; max-width: 170px;">
                        ${canaisHtml}
                    </td>

                    <!-- Ativos Gráficos -->
                    <td style="padding: 10px;">
                        ${ativosHtml}
                    </td>

                    <!-- Contacto -->
                    <td style="padding: 10px;">
                        ${contactoHtml}
                    </td>

                    <!-- Estado -->
                    <td style="padding: 10px; text-align: center;">
                        <button type="button" onclick="window.togglePatrocinadorAtivo(${p.id}, ${!!p.ativo})" title="Clique para alternar estado" style="background: ${p.ativo ? '#dcfce7' : '#fee2e2'}; color: ${p.ativo ? '#15803d' : '#b91c1c'}; border: 1px solid ${p.ativo ? '#86efac' : '#fca5a5'}; border-radius: 20px; padding: 4px 10px; font-size: 0.75rem; font-weight: 700; cursor: pointer;">
                            ${p.ativo ? '● Ativo' : '○ Inativo'}
                        </button>
                    </td>

                    <!-- Ações -->
                    <td style="padding: 10px; text-align: right; white-space: nowrap;">
                        <button type="button" onclick="window.editPatrocinador(${p.id})" title="Editar Patrocinador" class="btn-secondary" style="padding: 6px 10px; font-size: 0.8rem; margin-right: 4px;">
                            ✏️ Editar
                        </button>
                        <button type="button" onclick="window.deletePatrocinador(${p.id})" title="Eliminar Patrocinador" style="background: #fee2e2; color: #b91c1c; border: 1px solid #fca5a5; border-radius: 6px; padding: 6px 10px; font-size: 0.8rem; cursor: pointer;">
                            🗑️
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    // =========================================================================
    // 13. GESTÃO DE COMPETIÇÕES OFICIAIS (clube_config -> 'competicoes')
    // =========================================================================
    let currentCompeticoes = [];

    const DEFAULT_COMPETICOES_LIST = [
        {
            id: "cn2",
            sigla: "CN2",
            nome: "Campeonato Nacional da 2.ª Divisão Masculina (CN2)",
            escalao: "Seniores",
            sexo: "Masculino",
            equipa_label: "Seniores Masculinos",
            tag: "FPB • Nacional",
            tipo: "nacional",
            detalhe: "Zona Norte • Federação Portuguesa de Basquetebol",
            icon: "🏀",
            url_fpb: "https://www.fpb.pt/competicoes/",
            ativo: true,
            ordem: 1
        },
        {
            id: "taca_portugal",
            sigla: "Taça de Portugal",
            nome: "Taça de Portugal de Basquetebol",
            escalao: "Seniores",
            sexo: "Masculino",
            equipa_label: "Seniores Masculinos",
            tag: "FPB • Nacional",
            tipo: "nacional",
            detalhe: "Fases Eliminatórias Nacionais • Federação Portuguesa de Basquetebol",
            icon: "🏆",
            url_fpb: "https://www.fpb.pt/competicoes/",
            ativo: true,
            ordem: 2
        },
        {
            id: "sub18_masc",
            sigla: "Sub 18 Masc",
            nome: "Campeonato Distrital Sub 18 Masculino",
            escalao: "Sub 18",
            sexo: "Masculino",
            equipa_label: "Sub 18 Masculinos",
            tag: "ABVC • Distrital",
            tipo: "distrital",
            detalhe: "Fase Regular e Taça Distrital • AB Viana do Castelo",
            icon: "🏀",
            url_fpb: "https://www.fpb.pt/classificacao/associacao_5/",
            ativo: true,
            ordem: 3
        },
        {
            id: "sub16_fem",
            sigla: "Sub 16 Fem",
            nome: "Campeonato Distrital Sub 16 Feminino",
            escalao: "Sub 16",
            sexo: "Feminino",
            equipa_label: "Sub 16 Femininos",
            tag: "ABVC • Distrital",
            tipo: "distrital",
            detalhe: "Campeonato Inter-distrital • AB Viana do Castelo / FPB",
            icon: "🏀",
            url_fpb: "https://www.fpb.pt/classificacao/associacao_5/",
            ativo: true,
            ordem: 4
        },
        {
            id: "sub14_masc",
            sigla: "Sub 14 Masc",
            nome: "Campeonato Distrital Sub 14 Masculino",
            escalao: "Sub 14",
            sexo: "Masculino",
            equipa_label: "Sub 14 Masculinos",
            tag: "ABVC • Distrital",
            tipo: "distrital",
            detalhe: "Campeonato Distrital de Formação • AB Viana do Castelo",
            icon: "🏀",
            url_fpb: "https://www.fpb.pt/classificacao/associacao_5/",
            ativo: true,
            ordem: 5
        },
        {
            id: "sub14_fem",
            sigla: "Sub 14 Fem",
            nome: "Campeonato Distrital Sub 14 Feminino",
            escalao: "Sub 14",
            sexo: "Feminino",
            equipa_label: "Sub 14 Femininos",
            tag: "ABVC • Distrital",
            tipo: "distrital",
            detalhe: "Campeonato Distrital de Formação • AB Viana do Castelo",
            icon: "🏀",
            url_fpb: "https://www.fpb.pt/classificacao/associacao_5/",
            ativo: true,
            ordem: 6
        },
        {
            id: "minibasquete",
            sigla: "Minibasquete",
            nome: "Circuitos e Torneios de Minibasquete",
            escalao: "Mini 12",
            sexo: "Misto",
            equipa_label: "Mini 12, Mini 10, Mini 8 & BabyBasket",
            tag: "FPB / ABVC",
            tipo: "distrital",
            detalhe: "Festivais e Concentrações de Iniciação e Formação",
            icon: "⭐",
            url_fpb: "https://www.fpb.pt/clube/basket-clube-de-valenca/",
            ativo: true,
            ordem: 7
        }
    ];

    async function loadCompeticoesAdmin() {
        const tbody = document.getElementById('competicoes-table-body');
        if (tbody) {
            tbody.innerHTML = '<tr><td colspan="6" style="padding: 20px; text-align: center; color: var(--text-secondary);">A carregar competições...</td></tr>';
        }

        try {
            const { data, error } = await supabase
                .from('clube_config')
                .select('*')
                .eq('chave', 'competicoes')
                .maybeSingle();

            if (error) throw error;

            if (data && Array.isArray(data.dados) && data.dados.length > 0) {
                currentCompeticoes = data.dados;
                let precisouLimpar = false;
                // Auto-correção de consistência federativa em todas as tabelas de série (Vitória = 2 Pts, Derrota = 1 Pt)
                currentCompeticoes.forEach(comp => {
                    const isCN2 = comp.id === 'cn2' || (comp.sigla || '').toLowerCase() === 'cn2';
                    if (isCN2) {
                        if (Array.isArray(comp.jogos_serie)) {
                            const lenAntes = comp.jogos_serie.length;
                            comp.jogos_serie = comp.jogos_serie.filter(j => {
                                const c = (j.equipa_casa || '').toLowerCase();
                                const f = (j.equipa_fora || '').toLowerCase();
                                return !c.includes('maria') && !f.includes('maria');
                            });
                            if (comp.jogos_serie.length !== lenAntes) precisouLimpar = true;
                        }
                        if (Array.isArray(comp.tabela_serie)) {
                            const lenAntesEq = comp.tabela_serie.length;
                            comp.tabela_serie = comp.tabela_serie.filter(eq => !((eq.nome || '').toLowerCase().includes('maria')));
                            if (comp.tabela_serie.length !== lenAntesEq) precisouLimpar = true;
                            if (precisouLimpar && window.calcularClassificacaoEquipasSerie) {
                                comp.tabela_serie = window.calcularClassificacaoEquipasSerie(comp.tabela_serie, comp.jogos_serie);
                            }
                        }
                    }
                    if (Array.isArray(comp.tabela_serie) && comp.tabela_serie.length > 0) {
                        comp.tabela_serie.forEach(eq => {
                            const v = Number(eq.v) || 0;
                            const d = Number(eq.d) || 0;
                            const j = Number(eq.j) || (v + d);
                            const ptsMin = (v * 2) + (d * 1);
                            if (eq.pts === undefined || eq.pts === null || (j > 0 && Number(eq.pts) < ptsMin)) {
                                eq.pts = ptsMin;
                            }
                        });
                    }
                });
                if (precisouLimpar) {
                    await saveCompeticoesToSupabase(currentCompeticoes, false);
                    console.log("[Admin Auto-Fix]: CN2 limpo e persistido com sucesso no Supabase!");
                }
            } else {
                // Primeira inicialização com valores predefinidos
                currentCompeticoes = JSON.parse(JSON.stringify(DEFAULT_COMPETICOES_LIST));
                await saveCompeticoesToSupabase(currentCompeticoes, false);
            }

            if (tbody) {
                renderCompeticoesAdmin();
            }

        } catch (err) {
            console.error("Erro ao carregar competições no admin:", err);
            if (tbody) {
                tbody.innerHTML = '<tr><td colspan="6" style="padding: 20px; text-align: center; color: #dc2626;">Erro ao carregar competições.</td></tr>';
            }
        }
    }
    window.loadCompeticoesAdmin = loadCompeticoesAdmin;

    async function saveCompeticoesToSupabase(competicoesList, showToast = true) {
        try {
            const { error } = await supabase
                .from('clube_config')
                .upsert({
                    chave: 'competicoes',
                    dados: competicoesList,
                    updated_at: new Date()
                });

            if (error) throw error;

            if (showToast) {
                showCompeticoesStatus("✅ Competições guardadas com sucesso!", "#15803d");
            }
            return true;
        } catch (err) {
            console.error("Erro ao guardar competições:", err);
            if (showToast) {
                showCompeticoesStatus("❌ Erro ao guardar: " + err.message, "#dc2626");
            }
            return false;
        }
    }

    function showCompeticoesStatus(msg, color) {
        const statusEl = document.getElementById('msg-competicoes-status');
        if (!statusEl) return;
        statusEl.textContent = msg;
        statusEl.style.color = color;
        statusEl.style.background = color === '#15803d' ? 'rgba(22, 163, 74, 0.1)' : 'rgba(220, 38, 38, 0.1)';
        statusEl.style.border = `1px solid ${color}`;
        statusEl.classList.remove('hidden');
        setTimeout(() => {
            statusEl.classList.add('hidden');
        }, 4000);
    }

    function renderCompeticoesAdmin() {
        const tbody = document.getElementById('competicoes-table-body');
        if (!tbody) return;

        // Atualizar KPIs
        const total = currentCompeticoes.length;
        const ativas = currentCompeticoes.filter(c => c.ativo !== false).length;
        const inativas = total - ativas;
        const nacionais = currentCompeticoes.filter(c => c.tipo === 'nacional').length;

        if (document.getElementById('kpi-competicoes-total')) document.getElementById('kpi-competicoes-total').textContent = total;
        if (document.getElementById('kpi-competicoes-ativas')) document.getElementById('kpi-competicoes-ativas').textContent = ativas;
        if (document.getElementById('kpi-competicoes-inativas')) document.getElementById('kpi-competicoes-inativas').textContent = inativas;
        if (document.getElementById('kpi-competicoes-nacionais')) document.getElementById('kpi-competicoes-nacionais').textContent = nacionais;

        // Filtros
        const termoBusca = (document.getElementById('filtro-competicao-busca')?.value || '').toLowerCase().trim();
        const filtroEstado = document.getElementById('filtro-competicao-estado')?.value || '';
        const filtroTipo = document.getElementById('filtro-competicao-tipo')?.value || '';

        let filtradas = currentCompeticoes.filter(c => {
            if (filtroEstado === 'sim' && c.ativo === false) return false;
            if (filtroEstado === 'nao' && c.ativo !== false) return false;
            if (filtroTipo && c.tipo !== filtroTipo) return false;
            if (termoBusca) {
                const matchNome = (c.nome || '').toLowerCase().includes(termoBusca);
                const matchSigla = (c.sigla || '').toLowerCase().includes(termoBusca);
                const matchEscalao = (c.escalao || '').toLowerCase().includes(termoBusca);
                const matchEquipa = (c.equipa_label || '').toLowerCase().includes(termoBusca);
                if (!matchNome && !matchSigla && !matchEscalao && !matchEquipa) return false;
            }
            return true;
        });

        // Ordenar por ordem ascendente
        if (filtradas.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="padding: 25px; text-align: center; color: var(--text-secondary);">Nenhuma competição encontrada com os filtros selecionados.</td></tr>';
            return;
        }

        tbody.innerHTML = '';
        filtradas.forEach(comp => {
            const tr = document.createElement('tr');
            tr.style.borderBottom = "1px solid var(--border-color)";

            const isAtiva = comp.ativo !== false;
            const btnVisibilidade = isAtiva
                ? `<button type="button" class="btn-toggle-vis is-sim" onclick="window.toggleVisibilidadeCompeticao('${comp.id}')" title="Clique para desativar e ocultar do site">
                       🟢 SIM (Visível)
                   </button>`
                : `<button type="button" class="btn-toggle-vis is-nao" onclick="window.toggleVisibilidadeCompeticao('${comp.id}')" title="Clique para ativar e mostrar no site">
                       🔴 NÃO (Oculto)
                   </button>`;

            const badgeTag = comp.tipo === 'nacional'
                ? `<span style="background: rgba(245, 158, 11, 0.15); color: #b45309; padding: 3px 8px; border-radius: 6px; font-weight: 700; font-size: 0.75rem; border: 1px solid rgba(245, 158, 11, 0.3);">${comp.tag || 'FPB • Nacional'}</span>`
                : `<span style="background: rgba(126, 34, 206, 0.08); color: #7e22ce; padding: 3px 8px; border-radius: 6px; font-weight: 700; font-size: 0.75rem;">${comp.tag || 'ABVC • Distrital'}</span>`;

            tr.innerHTML = `
                <td style="padding: 12px; text-align: center; white-space: nowrap;">
                    ${btnVisibilidade}
                </td>
                <td style="padding: 12px;">
                    <div style="font-weight: 800; color: var(--text-primary); font-size: 0.95rem;">
                        ${comp.icon || '🏀'} ${comp.nome}
                    </div>
                    <div style="font-size: 0.8rem; color: var(--text-secondary); margin-top: 2px;">
                        Sigla: <strong>${comp.sigla || '--'}</strong> • ${comp.detalhe || ''}
                    </div>
                </td>
                <td style="padding: 12px;">
                    <span style="font-weight: 700; color: var(--accent-primary); font-size: 0.88rem;">${comp.escalao || 'BCV'}</span>
                    <span style="color: var(--text-secondary); font-size: 0.8rem; display: block;">${comp.sexo || 'Misto'} • ${comp.equipa_label || ''}</span>
                </td>
                <td style="padding: 12px;">
                    ${badgeTag}
                </td>
                <td style="padding: 12px; text-align: center; font-weight: 700; color: var(--text-secondary);">
                    ${comp.ordem || 1}
                </td>
                <td style="padding: 12px; text-align: center; white-space: nowrap;">
                    <button class="btn-action" onclick="window.gerirTabelaSerie('${comp.id}')" title="Gerir Quadro de Classificação da Série" style="background: rgba(126, 34, 206, 0.08); color: var(--accent-primary); border: 1px solid rgba(126, 34, 206, 0.25); font-weight: 700; padding: 4px 8px; border-radius: 6px; font-size: 0.78rem; margin-right: 5px; cursor: pointer;">📊 Série</button>
                    <button class="btn-action edit" onclick="window.editCompeticao('${comp.id}')" title="Editar Competição" style="margin-right: 5px;">✏️</button>
                    <button class="btn-action delete" onclick="window.deleteCompeticao('${comp.id}')" title="Eliminar Competição">🗑️</button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }

    // Toggle Sim / Não de Visibilidade com 1 Toque
    window.toggleVisibilidadeCompeticao = async function(id) {
        const comp = currentCompeticoes.find(c => c.id === id);
        if (!comp) return;

        const novoEstado = comp.ativo === false ? true : false;
        comp.ativo = novoEstado;

        renderCompeticoesAdmin();

        const success = await saveCompeticoesToSupabase(currentCompeticoes, false);
        if (success) {
            showCompeticoesStatus(
                novoEstado ? `🟢 "${comp.sigla}" agora está VISÍVEL no site público!` : `🔴 "${comp.sigla}" agora está OCULTA do site público!`,
                novoEstado ? '#15803d' : '#b91c1c'
            );
        }
    };

    // Editar Competição
    window.editCompeticao = function(id) {
        const comp = currentCompeticoes.find(c => c.id === id);
        if (!comp) return;

        document.getElementById('modal-competicao-title').textContent = "Editar Competição";
        document.getElementById('competicao-id').value = comp.id;
        document.getElementById('comp-nome').value = comp.nome || '';
        document.getElementById('comp-sigla').value = comp.sigla || '';
        document.getElementById('comp-escalao').value = comp.escalao || 'Seniores';
        document.getElementById('comp-sexo').value = comp.sexo || 'Masculino';
        document.getElementById('comp-equipa-label').value = comp.equipa_label || '';
        document.getElementById('comp-icon').value = comp.icon || '🏀';
        document.getElementById('comp-tag').value = comp.tag || 'FPB • Nacional';
        document.getElementById('comp-tipo').value = comp.tipo || 'distrital';
        document.getElementById('comp-detalhe').value = comp.detalhe || '';
        document.getElementById('comp-url-fpb').value = comp.url_fpb || '';
        if (document.getElementById('comp-inforcentro-stage')) document.getElementById('comp-inforcentro-stage').value = comp.inforcentro_stage || '';
        if (document.getElementById('comp-inforcentro-token')) document.getElementById('comp-inforcentro-token').value = comp.inforcentro_token || '';
        if (document.getElementById('comp-inforcentro-team')) document.getElementById('comp-inforcentro-team').value = comp.inforcentro_team || 'BC Valença';
        if (document.getElementById('comp-mostrar-agenda')) document.getElementById('comp-mostrar-agenda').checked = comp.mostrar_agenda !== false;
        if (document.getElementById('comp-mostrar-resultados')) document.getElementById('comp-mostrar-resultados').checked = comp.mostrar_resultados !== false;
        if (document.getElementById('comp-mostrar-classificacoes')) document.getElementById('comp-mostrar-classificacoes').checked = comp.mostrar_classificacoes !== false;
        document.getElementById('comp-ativo').value = comp.ativo !== false ? 'sim' : 'nao';
        document.getElementById('comp-ordem').value = comp.ordem || 1;

        const modal = document.getElementById('modal-competicao-container');
        if (modal) modal.classList.remove('hidden');
    };

    // Eliminar Competição
    window.deleteCompeticao = async function(id) {
        const comp = currentCompeticoes.find(c => c.id === id);
        if (!comp) return;

        if (!confirm(`Tem a certeza que deseja eliminar a competição "${comp.nome}"?`)) {
            return;
        }

        currentCompeticoes = currentCompeticoes.filter(c => c.id !== id);
        renderCompeticoesAdmin();
        await saveCompeticoesToSupabase(currentCompeticoes, true);
    };

    // Submissão do Formulário de Competição
    const formCompeticao = document.getElementById('form-competicao');
    if (formCompeticao) {
        formCompeticao.addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = document.getElementById('competicao-id').value;
            const nome = document.getElementById('comp-nome').value.trim();
            const sigla = document.getElementById('comp-sigla').value.trim();
            const escalao = document.getElementById('comp-escalao').value;
            const sexo = document.getElementById('comp-sexo').value;
            const equipa_label = document.getElementById('comp-equipa-label').value.trim() || `${escalao} ${sexo}`;
            const icon = document.getElementById('comp-icon').value;
            const tag = document.getElementById('comp-tag').value.trim() || 'FPB';
            const tipo = document.getElementById('comp-tipo').value;
            const detalhe = document.getElementById('comp-detalhe').value.trim();
            const url_fpb = document.getElementById('comp-url-fpb').value.trim();
            const inforcentro_stage = (document.getElementById('comp-inforcentro-stage')?.value || '').trim();
            const inforcentro_token = (document.getElementById('comp-inforcentro-token')?.value || '').trim();
            const inforcentro_team = (document.getElementById('comp-inforcentro-team')?.value || 'BC Valença').trim();
            const mostrar_agenda = document.getElementById('comp-mostrar-agenda') ? document.getElementById('comp-mostrar-agenda').checked : true;
            const mostrar_resultados = document.getElementById('comp-mostrar-resultados') ? document.getElementById('comp-mostrar-resultados').checked : true;
            const mostrar_classificacoes = document.getElementById('comp-mostrar-classificacoes') ? document.getElementById('comp-mostrar-classificacoes').checked : true;
            const ativo = document.getElementById('comp-ativo').value === 'sim';
            const ordem = parseInt(document.getElementById('comp-ordem').value, 10) || 1;

            const btnSave = document.getElementById('btn-save-competicao');
            btnSave.disabled = true;
            btnSave.textContent = "A guardar...";

            if (id) {
                // Atualizar existente
                const idx = currentCompeticoes.findIndex(c => c.id === id);
                if (idx !== -1) {
                    currentCompeticoes[idx] = {
                        ...currentCompeticoes[idx],
                        nome, sigla, escalao, sexo, equipa_label, icon, tag, tipo, detalhe, url_fpb, inforcentro_stage, inforcentro_token, inforcentro_team, mostrar_agenda, mostrar_resultados, mostrar_classificacoes, ativo, ordem
                    };
                }
            } else {
                // Criar nova
                const novoId = 'comp_' + Date.now();
                currentCompeticoes.push({
                    id: novoId,
                    nome, sigla, escalao, sexo, equipa_label, icon, tag, tipo, detalhe, url_fpb, inforcentro_stage, inforcentro_token, inforcentro_team, mostrar_agenda, mostrar_resultados, mostrar_classificacoes, ativo, ordem
                });
            }

            const success = await saveCompeticoesToSupabase(currentCompeticoes, true);
            btnSave.disabled = false;
            btnSave.textContent = "Guardar Competição";

            if (success) {
                document.getElementById('modal-competicao-container').classList.add('hidden');
                formCompeticao.reset();
                renderCompeticoesAdmin();
            }
        });
    }

    // Botões de Abertura / Fecho do Modal de Competições
    const btnNovaComp = document.getElementById('btn-nova-competicao');
    if (btnNovaComp) {
        btnNovaComp.addEventListener('click', () => {
            document.getElementById('modal-competicao-title').textContent = "Adicionar Competição";
            document.getElementById('competicao-id').value = '';
            if (formCompeticao) formCompeticao.reset();
            if (document.getElementById('comp-url-fpb')) document.getElementById('comp-url-fpb').value = '';
            if (document.getElementById('comp-inforcentro-stage')) document.getElementById('comp-inforcentro-stage').value = '';
            if (document.getElementById('comp-inforcentro-token')) document.getElementById('comp-inforcentro-token').value = '';
            if (document.getElementById('comp-inforcentro-team')) document.getElementById('comp-inforcentro-team').value = 'BC Valença';
            if (document.getElementById('comp-mostrar-agenda')) document.getElementById('comp-mostrar-agenda').checked = true;
            if (document.getElementById('comp-mostrar-resultados')) document.getElementById('comp-mostrar-resultados').checked = true;
            if (document.getElementById('comp-mostrar-classificacoes')) document.getElementById('comp-mostrar-classificacoes').checked = true;
            document.getElementById('comp-ativo').value = 'sim';
            document.getElementById('comp-ordem').value = currentCompeticoes.length + 1;
            document.getElementById('modal-competicao-container').classList.remove('hidden');
        });
    }

    const btnCloseModalComp = document.getElementById('btn-close-modal-competicao');
    if (btnCloseModalComp) {
        btnCloseModalComp.addEventListener('click', () => {
            document.getElementById('modal-competicao-container').classList.add('hidden');
        });
    }

    const btnCancelModalComp = document.getElementById('btn-cancel-modal-competicao');
    if (btnCancelModalComp) {
        btnCancelModalComp.addEventListener('click', () => {
            document.getElementById('modal-competicao-container').classList.add('hidden');
        });
    }

    // Repor Competições Predefinidas
    const btnReporComp = document.getElementById('btn-repor-competicoes');
    if (btnReporComp) {
        btnReporComp.addEventListener('click', async () => {
            if (!confirm("Tem a certeza que deseja repor as 7 competições predefinidas oficiais da FPB/ABVC?")) {
                return;
            }
            currentCompeticoes = JSON.parse(JSON.stringify(DEFAULT_COMPETICOES_LIST));
            renderCompeticoesAdmin();
            await saveCompeticoesToSupabase(currentCompeticoes, true);
        });
    }

    // =========================================================================
    // GESTÃO DA TABELA DA SÉRIE COMPLETA (Todas as equipas da mesma série)
    // =========================================================================
    let currentSerieCompId = null;
    let currentEquipasSerie = [];
    let currentJogosSerie = [];

    // Catálogo das Equipas Oficiais de cada Série (Época 2026/2027)
    const SERIES_OFICIAIS_BCV_GLOBAL = {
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

    const FPB_CLUB_LOGOS_ADMIN = {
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

    function obterLogoEquipaAdmin(nomeEquipa, dbLogo) {
        if (dbLogo && typeof dbLogo === 'string' && dbLogo.trim().startsWith('http')) return dbLogo.trim();
        if (!nomeEquipa) return '';
        const norm = nomeEquipa.toLowerCase().trim();
        if (FPB_CLUB_LOGOS_ADMIN[norm]) return FPB_CLUB_LOGOS_ADMIN[norm];
        for (const [chave, url] of Object.entries(FPB_CLUB_LOGOS_ADMIN)) {
            if (norm.includes(chave) || chave.includes(norm)) return url;
        }
        return '';
    }
    window.obterLogoEquipa = window.obterLogoEquipa || obterLogoEquipaAdmin;

    window.alternarSubAbaSerie = function(aba) {
        const btnClass = document.getElementById('btn-sub-serie-classificacao');
        const btnJogos = document.getElementById('btn-sub-serie-jogos');
        const paneClass = document.getElementById('sub-aba-serie-classificacao');
        const paneJogos = document.getElementById('sub-aba-serie-jogos');

        if (aba === 'classificacao') {
            if (paneClass) paneClass.style.display = 'block';
            if (paneJogos) paneJogos.style.display = 'none';
            if (btnClass) {
                btnClass.classList.add('active');
                btnClass.style.background = '#fff';
                btnClass.style.color = 'var(--accent-primary)';
                btnClass.style.boxShadow = '0 1px 3px rgba(0,0,0,0.1)';
            }
            if (btnJogos) {
                btnJogos.classList.remove('active');
                btnJogos.style.background = 'transparent';
                btnJogos.style.color = 'var(--text-secondary)';
                btnJogos.style.boxShadow = 'none';
            }
        } else {
            if (paneClass) paneClass.style.display = 'none';
            if (paneJogos) paneJogos.style.display = 'block';
            if (btnJogos) {
                btnJogos.classList.add('active');
                btnJogos.style.background = '#fff';
                btnJogos.style.color = 'var(--accent-primary)';
                btnJogos.style.boxShadow = '0 1px 3px rgba(0,0,0,0.1)';
            }
            if (btnClass) {
                btnClass.classList.remove('active');
                btnClass.style.background = 'transparent';
                btnClass.style.color = 'var(--text-secondary)';
                btnClass.style.boxShadow = 'none';
            }
            popularSelectsEquipasJogo();
            renderJogosSerieModal();
        }
    };

    function popularSelectsEquipasJogo() {
        const selCasa = document.getElementById('serie-novo-equipa-casa');
        const selFora = document.getElementById('serie-novo-equipa-fora');
        if (!selCasa || !selFora) return;

        const valCasaAnterior = selCasa.value;
        const valForaAnterior = selFora.value;

        const equipas = (currentEquipasSerie || [])
            .map(eq => (eq.nome || '').trim())
            .filter(n => n.length > 0);

        if (equipas.length === 0) {
            selCasa.innerHTML = '<option value="">Sem equipas configuradas</option>';
            selFora.innerHTML = '<option value="">Sem equipas configuradas</option>';
            return;
        }

        const opts = equipas.map(nome => `<option value="${nome}">${nome}</option>`).join('');
        selCasa.innerHTML = opts;
        selFora.innerHTML = opts;

        if (valCasaAnterior && equipas.includes(valCasaAnterior)) selCasa.value = valCasaAnterior;
        else selCasa.selectedIndex = 0;

        if (valForaAnterior && equipas.includes(valForaAnterior)) selFora.value = valForaAnterior;
        else if (equipas.length > 1) selFora.selectedIndex = 1;
    }

    function renderJogosSerieModal() {
        const container = document.getElementById('serie-jogos-lista-container');
        const countBadge = document.getElementById('serie-jogos-badge-count');
        if (countBadge) countBadge.textContent = (currentJogosSerie || []).length;
        if (!container) return;

        if (!currentJogosSerie || currentJogosSerie.length === 0) {
            container.innerHTML = `
                <div style="padding: 24px 15px; text-align: center; color: var(--text-secondary); font-size: 0.85rem;">
                    🏀 Nenhum jogo registado para esta série ainda.<br>
                    <span style="font-size: 0.78rem;">Registe os resultados dos jogos da jornada no formulário acima ou clique em "📥 Puxar Resultados BCV Existentes".</span>
                </div>
            `;
            return;
        }

        const ordenados = [...currentJogosSerie].sort((a, b) => {
            const jA = Number(a.jornada) || 1;
            const jB = Number(b.jornada) || 1;
            if (jA !== jB) return jA - jB;
            return (a.data || '').localeCompare(b.data || '');
        });

        container.innerHTML = '';
        ordenados.forEach((j, originalIdx) => {
            const realIdx = currentJogosSerie.indexOf(j);
            const isBCVCasa = (j.equipa_casa || '').toLowerCase().includes('valença') || (j.equipa_casa || '').toLowerCase().includes('bcv');
            const isBCVFora = (j.equipa_fora || '').toLowerCase().includes('valença') || (j.equipa_fora || '').toLowerCase().includes('bcv');

            const item = document.createElement('div');
            item.style.cssText = `
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 8px 12px;
                border-radius: 6px;
                background: ${isBCVCasa || isBCVFora ? 'rgba(126, 34, 206, 0.05)' : '#f8fafc'};
                border: 1px solid ${isBCVCasa || isBCVFora ? 'rgba(126, 34, 206, 0.25)' : 'var(--border-color)'};
                gap: 10px;
                font-size: 0.84rem;
            `;

            const dataFmt = j.data ? formatDate(j.data) : 'Data a definir';
            const jNum = j.jornada ? `Jornada ${j.jornada}` : 'Jornada';

            item.innerHTML = `
                <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                    <span style="background: rgba(126, 34, 206, 0.12); color: var(--accent-primary); font-weight: 700; font-size: 0.75rem; padding: 2px 7px; border-radius: 4px;">
                        ${jNum}
                    </span>
                    <span style="font-size: 0.78rem; color: var(--text-secondary);">📅 ${dataFmt}</span>
                </div>

                <div style="flex: 1; display: flex; align-items: center; justify-content: center; gap: 8px; font-weight: 700;">
                    <span style="text-align: right; color: ${isBCVCasa ? 'var(--accent-primary)' : 'var(--text-primary)'}; flex: 1;">${j.equipa_casa}</span>
                    <span style="background: linear-gradient(135deg, #7e22ce, #9333ea); color: #fff; padding: 2px 10px; border-radius: 5px; font-weight: 800; font-size: 0.92rem; white-space: nowrap; box-shadow: 0 2px 6px rgba(126,34,206,0.25);">
                        ${j.pontos_casa} - ${j.pontos_fora}
                    </span>
                    <span style="text-align: left; color: ${isBCVFora ? 'var(--accent-primary)' : 'var(--text-primary)'}; flex: 1;">${j.equipa_fora}</span>
                </div>

                <div style="display: flex; align-items: center; gap: 5px;">
                    <button type="button" onclick="window.editarJogoSerie(${realIdx})" class="btn-action edit" title="Editar Resultado" style="padding: 3px 6px; font-size: 0.8rem;">✏️</button>
                    <button type="button" onclick="window.removerJogoSerie(${realIdx})" class="btn-action delete" title="Eliminar Jogo" style="padding: 3px 6px; font-size: 0.8rem;">🗑️</button>
                </div>
            `;
            container.appendChild(item);
        });
    }

    window.adicionarJogoSerie = function() {
        const editIdx = parseInt(document.getElementById('serie-jogo-edit-idx')?.value ?? '-1', 10);
        const jornada = parseInt(document.getElementById('serie-novo-jornada')?.value || '1', 10) || 1;
        const data = document.getElementById('serie-novo-data')?.value || '';
        let equipaCasa = document.getElementById('serie-novo-equipa-casa')?.value?.trim() || '';
        let equipaFora = document.getElementById('serie-novo-equipa-fora')?.value?.trim() || '';
        if (/vigoros/i.test(equipaCasa)) equipaCasa = 'ACR Vigorosa';
        if (/vigoros/i.test(equipaFora)) equipaFora = 'ACR Vigorosa';
        const ptsCasaRaw = document.getElementById('serie-novo-pts-casa')?.value;
        const ptsForaRaw = document.getElementById('serie-novo-pts-fora')?.value;

        if (!equipaCasa || !equipaFora) {
            alert("Por favor selecione ambas as equipas.");
            return;
        }
        if (equipaCasa === equipaFora) {
            alert("A equipa da casa e a equipa visitante não podem ser a mesma.");
            return;
        }
        if (ptsCasaRaw === '' || ptsForaRaw === '' || isNaN(Number(ptsCasaRaw)) || isNaN(Number(ptsForaRaw))) {
            alert("Por favor introduza a pontuação de ambas as equipas.");
            return;
        }

        const pontosCasa = parseInt(ptsCasaRaw, 10);
        const pontosFora = parseInt(ptsForaRaw, 10);

        const jogoObj = {
            id: editIdx >= 0 && currentJogosSerie[editIdx]?.id ? currentJogosSerie[editIdx].id : ('js_' + Date.now()),
            jornada,
            data,
            equipa_casa: equipaCasa,
            equipa_fora: equipaFora,
            pontos_casa: pontosCasa,
            pontos_fora: pontosFora
        };

        if (editIdx >= 0 && editIdx < currentJogosSerie.length) {
            currentJogosSerie[editIdx] = jogoObj;
        } else {
            currentJogosSerie.push(jogoObj);
        }

        window.cancelarEdicaoJogoSerie();
        renderJogosSerieModal();

        // Recalcular automaticamente a classificação
        window.recalcularClassificacaoAutomaticamente(false);
    };

    window.editarJogoSerie = function(idx) {
        const j = currentJogosSerie[idx];
        if (!j) return;

        document.getElementById('serie-jogo-edit-idx').value = idx;
        document.getElementById('serie-novo-jornada').value = j.jornada || 1;
        document.getElementById('serie-novo-data').value = j.data || '';
        popularSelectsEquipasJogo();
        document.getElementById('serie-novo-equipa-casa').value = j.equipa_casa;
        document.getElementById('serie-novo-equipa-fora').value = j.equipa_fora;
        document.getElementById('serie-novo-pts-casa').value = j.pontos_casa;
        document.getElementById('serie-novo-pts-fora').value = j.pontos_fora;

        document.getElementById('serie-jogo-form-title').textContent = `✏️ A Editar Jogo: ${j.equipa_casa} vs ${j.equipa_fora}`;
        document.getElementById('btn-salvar-jogo-serie').textContent = "💾 Atualizar Jogo";
        document.getElementById('btn-cancelar-edicao-jogo-serie').style.display = 'inline-block';
    };

    window.cancelarEdicaoJogoSerie = function() {
        const editIdxEl = document.getElementById('serie-jogo-edit-idx');
        if (editIdxEl) editIdxEl.value = "-1";
        if (document.getElementById('serie-novo-pts-casa')) document.getElementById('serie-novo-pts-casa').value = '';
        if (document.getElementById('serie-novo-pts-fora')) document.getElementById('serie-novo-pts-fora').value = '';
        if (document.getElementById('serie-jogo-form-title')) document.getElementById('serie-jogo-form-title').textContent = "➕ Registar Resultado de Jogo da Série";
        if (document.getElementById('btn-salvar-jogo-serie')) document.getElementById('btn-salvar-jogo-serie').textContent = "➕ Registar Jogo";
        if (document.getElementById('btn-cancelar-edicao-jogo-serie')) document.getElementById('btn-cancelar-edicao-jogo-serie').style.display = 'none';
    };

    window.removerJogoSerie = async function(idx) {
        const j = currentJogosSerie[idx];
        if (!j) return;
        if (!confirm(`Tem a certeza que deseja eliminar o jogo "${j.equipa_casa} vs ${j.equipa_fora}" da série?`)) return;

        const isBCV = /valen[cç]a|bcv/i.test(j.equipa_casa || '') || /valen[cç]a|bcv/i.test(j.equipa_fora || '');
        if (isBCV && j.data) {
            const removerPublico = confirm("Este jogo envolve o BC Valença. Deseja eliminá-lo também da Gestão de Resultados e do site público?");
            if (removerPublico) {
                try {
                    const { data: resGames } = await supabase.from('resultados_bcv').select('id, data_jogo, equipa_casa, equipa_fora');
                    const match = (resGames || []).find(r => 
                        r.data_jogo === j.data && 
                        compararEquipasIguais(r.equipa_casa, j.equipa_casa) && 
                        compararEquipasIguais(r.equipa_fora, j.equipa_fora)
                    );
                    if (match) {
                        await supabase.from('resultados_bcv').delete().eq('id', match.id);
                        await loadResultados();
                    }
                } catch (e) {
                    console.error("Erro ao remover de resultados_bcv:", e);
                }
            }
        }

        currentJogosSerie.splice(idx, 1);
        renderJogosSerieModal();
        window.recalcularClassificacaoAutomaticamente(false);
    };

    window.recalcularClassificacaoAutomaticamente = function(showToast = false) {
        if (!currentEquipasSerie || currentEquipasSerie.length === 0) {
            if (showToast) alert("Adicione primeiro as equipas da série.");
            return;
        }

        const statsMap = {};
        currentEquipasSerie.forEach(eq => {
            const nome = (eq.nome || '').trim();
            if (!nome) return;
            statsMap[nome.toLowerCase()] = {
                nome: nome,
                j: 0,
                v: 0,
                d: 0,
                pm: 0,
                ps: 0,
                pts: 0
            };
        });

        (currentJogosSerie || []).forEach(j => {
            const cNome = (j.equipa_casa || '').trim();
            const fNome = (j.equipa_fora || '').trim();
            const cKey = cNome.toLowerCase();
            const fKey = fNome.toLowerCase();

            const pCasa = Number(j.pontos_casa);
            const pFora = Number(j.pontos_fora);
            if (isNaN(pCasa) || isNaN(pFora)) return;

            if (!statsMap[cKey]) statsMap[cKey] = { nome: cNome, j: 0, v: 0, d: 0, pm: 0, ps: 0, pts: 0 };
            if (!statsMap[fKey]) statsMap[fKey] = { nome: fNome, j: 0, v: 0, d: 0, pm: 0, ps: 0, pts: 0 };

            statsMap[cKey].j += 1;
            statsMap[fKey].j += 1;
            statsMap[cKey].pm += pCasa;
            statsMap[cKey].ps += pFora;
            statsMap[fKey].pm += pFora;
            statsMap[fKey].ps += pCasa;

            if (pCasa > pFora) {
                statsMap[cKey].v += 1;
                statsMap[cKey].pts += 2; // Vitória FPB = 2 pts
                statsMap[fKey].d += 1;
                statsMap[fKey].pts += 1; // Derrota FPB = 1 pt (Regra Oficial: Vitória = 2 Pts | Derrota = 1 Pt)
            } else if (pFora > pCasa) {
                statsMap[fKey].v += 1;
                statsMap[fKey].pts += 2; // Vitória FPB = 2 pts
                statsMap[cKey].d += 1;
                statsMap[cKey].pts += 1; // Derrota FPB = 1 pt
            } else {
                // Jogo 0 - 0 / Empate FPB (Opção A): Ambas as equipas ganham 1 ponto e registam 1 derrota (J = V + D)
                statsMap[cKey].d += 1;
                statsMap[cKey].pts += 1;
                statsMap[fKey].d += 1;
                statsMap[fKey].pts += 1;
            }
        });

        const equipasCalculadas = Object.values(statsMap).map(eq => ({
            ...eq,
            dif: eq.pm - eq.ps
        }));

        equipasCalculadas.sort((a, b) => {
            if (b.pts !== a.pts) return b.pts - a.pts;
            if (b.dif !== a.dif) return b.dif - a.dif;
            return b.pm - a.pm;
        });

        currentEquipasSerie = equipasCalculadas.map((eq, idx) => ({
            pos: idx + 1,
            ...eq
        }));

        renderTabelaSerieModal();

        if (showToast) {
            alert(`✅ Classificação recalculada com sucesso a partir de ${currentJogosSerie.length} jogo(s)!`);
        }
    };

    window.puxarJogosBCVParaSerie = function() {
        if (!currentSerieCompId) return;
        const comp = currentCompeticoes.find(c => c.id === currentSerieCompId);
        if (!comp) return;

        const esc = (comp.escalao || '').toLowerCase();
        const sex = (comp.sexo || '').toLowerCase();

        const jogosComp = (currentResultadosGames || []).filter(j => {
            const jEsc = (j.escalao || '').toLowerCase();
            const jComp = (j.competicao || '').toLowerCase();
            const matchEsc = jEsc.includes(esc.replace('sub ', 'sub')) || jComp.includes(esc);
            const matchSex = sex === 'feminino' ? (jComp.includes('fem') || jEsc.includes('fem')) : (!jComp.includes('fem') && !jEsc.includes('fem'));
            return matchEsc && matchSex && j.pontos_casa !== null && j.pontos_fora !== null;
        });

        if (jogosComp.length === 0) {
            alert("Não foram encontrados resultados do BC Valença na base de dados para este escalão.");
            return;
        }

        let adicionados = 0;
        jogosComp.forEach(j => {
            const cNome = (j.equipa_casa || '').trim();
            const fNome = (j.equipa_fora || '').trim();
            const pCasa = parseInt(j.pontos_casa, 10);
            const pFora = parseInt(j.pontos_fora, 10);

            const existe = currentJogosSerie.some(item => 
                item.equipa_casa.toLowerCase() === cNome.toLowerCase() && 
                item.equipa_fora.toLowerCase() === fNome.toLowerCase() &&
                item.data === j.data_jogo
            );

            if (!existe) {
                currentJogosSerie.push({
                    id: 'bcv_' + (j.fpb_id || j.id || Date.now()),
                    jornada: 1,
                    data: j.data_jogo || '',
                    equipa_casa: cNome,
                    equipa_fora: fNome,
                    pontos_casa: pCasa,
                    pontos_fora: pFora
                });
                adicionados++;
            }
        });

        renderJogosSerieModal();
        window.recalcularClassificacaoAutomaticamente(false);
        alert(`✅ ${adicionados} jogo(s) do BC Valença importados para a série!`);
    };

    window.gerirTabelaSerie = function(id) {
        if (!currentCompeticoes || currentCompeticoes.length === 0) {
            alert("A carregar competições... Por favor aguarde um segundo e tente novamente.");
            return;
        }

        const comp = currentCompeticoes.find(c => c.id === id) || currentCompeticoes[0];
        if (!comp) return;

        currentSerieCompId = comp.id;
        if (document.getElementById('serie-comp-id')) document.getElementById('serie-comp-id').value = comp.id;
        if (document.getElementById('modal-serie-title')) document.getElementById('modal-serie-title').textContent = `📊 Quadro da Série: ${comp.sigla || comp.nome}`;
        if (document.getElementById('modal-serie-subtitle')) document.getElementById('modal-serie-subtitle').textContent = `Série de ${comp.nome} (${comp.escalao} ${comp.sexo}) • Época 2026/2027`;
        if (document.getElementById('link-abrir-fpb-modal')) {
            document.getElementById('link-abrir-fpb-modal').href = comp.url_fpb || 'https://www.fpb.pt/competicoes/';
        }

        const selectComp = document.getElementById('select-serie-comp-ativo');
        if (selectComp) {
            selectComp.innerHTML = currentCompeticoes.filter(c => c.ativo !== false).map(c => `
                <option value="${c.id}" ${c.id === comp.id ? 'selected' : ''}>
                    ${c.icon || '🏀'} ${c.nome} (${c.escalao} ${c.sexo})
                </option>
            `).join('');
        }

        currentEquipasSerie = Array.isArray(comp.tabela_serie) ? JSON.parse(JSON.stringify(comp.tabela_serie)) : [];
        currentJogosSerie = Array.isArray(comp.jogos_serie) ? JSON.parse(JSON.stringify(comp.jogos_serie)) : [];

        // Normalizar ACR Vigoroso para ACR Vigorosa nos jogos da série
        if (Array.isArray(currentJogosSerie)) {
            currentJogosSerie.forEach(j => {
                if (j.equipa_casa && /vigoroso/i.test(j.equipa_casa)) j.equipa_casa = 'ACR Vigorosa';
                if (j.equipa_fora && /vigoroso/i.test(j.equipa_fora)) j.equipa_fora = 'ACR Vigorosa';
            });
        }

        // Unificar equipas duplicadas por grafia (ex: ACR Vigoroso -> ACR Vigorosa)
        if (Array.isArray(currentEquipasSerie) && currentEquipasSerie.length > 0) {
            const mapEq = {};
            currentEquipasSerie.forEach(eq => {
                let nome = (eq.nome || '').trim();
                if (/vigoros/i.test(nome)) nome = 'ACR Vigorosa';
                const key = nome.toLowerCase();
                const v = Number(eq.v) || 0;
                const d = Number(eq.d) || 0;
                const j = Number(eq.j) || (v + d);
                const pm = Number(eq.pm) || 0;
                const ps = Number(eq.ps) || 0;
                const ptsMin = (v * 2) + (d * 1);
                let pts = Number(eq.pts);
                if (isNaN(pts) || pts === undefined || ((v + d) > 0 && pts < ptsMin)) pts = ptsMin;

                if (!mapEq[key]) {
                    mapEq[key] = {
                        pos: eq.pos,
                        nome: nome,
                        logo: eq.logo || (window.obterLogoEquipa ? window.obterLogoEquipa(nome) : null),
                        j, v, d, pm, ps, pts
                    };
                } else {
                    mapEq[key].j += j;
                    mapEq[key].v += v;
                    mapEq[key].d += d;
                    mapEq[key].pm += pm;
                    mapEq[key].ps += ps;
                    mapEq[key].pts += pts;
                    if (!mapEq[key].logo && eq.logo) mapEq[key].logo = eq.logo;
                }
            });
            currentEquipasSerie = Object.values(mapEq).map(eq => ({ ...eq, dif: eq.pm - eq.ps }));
            currentEquipasSerie.sort((a, b) => {
                if (b.pts !== a.pts) return b.pts - a.pts;
                if (b.dif !== a.dif) return b.dif - a.dif;
                if (b.v !== a.v) return b.v - a.v;
                return (b.pm || 0) - (a.pm || 0);
            });
            currentEquipasSerie.forEach((eq, idx) => { eq.pos = idx + 1; });
        }

        // Garantir coerência e integridade das pontuações segundo a Regra Oficial FPB (Vitória = 2 Pts, Derrota = 1 Pt)
        if (Array.isArray(currentEquipasSerie) && currentEquipasSerie.length > 0) {
            let alterouPontuacao = false;
            currentEquipasSerie.forEach(eq => {
                const v = Number(eq.v) || 0;
                const d = Number(eq.d) || 0;
                const j = Number(eq.j) || (v + d);
                const ptsOficial = (v * 2) + (d * 1);
                if (eq.pts === undefined || eq.pts === null || (j > 0 && Number(eq.pts) < ptsOficial)) {
                    eq.pts = ptsOficial;
                    alterouPontuacao = true;
                }
            });
            if (alterouPontuacao) {
                currentEquipasSerie.sort((a, b) => {
                    const ptsA = Number(a.pts) || 0;
                    const ptsB = Number(b.pts) || 0;
                    if (ptsB !== ptsA) return ptsB - ptsA;
                    const difA = (Number(a.pm) || 0) - (Number(a.ps) || 0);
                    const difB = (Number(b.pm) || 0) - (Number(b.ps) || 0);
                    if (difB !== difA) return difB - difA;
                    return (Number(b.pm) || 0) - (Number(a.pm) || 0);
                });
                currentEquipasSerie.forEach((eq, idx) => {
                    eq.pos = idx + 1;
                });
            }
        }

        // Se estiver vazia ou com menos de 2 equipas, carregar por defeito as equipas conhecidas da série
        if (currentEquipasSerie.length < 2) {
            const sKey = (comp.id || '').toLowerCase();
            if (sKey === 'sub14_fem' || sKey.includes('sub14_fem') || (comp.sigla || '').toLowerCase().includes('sub 14 fem')) {
                currentEquipasSerie = [
                    { pos: 1, nome: "BC Valença", j: 1, v: 1, d: 0, pm: 134, ps: 4, dif: 130, pts: 2 },
                    { pos: 2, nome: "Restauradores da Granja", j: 1, v: 1, d: 0, pm: 20, ps: 0, dif: 20, pts: 2 },
                    { pos: 3, nome: "Famalicense AC", j: 1, v: 0, d: 1, pm: 0, ps: 20, dif: -20, pts: 1 },
                    { pos: 4, nome: "CB Viana", j: 1, v: 0, d: 1, pm: 4, ps: 134, dif: -130, pts: 1 },
                    { pos: 5, nome: "Barca BC", j: 0, v: 0, d: 0, pm: 0, ps: 0, dif: 0, pts: 0 },
                    { pos: 6, nome: "Futebol Clube de Vizela", j: 0, v: 0, d: 0, pm: 0, ps: 0, dif: 0, pts: 0 },
                    { pos: 7, nome: "BC Limiense - B", j: 0, v: 0, d: 0, pm: 0, ps: 0, dif: 0, pts: 0 }
                ];
            } else if (sKey === 'sub16_fem' || sKey.includes('sub16_fem') || (comp.sigla || '').toLowerCase().includes('sub 16 fem')) {
                currentEquipasSerie = [
                    { pos: 1, nome: "Famalicense AC", j: 1, v: 1, d: 0, pm: 54, ps: 40, dif: 14, pts: 2 },
                    { pos: 2, nome: "BC Valença", j: 1, v: 0, d: 1, pm: 40, ps: 54, dif: -14, pts: 1 },
                    { pos: 3, nome: "BC Limiense", j: 0, v: 0, d: 0, pm: 0, ps: 0, dif: 0, pts: 0 },
                    { pos: 4, nome: "Futebol Clube de Vizela", j: 0, v: 0, d: 0, pm: 0, ps: 0, dif: 0, pts: 0 },
                    { pos: 5, nome: "GDAS Basket", j: 0, v: 0, d: 0, pm: 0, ps: 0, dif: 0, pts: 0 },
                    { pos: 6, nome: "CB Viana", j: 0, v: 0, d: 0, pm: 0, ps: 0, dif: 0, pts: 0 },
                    { pos: 7, nome: "Monção BC", j: 0, v: 0, d: 0, pm: 0, ps: 0, dif: 0, pts: 0 }
                ];
            } else if (sKey === 'sub18_masc' || sKey.includes('sub18_masc') || (comp.sigla || '').toLowerCase().includes('sub 18')) {
                currentEquipasSerie = [
                    { pos: 1, nome: "CB Viana", j: 1, v: 1, d: 0, pm: 123, ps: 23, dif: 100, pts: 2 },
                    { pos: 2, nome: "BC Valença", j: 1, v: 0, d: 1, pm: 23, ps: 123, dif: -100, pts: 1 },
                    { pos: 3, nome: "Restauradores da Granja", j: 0, v: 0, d: 0, pm: 0, ps: 0, dif: 0, pts: 0 },
                    { pos: 4, nome: "Famalicense AC - B", j: 0, v: 0, d: 0, pm: 0, ps: 0, dif: 0, pts: 0 },
                    { pos: 5, nome: "Monção BC", j: 0, v: 0, d: 0, pm: 0, ps: 0, dif: 0, pts: 0 },
                    { pos: 6, nome: "SC Maria da Fonte", j: 0, v: 0, d: 0, pm: 0, ps: 0, dif: 0, pts: 0 },
                    { pos: 7, nome: "GDAS Basket", j: 0, v: 0, d: 0, pm: 0, ps: 0, dif: 0, pts: 0 },
                    { pos: 8, nome: "ATC", j: 0, v: 0, d: 0, pm: 0, ps: 0, dif: 0, pts: 0 }
                ];
            } else if (sKey === 'cn2' || sKey.includes('cn2') || (comp.sigla || '').toLowerCase().includes('cn2') || (comp.escalao || '').toLowerCase().includes('sen')) {
                currentEquipasSerie = [
                    { pos: 1, nome: "UAA Aroso", j: 1, v: 1, d: 0, pm: 0, ps: 0, dif: 0, pts: 2 },
                    { pos: 2, nome: "CD Aves", j: 1, v: 1, d: 0, pm: 0, ps: 0, dif: 0, pts: 2 },
                    { pos: 3, nome: "BC Valença", j: 1, v: 1, d: 0, pm: 73, ps: 67, dif: 6, pts: 2 },
                    { pos: 4, nome: "Monção BC", j: 1, v: 0, d: 1, pm: 67, ps: 73, dif: -6, pts: 1 },
                    { pos: 5, nome: "BC Limiense", j: 1, v: 0, d: 1, pm: 0, ps: 0, dif: 0, pts: 1 },
                    { pos: 6, nome: "GD Bolacesto", j: 1, v: 0, d: 1, pm: 0, ps: 0, dif: 0, pts: 1 },
                    { pos: 7, nome: "SC Muya", j: 0, v: 0, d: 0, pm: 0, ps: 0, dif: 0, pts: 0 },
                    { pos: 8, nome: "GDB Leça", j: 0, v: 0, d: 0, pm: 0, ps: 0, dif: 0, pts: 0 },
                    { pos: 9, nome: "Mirandela BC / O CERDOURA", j: 0, v: 0, d: 0, pm: 0, ps: 0, dif: 0, pts: 0 },
                    { pos: 10, nome: "CDJ Régio", j: 0, v: 0, d: 0, pm: 0, ps: 0, dif: 0, pts: 0 },
                    { pos: 11, nome: "ACR Vigorosa", j: 0, v: 0, d: 0, pm: 0, ps: 0, dif: 0, pts: 0 },
                    { pos: 12, nome: "CAAS Padaria Ribeiro", j: 0, v: 0, d: 0, pm: 0, ps: 0, dif: 0, pts: 0 },
                    { pos: 13, nome: "NCR Valongo/Comida c Amor", j: 0, v: 0, d: 0, pm: 0, ps: 0, dif: 0, pts: 0 },
                    { pos: 14, nome: "Maia Basket B", j: 0, v: 0, d: 0, pm: 0, ps: 0, dif: 0, pts: 0 }
                ];
                if (currentJogosSerie.length === 0) {
                    currentJogosSerie = [
                        { id: 'cn2_j1_1', jornada: 1, data: '2026-10-10', equipa_casa: 'Monção BC', equipa_fora: 'BC Valença', pontos_casa: 67, pontos_fora: 73 }
                    ];
                }
            } else {
                const equipasPadrao = SERIES_OFICIAIS_BCV_GLOBAL[sKey] || [];
                if (equipasPadrao.length > 0) {
                    currentEquipasSerie = equipasPadrao.map((nome, idx) => ({
                        pos: idx + 1,
                        nome: nome,
                        j: 0, v: 0, d: 0, pm: 0, ps: 0, pts: 0
                    }));
                } else {
                    currentEquipasSerie = [{
                        pos: 1,
                        nome: "BC Valença",
                        j: 0, v: 0, d: 0, pm: 0, ps: 0, pts: 0
                    }];
                }
            }
        }

        const boxColar = document.getElementById('box-colar-tabela-fpb');
        if (boxColar) boxColar.style.display = 'none';

        renderTabelaSerieModal();
        popularSelectsEquipasJogo();
        renderJogosSerieModal();
        window.alternarSubAbaSerie('classificacao');

        const modal = document.getElementById('modal-tabela-serie-container');
        if (modal) modal.classList.remove('hidden');
    };

    window.abrirModalSerieRapido = function() {
        if (!currentCompeticoes || currentCompeticoes.length === 0) {
            loadCompeticoesAdmin().then(() => {
                const sub14Fem = (currentCompeticoes || []).find(c => c.id === 'sub14_fem' || (c.sigla || '').toLowerCase().includes('sub 14 fem'));
                if (sub14Fem) window.gerirTabelaSerie(sub14Fem.id);
                else if (currentCompeticoes && currentCompeticoes.length > 0) window.gerirTabelaSerie(currentCompeticoes[0].id);
            });
            return;
        }
        const sub14Fem = currentCompeticoes.find(c => c.id === 'sub14_fem' || (c.sigla || '').toLowerCase().includes('sub 14 fem'));
        if (sub14Fem) {
            window.gerirTabelaSerie(sub14Fem.id);
        } else {
            window.gerirTabelaSerie(currentCompeticoes[0].id);
        }
    };

    window.fecharModalTabelaSerie = function() {
        const modal = document.getElementById('modal-tabela-serie-container');
        if (modal) modal.classList.add('hidden');
        currentSerieCompId = null;
        currentEquipasSerie = [];
        currentJogosSerie = [];
        window.cancelarEdicaoJogoSerie();
    };

    window.abrirModalColarTabelaFPB = function() {
        const box = document.getElementById('box-colar-tabela-fpb');
        if (!box) return;
        box.style.display = box.style.display === 'none' ? 'block' : 'none';
        if (box.style.display === 'block') {
            const txt = document.getElementById('txt-colar-tabela-fpb');
            if (txt) {
                txt.value = '';
                txt.focus();
            }
        }
    };

    window.processarTextoColadoFPB = function() {
        const txtEl = document.getElementById('txt-colar-tabela-fpb');
        if (!txtEl) return;
        const texto = txtEl.value.trim();
        if (!texto) {
            alert("Por favor cole o texto da tabela ou classificação da FPB.");
            return;
        }

        const linhas = texto.split('\n').map(l => l.trim()).filter(l => l.length > 0);
        let equipasProcessadas = [];

        // Estratégia 1: Linhas horizontais (tabuladas ou com múltiplos números)
        linhas.forEach(linha => {
            if (/^(#|pos|equipa|j|v|d|pm|ps|dif|pts|classificação)/i.test(linha)) return;
            const tokens = linha.split(/\s+/);
            const numeros = [];
            const palavras = [];

            tokens.forEach(tok => {
                const n = parseInt(tok.replace(/^[+-]/, ''), 10);
                if (!isNaN(n) && /^[-+]?\d+$/.test(tok)) {
                    numeros.push(n);
                } else if (!/^[#•\-\|\/]$/.test(tok)) {
                    palavras.push(tok);
                }
            });

            const nomeCandidato = palavras.join(' ').replace(/^\d+[\s\.\-]+/, '').trim();
            if (nomeCandidato.length >= 3 && numeros.length >= 3 && !/^(totais|total|legenda)/i.test(nomeCandidato)) {
                let j = 0, v = 0, d = 0, pm = 0, ps = 0, pts = 0;
                if (numeros.length >= 6) {
                    const ultimos = numeros.slice(-6);
                    j = ultimos[0] || 0;
                    v = ultimos[1] || 0;
                    d = ultimos[2] || 0;
                    pm = ultimos[3] || 0;
                    ps = ultimos[4] || 0;
                    pts = ultimos[5] || (v * 2 + d * 1);
                } else {
                    j = numeros[0] || 0;
                    v = numeros[1] || 0;
                    d = numeros[2] || 0;
                    pts = (v * 2 + d * 1);
                }

                equipasProcessadas.push({
                    pos: equipasProcessadas.length + 1,
                    nome: nomeCandidato,
                    j, v, d, pm, ps, pts
                });
            }
        });

        // Estratégia 2: Copiado vertical da FPB (procura pelas equipas da série e respetivos números)
        if (equipasProcessadas.length < 2) {
            const catalogoBase = (currentSerieCompId && SERIES_OFICIAIS_BCV_GLOBAL[currentSerieCompId]) 
                ? SERIES_OFICIAIS_BCV_GLOBAL[currentSerieCompId] 
                : (currentEquipasSerie.map(e => e.nome) || []);

            const textoLimpo = texto.replace(/\r/g, '\n');
            const tokens = textoLimpo.split(/[\n\t]+/).map(t => t.trim()).filter(t => t.length > 0);

            const encontradas = [];
            for (let i = 0; i < tokens.length; i++) {
                const token = tokens[i];
                const eqMatch = catalogoBase.find(eqNome => {
                    const normNome = eqNome.toLowerCase().replace(/[^a-z0-9]/g, '');
                    const normToken = token.toLowerCase().replace(/[^a-z0-9]/g, '');
                    return normToken.length >= 3 && (normNome.includes(normToken) || normToken.includes(normNome));
                });

                if (eqMatch) {
                    const nums = [];
                    let jIdx = i + 1;
                    if (jIdx < tokens.length && /^[A-Z]{2,4}$/.test(tokens[jIdx])) {
                        jIdx++;
                    }
                    while (jIdx < tokens.length && nums.length < 8) {
                        const numCandidato = parseInt(tokens[jIdx].replace(/^[+-]/, ''), 10);
                        if (!isNaN(numCandidato) && /^[-+]?\d+$/.test(tokens[jIdx])) {
                            nums.push(numCandidato);
                            jIdx++;
                        } else {
                            break;
                        }
                    }

                    if (nums.length >= 3 && !encontradas.some(e => e.nome === eqMatch)) {
                        let j = nums[0] || 0;
                        let v = nums[1] || 0;
                        let d = nums[2] || 0;
                        let pm = 0, ps = 0, pts = (v * 2 + d * 1);
                        if (nums.length >= 6) {
                            pm = nums[3] || 0;
                            ps = nums[4] || 0;
                            pts = nums[nums.length - 1] || (v * 2 + d * 1);
                        }
                        encontradas.push({
                            pos: encontradas.length + 1,
                            nome: eqMatch,
                            j, v, d, pm, ps, pts
                        });
                    }
                }
            }

            if (encontradas.length >= 2) {
                equipasProcessadas = encontradas;
            }
        }

        if (equipasProcessadas.length > 0) {
            currentEquipasSerie = equipasProcessadas;
            renderTabelaSerieModal();
            document.getElementById('box-colar-tabela-fpb').style.display = 'none';
            alert(`✅ Sucesso! Foram extraídas ${equipasProcessadas.length} equipas com as respetivas pontuações.`);
        } else {
            alert("Não foi possível detetar o formato da tabela no texto colado. Pode preencher ou ajustar os valores diretamente nas caixas da tabela abaixo.");
        }
    };

    function renderTabelaSerieModal() {
        const tbody = document.getElementById('serie-table-body');
        if (!tbody) return;

        if (currentEquipasSerie.length === 0) {
            tbody.innerHTML = '<tr><td colspan="9" style="padding: 18px; color: var(--text-secondary);">Nenhuma equipa registada nesta série. Clique em "➕ Adicionar Equipa" ou "⚡ Importar".</td></tr>';
            return;
        }

        tbody.innerHTML = '';
        currentEquipasSerie.forEach((eq, idx) => {
            const tr = document.createElement('tr');
            tr.style.borderBottom = "1px solid var(--border-color)";
            const isBCV = (eq.nome || '').toLowerCase().includes('valença') || (eq.nome || '').toLowerCase().includes('bcv');
            const eqLogo = eq.logo || (window.obterLogoEquipa ? window.obterLogoEquipa(eq.nome) : '');

            tr.innerHTML = `
                <td style="padding: 6px;">
                    <input type="number" value="${eq.pos || (idx + 1)}" onchange="window.updateEquipaSerieField(${idx}, 'pos', this.value)" style="width: 40px; text-align: center; padding: 4px; border: 1px solid var(--border-color); border-radius: 4px; font-weight: 700;">
                </td>
                <td style="padding: 6px; text-align: left;">
                    <div style="display: flex; align-items: center; gap: 8px;">
                        ${eqLogo ? `<img src="${eqLogo}" alt="" style="width: 22px; height: 22px; object-fit: contain; flex-shrink: 0;" onerror="this.style.display='none'">` : `<span style="width: 22px; height: 22px; display: inline-flex; align-items: center; justify-content: center; background: rgba(0,0,0,0.05); border-radius: 4px; font-size: 0.75rem; color: var(--text-secondary); flex-shrink: 0;">🛡️</span>`}
                        <input type="text" value="${eq.nome || ''}" placeholder="Nome do Clube/Equipa" onchange="window.updateEquipaSerieField(${idx}, 'nome', this.value)" style="width: 90%; padding: 4px 8px; border: 1px solid var(--border-color); border-radius: 4px; font-weight: 600;">
                    </div>
                </td>
                <td style="padding: 6px;">
                    <input type="number" min="0" value="${eq.j || 0}" onchange="window.updateEquipaSerieField(${idx}, 'j', this.value)" style="width: 45px; text-align: center; padding: 4px; border: 1px solid var(--border-color); border-radius: 4px;">
                </td>
                <td style="padding: 6px;">
                    <input type="number" min="0" value="${eq.v || 0}" onchange="window.updateEquipaSerieField(${idx}, 'v', this.value)" style="width: 45px; text-align: center; padding: 4px; border: 1px solid var(--border-color); border-radius: 4px; color: #15803d; font-weight: 700;">
                </td>
                <td style="padding: 6px;">
                    <input type="number" min="0" value="${eq.d || 0}" onchange="window.updateEquipaSerieField(${idx}, 'd', this.value)" style="width: 45px; text-align: center; padding: 4px; border: 1px solid var(--border-color); border-radius: 4px; color: #dc2626; font-weight: 600;">
                </td>
                <td style="padding: 6px;">
                    <input type="number" min="0" value="${eq.pm || 0}" onchange="window.updateEquipaSerieField(${idx}, 'pm', this.value)" style="width: 50px; text-align: center; padding: 4px; border: 1px solid var(--border-color); border-radius: 4px;">
                </td>
                <td style="padding: 6px;">
                    <input type="number" min="0" value="${eq.ps || 0}" onchange="window.updateEquipaSerieField(${idx}, 'ps', this.value)" style="width: 50px; text-align: center; padding: 4px; border: 1px solid var(--border-color); border-radius: 4px;">
                </td>
                <td style="padding: 6px;">
                    <input type="number" min="0" id="serie-pts-${idx}" value="${eq.pts !== undefined ? eq.pts : ((eq.v || 0) * 2 + (eq.d || 0) * 1)}" onchange="window.updateEquipaSerieField(${idx}, 'pts', this.value)" style="width: 50px; text-align: center; padding: 4px; border: 1px solid var(--accent-primary); border-radius: 4px; font-weight: 800; color: var(--accent-primary);">
                </td>
                <td style="padding: 6px;">
                    <button type="button" onclick="window.removerEquipaSerie(${idx})" style="background: none; border: none; cursor: pointer; color: #dc2626; font-size: 1rem;" title="Remover da Série">🗑️</button>
                </td>
            `;
            tbody.appendChild(tr);
        });
        popularSelectsEquipasJogo();
    }

    window.updateEquipaSerieField = function(idx, field, val) {
        if (!currentEquipasSerie[idx]) return;
        if (field === 'nome') {
            currentEquipasSerie[idx].nome = val.trim();
        } else {
            currentEquipasSerie[idx][field] = parseInt(val, 10) || 0;
            // Atualizar os pontos sem destruir o foco do input
            if (field === 'v' || field === 'd') {
                const v = currentEquipasSerie[idx].v || 0;
                const d = currentEquipasSerie[idx].d || 0;
                currentEquipasSerie[idx].pts = v * 2 + d * 1;
                const ptsInput = document.getElementById(`serie-pts-${idx}`);
                if (ptsInput) ptsInput.value = currentEquipasSerie[idx].pts;
            }
        }
    };

    window.adicionarEquipaSerie = function() {
        const nextPos = currentEquipasSerie.length + 1;
        currentEquipasSerie.push({
            pos: nextPos,
            nome: "",
            j: 0, v: 0, d: 0, pm: 0, ps: 0, pts: 0
        });
        renderTabelaSerieModal();
    };

    window.removerEquipaSerie = function(idx) {
        currentEquipasSerie.splice(idx, 1);
        renderTabelaSerieModal();
    };

    window.importarEquipasResultados = async function() {
        if (!currentSerieCompId) return;
        const comp = currentCompeticoes.find(c => c.id === currentSerieCompId);
        if (!comp) return;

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

        const normalizarNomeEq = (nome) => {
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

        try {
            // 1. Buscar resultados e agenda da base de dados
            const [resRes, resAgenda] = await Promise.all([
                supabase.from('resultados_bcv').select('*'),
                supabase.from('agenda_bcv').select('*')
            ]);

            const allResultados = resRes.data || [];
            const allAgenda = resAgenda.data || [];

            const matchJogo = (j) => {
                const sigla = (comp.sigla || '').toLowerCase();
                const jComp = (j.competicao || '').toLowerCase();
                const jEsc = (j.escalao || '').toLowerCase();
                const sexComp = (comp.sexo || '').toLowerCase();
                const jCasa = (j.equipa_casa || '').toLowerCase();
                const jFora = (j.equipa_fora || '').toLowerCase();

                if (sigla.includes('sub 14') && (jComp.includes('sub 14') || jEsc.includes('sub 14') || jEsc.includes('14'))) {
                    const isFem = jComp.includes('fem') || jCasa.includes('fem') || jFora.includes('fem');
                    return sexComp === 'feminino' ? isFem : !isFem;
                }
                if (sigla.includes('sub 16') && (jComp.includes('sub 16') || jEsc.includes('sub 16') || jEsc.includes('16'))) {
                    const isFem = jComp.includes('fem') || jCasa.includes('fem') || jFora.includes('fem');
                    return sexComp === 'feminino' ? isFem : !isFem;
                }
                if (sigla.includes('sub 18') && (jComp.includes('sub 18') || jEsc.includes('sub 18') || jEsc.includes('18'))) return true;
                if (sigla === 'cn2' && (jComp.includes('cn2') || jEsc.includes('senior') || jComp.includes('2ª div'))) return true;
                return false;
            };

            const jogosResComp = allResultados.filter(matchJogo);
            const jogosAgendaComp = allAgenda.filter(matchJogo);

            const map = {};

            // A) Equipas oficiais da série predefinidas
            const serieKey = obterChaveSerieComp(comp);
            if (serieKey && SERIES_OFICIAIS_BCV[serieKey]) {
                SERIES_OFICIAIS_BCV[serieKey].forEach(eq => {
                    const n = normalizarNomeEq(eq);
                    map[n] = { nome: n, j: 0, v: 0, d: 0, pm: 0, ps: 0, pts: 0 };
                });
            }

            // B) Equipas dos jogos agendados
            jogosAgendaComp.forEach(j => {
                const cNome = normalizarNomeEq(j.equipa_casa);
                const fNome = normalizarNomeEq(j.equipa_fora);
                if (cNome && !map[cNome]) map[cNome] = { nome: cNome, j: 0, v: 0, d: 0, pm: 0, ps: 0, pts: 0 };
                if (fNome && !map[fNome]) map[fNome] = { nome: fNome, j: 0, v: 0, d: 0, pm: 0, ps: 0, pts: 0 };
            });

            // C) Equipas e pontuações dos jogos já realizados do BCV
            jogosResComp.forEach(j => {
                const pCasa = parseInt(j.pontos_casa, 10);
                const pFora = parseInt(j.pontos_fora, 10);
                const cNome = normalizarNomeEq(j.equipa_casa);
                const fNome = normalizarNomeEq(j.equipa_fora);
                if (!cNome || !fNome || isNaN(pCasa) || isNaN(pFora)) return;

                if (!map[cNome]) map[cNome] = { nome: cNome, j: 0, v: 0, d: 0, pm: 0, ps: 0, pts: 0 };
                if (!map[fNome]) map[fNome] = { nome: fNome, j: 0, v: 0, d: 0, pm: 0, ps: 0, pts: 0 };

                map[cNome].j += 1;
                map[fNome].j += 1;
                map[cNome].pm += pCasa;
                map[cNome].ps += pFora;
                map[fNome].pm += pFora;
                map[fNome].ps += pCasa;

                if (pCasa > pFora) {
                    map[cNome].v += 1; map[cNome].pts += 2;
                    map[fNome].d += 1; map[fNome].pts += 1;
                } else if (pFora > pCasa) {
                    map[fNome].v += 1; map[fNome].pts += 2;
                    map[cNome].d += 1; map[cNome].pts += 1;
                } else {
                    map[cNome].d += 1; map[cNome].pts += 1;
                    map[fNome].d += 1; map[fNome].pts += 1;
                }
            });

            // D) Resultados Oficiais FPB entre outros clubes da série (fora do feed exclusivo do clube 656)
            const JOGOS_OFICIAIS_SERIE_FPB = {
                'sub14_fem': [
                    { equipa_casa: 'Restauradores da Granja', equipa_fora: 'Famalicense AC', pontos_casa: 20, pontos_fora: 0, id: '419131' }
                ]
            };

            const jogosOficiaisAdicionais = (serieKey && JOGOS_OFICIAIS_SERIE_FPB[serieKey]) ? JOGOS_OFICIAIS_SERIE_FPB[serieKey] : [];
            jogosOficiaisAdicionais.forEach(j => {
                const pCasa = parseInt(j.pontos_casa, 10);
                const pFora = parseInt(j.pontos_fora, 10);
                const cNome = normalizarNomeEq(j.equipa_casa);
                const fNome = normalizarNomeEq(j.equipa_fora);
                if (!cNome || !fNome || isNaN(pCasa) || isNaN(pFora)) return;

                if (!map[cNome]) map[cNome] = { nome: cNome, j: 0, v: 0, d: 0, pm: 0, ps: 0, pts: 0 };
                if (!map[fNome]) map[fNome] = { nome: fNome, j: 0, v: 0, d: 0, pm: 0, ps: 0, pts: 0 };

                map[cNome].j += 1;
                map[fNome].j += 1;
                map[cNome].pm += pCasa;
                map[cNome].ps += pFora;
                map[fNome].pm += pFora;
                map[fNome].ps += pCasa;

                if (pCasa > pFora) {
                    map[cNome].v += 1; map[cNome].pts += 2;
                    map[fNome].d += 1; map[fNome].pts += 1;
                } else if (pFora > pCasa) {
                    map[fNome].v += 1; map[fNome].pts += 2;
                    map[cNome].d += 1; map[cNome].pts += 1;
                } else {
                    map[cNome].d += 1; map[cNome].pts += 1;
                    map[fNome].d += 1; map[fNome].pts += 1;
                }
            });

            // E) Preservar dados já existentes no quadro se foram importados/colados da FPB
            if (Array.isArray(currentEquipasSerie) && currentEquipasSerie.length > 0) {
                currentEquipasSerie.forEach(eqExistente => {
                    const n = normalizarNomeEq(eqExistente.nome);
                    if (map[n] && map[n].j === 0 && eqExistente.j > 0) {
                        map[n].j = Number(eqExistente.j) || 0;
                        map[n].v = Number(eqExistente.v) || 0;
                        map[n].d = Number(eqExistente.d) || 0;
                        map[n].pm = Number(eqExistente.pm) || 0;
                        map[n].ps = Number(eqExistente.ps) || 0;
                        map[n].pts = Number(eqExistente.pts) || ((map[n].v * 2) + (map[n].d * 1));
                    }
                });
            }

            const equipasComJogos = [];
            const equipasSemJogos = [];

            Object.values(map).forEach(eq => {
                const item = { ...eq, dif: eq.pm - eq.ps };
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
                const idxA = ordemOficial.findIndex(n => normalizarNomeEq(n).toLowerCase() === a.nome.toLowerCase());
                const idxB = ordemOficial.findIndex(n => normalizarNomeEq(n).toLowerCase() === b.nome.toLowerCase());
                if (idxA !== -1 && idxB !== -1) return idxA - idxB;
                if (idxA !== -1) return -1;
                if (idxB !== -1) return 1;
                return a.nome.localeCompare(b.nome);
            });

            const importadas = [...equipasComJogos, ...equipasSemJogos].map((eq, i) => ({
                pos: i + 1,
                ...eq
            }));

            if (importadas.length > 0) {
                currentEquipasSerie = importadas;
                renderTabelaSerieModal();
                alert(`✅ Foram apuradas ${importadas.length} equipas da mesma série (com jogos realizados e agendados no calendário)!`);
            } else {
                alert("Nenhuma equipa encontrada para esta série.");
            }

        } catch (err) {
            console.error("Erro ao importar equipas da série:", err);
            alert("Erro ao importar equipas da série: " + err.message);
        }
    };

    function compararEquipasIguais(eq1, eq2) {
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
    window.compararEquipasIguais = compararEquipasIguais;

    function calcularClassificacaoEquipasSerie(equipasLista, jogosLista) {
        if (!Array.isArray(equipasLista) || equipasLista.length === 0) return [];
        const statsMap = {};
        equipasLista.forEach(eq => {
            const nome = (eq.nome || '').trim();
            if (!nome) return;
            statsMap[nome.toLowerCase()] = {
                nome: nome,
                logo: eq.logo || (window.obterLogoEquipa ? window.obterLogoEquipa(nome) : null),
                j: 0,
                v: 0,
                d: 0,
                pm: 0,
                ps: 0,
                pts: 0
            };
        });

        (jogosLista || []).forEach(j => {
            const cNome = (j.equipa_casa || '').trim();
            const fNome = (j.equipa_fora || '').trim();
            const cKey = cNome.toLowerCase();
            const fKey = fNome.toLowerCase();

            const pCasa = Number(j.pontos_casa);
            const pFora = Number(j.pontos_fora);
            if (isNaN(pCasa) || isNaN(pFora)) return;

            if (!statsMap[cKey]) statsMap[cKey] = { nome: cNome, logo: (window.obterLogoEquipa ? window.obterLogoEquipa(cNome) : null), j: 0, v: 0, d: 0, pm: 0, ps: 0, pts: 0 };
            if (!statsMap[fKey]) statsMap[fKey] = { nome: fNome, logo: (window.obterLogoEquipa ? window.obterLogoEquipa(fNome) : null), j: 0, v: 0, d: 0, pm: 0, ps: 0, pts: 0 };

            statsMap[cKey].j += 1;
            statsMap[fKey].j += 1;
            statsMap[cKey].pm += pCasa;
            statsMap[cKey].ps += pFora;
            statsMap[fKey].pm += pFora;
            statsMap[fKey].ps += pCasa;

            if (pCasa > pFora) {
                statsMap[cKey].v += 1;
                statsMap[cKey].pts += 2;
                statsMap[fKey].d += 1;
                statsMap[fKey].pts += 1;
            } else if (pFora > pCasa) {
                statsMap[fKey].v += 1;
                statsMap[fKey].pts += 2;
                statsMap[cKey].d += 1;
                statsMap[cKey].pts += 1;
            } else {
                // Jogo 0 - 0 / Empate FPB (Opção A): Ambas as equipas ganham 1 ponto e registam 1 derrota (J = V + D)
                statsMap[cKey].d += 1;
                statsMap[cKey].pts += 1;
                statsMap[fKey].d += 1;
                statsMap[fKey].pts += 1;
            }
        });

        const equipasCalculadas = Object.values(statsMap).map(eq => ({
            ...eq,
            dif: eq.pm - eq.ps
        }));

        equipasCalculadas.sort((a, b) => {
            if (b.pts !== a.pts) return b.pts - a.pts;
            if (b.dif !== a.dif) return b.dif - a.dif;
            return b.pm - a.pm;
        });

        return equipasCalculadas.map((eq, idx) => ({
            pos: idx + 1,
            ...eq
        }));
    }
    window.calcularClassificacaoEquipasSerie = calcularClassificacaoEquipasSerie;

    let isSyncingSerieResultados = false;
    async function sincronizarJogosSerieComResultados(comp, jogosSerie) {
        if (!comp || !Array.isArray(jogosSerie) || jogosSerie.length === 0) return 0;
        if (isSyncingSerieResultados) return 0;
        isSyncingSerieResultados = true;

        try {
            const [resAgenda, resResultados] = await Promise.all([
                supabase.from('agenda_bcv').select('*'),
                supabase.from('resultados_bcv').select('*')
            ]);

            const agendaGames = resAgenda?.data || [];
            const resultadosGames = resResultados?.data || [];

            let sincronizados = 0;
            let agendaRemovidos = 0;

            const compEscNumMatch = (comp.escalao || comp.nome || '').match(/sub\s*(\d+)/i);
            const compSexo = /fem/i.test(`${comp.sexo || ''} ${comp.nome || ''} ${comp.sigla || ''}`) ? 'fem' : (/mas/i.test(`${comp.sexo || ''} ${comp.nome || ''} ${comp.sigla || ''}`) ? 'mas' : '');
            const isCompSeniores = comp.sigla === 'CN2' || /sen|cn2|2ª\s*div/i.test(`${comp.escalao || ''} ${comp.nome || ''}`);

            const correspondeEscalaoJogo = (item) => {
                if (!item) return true;
                const txt = `${item.escalao || ''} ${item.competicao || ''}`.toLowerCase();
                if (!txt.trim()) return true;
                if (isCompSeniores) {
                    return txt.includes('sen') || txt.includes('cn2') || txt.includes('2ª div') || txt.includes('2.ª div');
                }
                if (compEscNumMatch) {
                    const num = compEscNumMatch[1];
                    if (!txt.includes(num)) return false;
                    if (compSexo === 'fem' && txt.includes('mas') && !txt.includes('fem')) return false;
                    if (compSexo === 'mas' && txt.includes('fem') && !txt.includes('mas')) return false;
                    return true;
                }
                return true;
            };

            for (const j of jogosSerie) {
                const isCasaBCV = /valen[cç]a|bcv/i.test(j.equipa_casa || '');
                const isForaBCV = /valen[cç]a|bcv/i.test(j.equipa_fora || '');
                
                // Só sincronizar jogos em que o BC Valença participe
                if (!isCasaBCV && !isForaBCV) continue;

                const pCasa = parseInt(j.pontos_casa, 10);
                const pFora = parseInt(j.pontos_fora, 10);
                if (isNaN(pCasa) || isNaN(pFora)) continue;

                // 1. Procurar correspondência na agenda_bcv (exigindo o mesmo escalão)
                const agendaMatchIdx = agendaGames.findIndex(a => {
                    if (!correspondeEscalaoJogo(a)) return false;
                    if (j.fpb_id && a.fpb_id && String(a.fpb_id) === String(j.fpb_id)) return true;
                    const matchCasa = compararEquipasIguais(a.equipa_casa, j.equipa_casa);
                    const matchFora = compararEquipasIguais(a.equipa_fora, j.equipa_fora);
                    const matchData = !j.data || !a.data_jogo || a.data_jogo === j.data;
                    return matchData && matchCasa && matchFora;
                });

                let agendaItem = null;
                if (agendaMatchIdx !== -1) {
                    agendaItem = agendaGames[agendaMatchIdx];
                    agendaGames.splice(agendaMatchIdx, 1);
                    // O jogo já foi jogado e tem resultado final: remover da agenda
                    await supabase.from('agenda_bcv').delete().eq('id', agendaItem.id);
                    agendaRemovidos++;
                }

                // 2. Procurar correspondência em resultados_bcv (exigindo o mesmo escalão)
                const resMatch = resultadosGames.find(r => {
                    if (!correspondeEscalaoJogo(r)) return false;
                    if (j.fpb_id && r.fpb_id && String(r.fpb_id) === String(j.fpb_id)) return true;
                    if (agendaItem && agendaItem.fpb_id && r.fpb_id && String(r.fpb_id) === String(agendaItem.fpb_id)) return true;
                    const matchCasa = compararEquipasIguais(r.equipa_casa, j.equipa_casa);
                    const matchFora = compararEquipasIguais(r.equipa_fora, j.equipa_fora);
                    if (!matchCasa || !matchFora) return false;
                    const matchData = (r.data_jogo === j.data);
                    const matchPontos = (Number(r.pontos_casa) === pCasa && Number(r.pontos_fora) === pFora);
                    return matchData || matchPontos;
                });

                const logoCasa = (agendaItem && agendaItem.logo_casa) 
                    || (resMatch && resMatch.logo_casa) 
                    || (window.obterLogoEquipa ? window.obterLogoEquipa(j.equipa_casa) : null);
                const logoFora = (agendaItem && agendaItem.logo_fora) 
                    || (resMatch && resMatch.logo_fora) 
                    || (window.obterLogoEquipa ? window.obterLogoEquipa(j.equipa_fora) : null);

                const isCN2 = comp.sigla === 'CN2' || /cn2|2ª\s*div/i.test(comp.nome || '');
                const escalaoJogo = isCN2 ? 'Seniores' : (comp.escalao || 'Sub 14');
                const competicaoJogo = (agendaItem && agendaItem.competicao) 
                    || (resMatch && resMatch.competicao) 
                    || (isCN2 ? 'Sénior Masculino | 2ª Divisão Masculina' : `${comp.escalao || ''} ${comp.sexo || ''} | ${comp.nome || comp.sigla || 'Oficial FPB'}`.trim());
                const localJogo = (agendaItem && agendaItem.local) 
                    || (resMatch && resMatch.local) 
                    || (isCasaBCV ? 'Pav. M. Valença ,Valença' : '');
                const fpbId = (agendaItem && agendaItem.fpb_id) || (resMatch && resMatch.fpb_id) || j.fpb_id || null;

                if (resMatch) {
                    // Atualizar resultado existente na base de dados apenas se os pontos ou data mudaram
                    const mudouPontos = Number(resMatch.pontos_casa) !== pCasa || Number(resMatch.pontos_fora) !== pFora;
                    const mudouData = j.data && resMatch.data_jogo !== j.data;
                    if (mudouPontos || mudouData) {
                        await supabase.from('resultados_bcv').update({
                            pontos_casa: pCasa,
                            pontos_fora: pFora,
                            data_jogo: j.data || resMatch.data_jogo,
                            publicado: resMatch.publicado !== false,
                            logo_casa: logoCasa,
                            logo_fora: logoFora,
                            escalao: escalaoJogo,
                            competicao: competicaoJogo
                        }).eq('id', resMatch.id);
                        resMatch.pontos_casa = pCasa;
                        resMatch.pontos_fora = pFora;
                        resMatch.data_jogo = j.data || resMatch.data_jogo;
                        sincronizados++;
                    }
                } else {
                    // Inserir novo resultado na base de dados
                    const novoRegisto = {
                        equipa_casa: j.equipa_casa,
                        equipa_fora: j.equipa_fora,
                        pontos_casa: pCasa,
                        pontos_fora: pFora,
                        data_jogo: j.data || new Date().toISOString().split('T')[0],
                        escalao: escalaoJogo,
                        competicao: competicaoJogo,
                        local: localJogo,
                        fpb_id: fpbId,
                        publicado: true,
                        logo_casa: logoCasa,
                        logo_fora: logoFora
                    };
                    const { data: insertedRows, error: inErr } = await supabase.from('resultados_bcv').insert([novoRegisto]).select();
                    if (inErr && inErr.message && inErr.message.includes('logo_')) {
                        delete novoRegisto.logo_casa;
                        delete novoRegisto.logo_fora;
                        const { data: retryRows } = await supabase.from('resultados_bcv').insert([novoRegisto]).select();
                        if (retryRows && retryRows[0]) resultadosGames.push(retryRows[0]);
                        else resultadosGames.push(novoRegisto);
                    } else {
                        if (insertedRows && insertedRows[0]) resultadosGames.push(insertedRows[0]);
                        else resultadosGames.push(novoRegisto);
                    }
                    sincronizados++;
                }
            }

            // Recarregar listas do Admin apenas se houve alterações reais
            if (sincronizados > 0 || agendaRemovidos > 0) {
                await Promise.all([
                    loadResultados(),
                    loadAgenda()
                ]);
                console.log(`[Sincronização Série]: ${sincronizados} jogo(s) sincronizados com resultados_bcv, ${agendaRemovidos} removidos da agenda.`);
            }
            return sincronizados;
        } catch (err) {
            console.error("Erro ao sincronizar jogos da série com resultados:", err);
            return 0;
        } finally {
            isSyncingSerieResultados = false;
        }
    }
    window.sincronizarJogosSerieComResultados = sincronizarJogosSerieComResultados;

    async function sincronizarResultadoComQuadroSerie(resData) {
        if (!resData || !currentCompeticoes || currentCompeticoes.length === 0) return;
        try {
            const esc = (resData.escalao || '').toLowerCase();
            const compNome = (resData.competicao || '').toLowerCase();
            const casa = (resData.equipa_casa || '').trim();
            const fora = (resData.equipa_fora || '').trim();
            const dataJogo = resData.data_jogo;
            const pCasa = parseInt(resData.pontos_casa, 10);
            const pFora = parseInt(resData.pontos_fora, 10);

            if (isNaN(pCasa) || isNaN(pFora)) return;

            // Determinar características do resultado
            const isRes14 = esc.includes('14');
            const isRes16 = esc.includes('16');
            const isRes18 = esc.includes('18');
            const isResSen = esc.includes('sen') || compNome.includes('cn2') || compNome.includes('2ª divisão') || compNome.includes('2a divisao');

            const isResFem = esc.includes('fem') || compNome.includes('fem');
            const isResMasc = esc.includes('masc') || compNome.includes('masc') || (!isResFem && !esc.includes('fem'));

            // Encontrar competição estritamente compatível
            const comp = currentCompeticoes.find(c => {
                const cEsc = (c.escalao || '').toLowerCase();
                const cSigla = (c.sigla || '').toLowerCase();
                const cNome = (c.nome || '').toLowerCase();
                const cSex = (c.sexo || '').toLowerCase();
                
                const isComp14 = cEsc.includes('14') || cSigla.includes('14');
                const isComp16 = cEsc.includes('16') || cSigla.includes('16');
                const isComp18 = cEsc.includes('18') || cSigla.includes('18');
                const isCompSen = cEsc.includes('sen') || cSigla.includes('cn2') || cNome.includes('cn2') || cNome.includes('2ª divisão');

                const isCompFem = cSex.includes('fem') || cSigla.includes('fem') || cNome.includes('fem');
                const isCompMasc = cSex.includes('masc') || cSigla.includes('masc') || (!isCompFem && !cSigla.includes('fem') && !cNome.includes('fem'));

                if (isRes14 && isComp14) return isResFem ? isCompFem : isCompMasc;
                if (isRes16 && isComp16) return isResFem ? isCompFem : isCompMasc;
                if (isRes18 && isComp18) return isResFem ? isCompFem : isCompMasc;
                if (isResSen && isCompSen) return isResFem ? isCompFem : isCompMasc;
                return false;
            });

            if (!comp) return;

            // Proteção adicional: Se a competição tiver equipas na tabela_serie, 
            // verificar se pelo menos uma das equipas pertence à série
            if (Array.isArray(comp.tabela_serie) && comp.tabela_serie.length > 0) {
                const pertenceCasa = comp.tabela_serie.some(eq => compararEquipasIguais(eq.nome, casa));
                const pertenceFora = comp.tabela_serie.some(eq => compararEquipasIguais(eq.nome, fora));
                if (!pertenceCasa && !pertenceFora) {
                    console.warn(`[Sincronização]: Jogo ${casa} vs ${fora} rejeitado da série ${comp.sigla || comp.id} pois nenhuma equipa pertence à série.`);
                    return;
                }
            }

            if (!Array.isArray(comp.jogos_serie)) {
                comp.jogos_serie = [];
            }

            const jogoExistente = comp.jogos_serie.find(j => 
                j.data === dataJogo && 
                compararEquipasIguais(j.equipa_casa, casa) && 
                compararEquipasIguais(j.equipa_fora, fora)
            );

            if (jogoExistente) {
                jogoExistente.pontos_casa = pCasa;
                jogoExistente.pontos_fora = pFora;
                jogoExistente.data = dataJogo;
            } else {
                comp.jogos_serie.push({
                    id: 'bcv_' + (resData.fpb_id || Date.now()),
                    jornada: 1,
                    data: dataJogo,
                    equipa_casa: casa,
                    equipa_fora: fora,
                    pontos_casa: pCasa,
                    pontos_fora: pFora
                });
            }

            // Recalcular classificação da série
            if (Array.isArray(comp.tabela_serie) && comp.tabela_serie.length > 0) {
                comp.tabela_serie = calcularClassificacaoEquipasSerie(comp.tabela_serie, comp.jogos_serie);
            }

            await saveCompeticoesToSupabase(currentCompeticoes, false);
            console.log(`[Sincronização Inversa]: Jogo sincronizado na série de ${comp.sigla || comp.nome}.`);
        } catch (err) {
            console.warn("Aviso ao sincronizar resultado com quadro da série:", err);
        }
    }
    window.sincronizarResultadoComQuadroSerie = sincronizarResultadoComQuadroSerie;

    async function removerResultadoDoQuadroSerie(resData) {
        if (!resData) return;
        try {
            if (!currentCompeticoes || currentCompeticoes.length === 0) {
                const { data: cfgRow } = await supabase.from('clube_config').select('dados').eq('chave', 'competicoes').maybeSingle();
                if (cfgRow && Array.isArray(cfgRow.dados)) currentCompeticoes = cfgRow.dados;
            }
            if (!currentCompeticoes || currentCompeticoes.length === 0) return;

            const esc = (resData.escalao || '').toLowerCase();
            const compNome = (resData.competicao || '').toLowerCase();
            const casa = (resData.equipa_casa || '').trim();
            const fora = (resData.equipa_fora || '').trim();
            const dataJogo = resData.data_jogo;
            const pCasa = parseInt(resData.pontos_casa, 10);
            const pFora = parseInt(resData.pontos_fora, 10);

            const isRes14 = esc.includes('14') || compNome.includes('14');
            const isRes16 = esc.includes('16') || compNome.includes('16');
            const isRes18 = esc.includes('18') || compNome.includes('18');
            const isResSen = esc.includes('sen') || compNome.includes('cn2') || compNome.includes('2ª divisão') || compNome.includes('2a divisao');
            const isResFem = esc.includes('fem') || compNome.includes('fem');

            const comp = currentCompeticoes.find(c => {
                const cEsc = (c.escalao || '').toLowerCase();
                const cSigla = (c.sigla || '').toLowerCase();
                const cNome = (c.nome || '').toLowerCase();
                const cSex = (c.sexo || '').toLowerCase();

                const isComp14 = cEsc.includes('14') || cSigla.includes('14');
                const isComp16 = cEsc.includes('16') || cSigla.includes('16');
                const isComp18 = cEsc.includes('18') || cSigla.includes('18');
                const isCompSen = cEsc.includes('sen') || cSigla.includes('cn2') || cNome.includes('cn2') || cNome.includes('2ª divisão');
                const isCompFem = cSex.includes('fem') || cSigla.includes('fem') || cNome.includes('fem');

                if (isRes14 && isComp14) return isResFem ? isCompFem : !isCompFem;
                if (isRes16 && isComp16) return isResFem ? isCompFem : !isCompFem;
                if (isRes18 && isComp18) return isResFem ? isCompFem : !isCompFem;
                if (isResSen && isCompSen) return isResFem ? isCompFem : !isCompFem;
                return false;
            });

            if (!comp || !Array.isArray(comp.jogos_serie)) return;

            const antesLen = comp.jogos_serie.length;
            comp.jogos_serie = comp.jogos_serie.filter(j => {
                const matchEquipas = compararEquipasIguais(j.equipa_casa, casa) && compararEquipasIguais(j.equipa_fora, fora);
                if (!matchEquipas) return true;
                const matchData = dataJogo && j.data && j.data === dataJogo;
                const matchPontos = !isNaN(pCasa) && !isNaN(pFora) && Number(j.pontos_casa) === pCasa && Number(j.pontos_fora) === pFora;
                return !(matchData || matchPontos);
            });

            if (comp.jogos_serie.length < antesLen) {
                if (Array.isArray(comp.tabela_serie) && comp.tabela_serie.length > 0) {
                    comp.tabela_serie = calcularClassificacaoEquipasSerie(comp.tabela_serie, comp.jogos_serie);
                }
                await saveCompeticoesToSupabase(currentCompeticoes, false);
                console.log(`[Sincronização Remoção]: Jogo removido da série de ${comp.sigla || comp.nome} e classificação recalculada.`);
            }
        } catch (err) {
            console.warn("Aviso ao remover resultado do quadro da série:", err);
        }
    }
    window.removerResultadoDoQuadroSerie = removerResultadoDoQuadroSerie;

    window.salvarTabelaSerie = async function() {
        if (!currentSerieCompId) return;
        const comp = currentCompeticoes.find(c => c.id === currentSerieCompId);
        if (!comp) return;

        // Filtrar equipas com nome válido e garantir coerência da regra oficial FPB (Vitória = 2 Pts, Derrota = 1 Pt)
        const equipasValidas = currentEquipasSerie
            .filter(eq => (eq.nome || '').trim().length > 0)
            .map((eq, idx) => {
                const v = Number(eq.v) || 0;
                const d = Number(eq.d) || 0;
                const ptsMin = (v * 2) + (d * 1);
                let ptsVal = Number(eq.pts);
                if (isNaN(ptsVal) || ptsVal === undefined || ((v + d) > 0 && ptsVal < ptsMin)) {
                    ptsVal = ptsMin;
                }
                return {
                    pos: Number(eq.pos) || (idx + 1),
                    nome: (eq.nome || '').trim(),
                    logo: eq.logo || (window.obterLogoEquipa ? window.obterLogoEquipa(eq.nome) : null),
                    j: Number(eq.j) || (v + d),
                    v: v,
                    d: d,
                    pm: Number(eq.pm) || 0,
                    ps: Number(eq.ps) || 0,
                    dif: (Number(eq.pm) || 0) - (Number(eq.ps) || 0),
                    pts: ptsVal
                };
            });

        // Ordenar oficialmente antes de guardar (PTS > DIF > PM)
        equipasValidas.sort((a, b) => {
            if (b.pts !== a.pts) return b.pts - a.pts;
            if (b.dif !== a.dif) return b.dif - a.dif;
            if (a.pos && b.pos && a.pos !== b.pos) return a.pos - b.pos;
            return b.pm - a.pm;
        });
        equipasValidas.forEach((eq, idx) => {
            eq.pos = idx + 1;
        });

        comp.tabela_serie = equipasValidas;
        comp.jogos_serie = currentJogosSerie || [];

        const btn = document.getElementById('btn-save-tabela-serie');
        if (btn) {
            btn.disabled = true;
            btn.textContent = "A guardar...";
        }

        const ok = await saveCompeticoesToSupabase(currentCompeticoes, true);

        if (btn) {
            btn.disabled = false;
            btn.textContent = "Guardar Quadro da Série";
        }

        if (ok) {
            // Sincronizar automaticamente os jogos da série guardada com resultados_bcv e agenda_bcv
            let countSinc = 0;
            if (comp && Array.isArray(comp.jogos_serie) && comp.jogos_serie.length > 0) {
                countSinc = await sincronizarJogosSerieComResultados(comp, comp.jogos_serie);
            }

            window.fecharModalTabelaSerie();
            renderCompeticoesAdmin();
            if (countSinc > 0) {
                showCompeticoesStatus(`✅ Quadro da série guardado e ${countSinc} resultado(s) do BC Valença sincronizados com a Gestão de Resultados e site público!`, "#15803d");
            } else {
                showCompeticoesStatus(`✅ Quadro da série de "${comp.sigla || comp.nome}" guardado com sucesso!`, "#15803d");
            }
        }
    };

    // Filtros de Competições em Tempo Real
    ['filtro-competicao-busca', 'filtro-competicao-estado', 'filtro-competicao-tipo'].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('input', renderCompeticoesAdmin);
            el.addEventListener('change', renderCompeticoesAdmin);
        }
    });

    // =========================================================================
    // 14. GESTÃO DE ESPAÇOS PUBLICITÁRIOS (clube_config -> 'publicidade_adserver')
    // =========================================================================
    let currentZonasPub = [];
    let filtroDispositivoPub = 'todos';

    const DEFAULT_PUBLICIDADE_ZONAS = [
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
        },
        {
            id: "pub_zona_2",
            nome: "Zona 2 - Sidebar Posição 2 (300x250)",
            dispositivo: "desktop",
            formato: "300x250",
            ativo: false,
            tipo: "adserver",
            pub_zone_id: "",
            script_url: "https://pub-adserver-worker.nwaltercarvalho.workers.dev/pub.js",
            codigo_html: "",
            ordem: 2
        },
        {
            id: "pub_zona_3",
            nome: "Zona 3 - Sidebar Posição 3 (300x250)",
            dispositivo: "desktop",
            formato: "300x250",
            ativo: false,
            tipo: "adserver",
            pub_zone_id: "",
            script_url: "https://pub-adserver-worker.nwaltercarvalho.workers.dev/pub.js",
            codigo_html: "",
            ordem: 3
        },
        {
            id: "pub_zona_4",
            nome: "Zona 4 - Sidebar Posição 4 (300x250)",
            dispositivo: "desktop",
            formato: "300x250",
            ativo: false,
            tipo: "adserver",
            pub_zone_id: "",
            script_url: "https://pub-adserver-worker.nwaltercarvalho.workers.dev/pub.js",
            codigo_html: "",
            ordem: 4
        }
    ];

    async function loadPublicidadeAdmin() {
        const tbody = document.getElementById('lista-zonas-pub');
        if (!tbody) return;

        try {
            const { data, error } = await supabase
                .from('clube_config')
                .select('dados')
                .eq('chave', 'publicidade_adserver')
                .maybeSingle();

            if (error) {
                console.warn("Aviso ao carregar publicidade_adserver:", error);
            }

            if (data && Array.isArray(data.dados) && data.dados.length > 0) {
                currentZonasPub = data.dados;
            } else {
                currentZonasPub = JSON.parse(JSON.stringify(DEFAULT_PUBLICIDADE_ZONAS));
                // Guardar configuração inicial se não existir
                await supabase.from('clube_config').upsert({
                    chave: 'publicidade_adserver',
                    dados: currentZonasPub
                });
            }

            // Ordenar por ordem ascendente
            currentZonasPub.sort((a, b) => (Number(a.ordem) || 0) - (Number(b.ordem) || 0));
            renderPublicidadeAdmin();
        } catch (err) {
            console.error("Erro ao carregar zonas de publicidade:", err);
            tbody.innerHTML = `<tr><td colspan="7" style="padding: 20px; text-align: center; color: #dc2626;">Erro ao carregar zonas: ${err.message}</td></tr>`;
        }
    }

    function renderPublicidadeAdmin() {
        const tbody = document.getElementById('lista-zonas-pub');
        if (!tbody) return;

        const kpiTotal = document.getElementById('kpi-pub-total');
        const kpiAtivas = document.getElementById('kpi-pub-ativas');
        if (kpiTotal) kpiTotal.textContent = currentZonasPub.length;
        if (kpiAtivas) kpiAtivas.textContent = currentZonasPub.filter(z => z.ativo).length;

        let zonasExibidas = currentZonasPub;
        if (filtroDispositivoPub === 'desktop') {
            zonasExibidas = currentZonasPub.filter(z => !z.dispositivo || z.dispositivo === 'desktop' || z.dispositivo === 'ambos');
        } else if (filtroDispositivoPub === 'mobile') {
            zonasExibidas = currentZonasPub.filter(z => z.dispositivo === 'mobile' || z.dispositivo === 'ambos' || z.tipo === 'mobile');
        }

        if (zonasExibidas.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8" style="padding: 30px; text-align: center; color: var(--text-secondary);">
                        Nenhuma zona de publicidade encontrada para este filtro. Clique em <strong>➕ Nova Zona Publicitária</strong> para criar.
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = zonasExibidas.map((z, idx) => {
            const isAtivo = !!z.ativo;
            const hasId = Boolean(z.pub_zone_id && z.pub_zone_id.trim());
            const hasHtml = Boolean(z.codigo_html && z.codigo_html.trim());
            const infoAd = hasId ? `<code style="background: rgba(126, 34, 206, 0.08); color: #7e22ce; padding: 2px 6px; border-radius: 4px; font-weight: 700;">${z.pub_zone_id}</code>` 
                                 : (hasHtml ? '<span style="color:#0284c7; font-weight:600;">HTML Personalizado</span>' : '<span style="color:#dc2626; font-style:italic;">Por configurar (sem ID)</span>');

            const disp = z.dispositivo || (z.tipo === 'mobile' || (z.id && z.id.includes('mobile')) ? 'mobile' : 'desktop');
            let badgeDisp = '';
            if (disp === 'mobile') {
                badgeDisp = `<span style="background: rgba(126, 34, 206, 0.1); color: #7e22ce; font-size: 0.75rem; font-weight: 800; padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(126, 34, 206, 0.2);">📱 Mobile</span>`;
            } else if (disp === 'ambos') {
                badgeDisp = `<span style="background: rgba(22, 163, 74, 0.1); color: #15803d; font-size: 0.75rem; font-weight: 800; padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(22, 163, 74, 0.2);">🌐 Ambos</span>`;
            } else {
                badgeDisp = `<span style="background: rgba(37, 99, 235, 0.1); color: #2563eb; font-size: 0.75rem; font-weight: 800; padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(37, 99, 235, 0.2);">🖥️ Desktop</span>`;
            }

            const pag = z.pagina || 'todas';
            const mapPaginas = {
                'todas': { label: '🌐 Global', bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' },
                'index.html': { label: '🏠 Homepage', bg: 'rgba(59, 130, 246, 0.1)', color: '#2563eb', border: 'rgba(59, 130, 246, 0.2)' },
                'resultados.html': { label: '🏆 Resultados', bg: 'rgba(22, 163, 74, 0.1)', color: '#15803d', border: 'rgba(22, 163, 74, 0.2)' },
                'classificacoes.html': { label: '📊 Classificações', bg: 'rgba(234, 179, 8, 0.1)', color: '#a16207', border: 'rgba(234, 179, 8, 0.2)' },
                'competicoes.html': { label: '📅 Competições', bg: 'rgba(126, 34, 206, 0.1)', color: '#7e22ce', border: 'rgba(126, 34, 206, 0.2)' },
                'equipas.html': { label: '👥 Equipas', bg: 'rgba(249, 115, 22, 0.1)', color: '#c2410c', border: 'rgba(249, 115, 22, 0.2)' },
                'clube.html': { label: '🏛️ O Clube', bg: 'rgba(71, 85, 105, 0.1)', color: '#334155', border: 'rgba(71, 85, 105, 0.2)' },
                'direto.html': { label: '📺 BCV TV', bg: 'rgba(220, 38, 38, 0.1)', color: '#dc2626', border: 'rgba(220, 38, 38, 0.2)' }
            };
            const confPag = mapPaginas[pag] || { label: pag, bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' };
            const badgePagina = `<span style="background: ${confPag.bg}; color: ${confPag.color}; font-size: 0.75rem; font-weight: 700; padding: 3px 8px; border-radius: 6px; border: 1px solid ${confPag.border};">${confPag.label}</span>`;

            const formatoLabel = z.formato || (disp === 'mobile' ? 'Card Responsivo' : '300x250');

            return `
                <tr style="border-bottom: 1px solid var(--border-color); ${!isAtivo ? 'opacity: 0.65; background: #fafafa;' : ''}">
                    <td style="padding: 12px 10px; text-align: center; font-weight: 700; color: var(--text-secondary);">
                        ${z.ordem || idx + 1}
                    </td>
                    <td style="padding: 12px 10px; text-align: center;">
                        ${badgeDisp}
                    </td>
                    <td style="padding: 12px 10px; text-align: center;">
                        ${badgePagina}
                    </td>
                    <td style="padding: 12px 10px;">
                        <strong style="color: var(--text-primary); font-size: 0.95rem;">${escapeHtml(z.nome || 'Zona ' + (idx + 1))}</strong>
                        ${z.script_url ? `<br><small style="color: var(--text-secondary); font-size: 0.75rem;">${escapeHtml(z.script_url)}</small>` : ''}
                    </td>
                    <td style="padding: 12px 10px;">
                        ${infoAd}
                    </td>
                    <td style="padding: 12px 10px; text-align: center;">
                        <span style="background: #f1f5f9; color: #475569; font-size: 0.75rem; font-weight: 700; padding: 2px 8px; border-radius: 4px; border: 1px solid #cbd5e1;">${escapeHtml(formatoLabel)}</span>
                    </td>
                    <td style="padding: 12px 10px; text-align: center;">
                        <button type="button" onclick="window.togglePublicidadeAtiva('${z.id}', ${isAtivo})" title="Clique para alternar visibilidade no site" style="background: ${isAtivo ? '#dcfce7' : '#fee2e2'}; color: ${isAtivo ? '#15803d' : '#b91c1c'}; border: 1px solid ${isAtivo ? '#86efac' : '#fca5a5'}; border-radius: 20px; padding: 4px 12px; font-size: 0.78rem; font-weight: 800; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;">
                            ${isAtivo ? '● Sim (Ativo)' : '○ Não (Oculto)'}
                        </button>
                    </td>
                    <td style="padding: 12px 10px; text-align: center; white-space: nowrap;">
                        <button type="button" onclick="window.editPublicidadeZona('${z.id}')" title="Editar Zona" class="btn-secondary" style="padding: 5px 10px; font-size: 0.82rem; margin-right: 4px;">
                            ✏️ Editar
                        </button>
                        <button type="button" onclick="window.deletePublicidadeZona('${z.id}')" title="Eliminar Zona" style="background: #fee2e2; color: #b91c1c; border: 1px solid #fca5a5; border-radius: 6px; padding: 5px 9px; font-size: 0.82rem; cursor: pointer;">
                            🗑️
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    window.togglePublicidadeAtiva = async function(id, estadoAtual) {
        const zona = currentZonasPub.find(z => z.id === id);
        if (!zona) return;

        zona.ativo = !estadoAtual;

        renderPublicidadeAdmin();

        try {
            const { error } = await supabase.from('clube_config').upsert({
                chave: 'publicidade_adserver',
                dados: currentZonasPub
            });
            if (error) throw error;
        } catch (err) {
            console.error("Erro ao alternar estado da zona de publicidade:", err);
            zona.ativo = estadoAtual;
            renderPublicidadeAdmin();
            alert("Erro ao atualizar visibilidade da publicidade: " + err.message);
        }
    };

    window.editPublicidadeZona = function(id) {
        const modal = document.getElementById('modal-zona-pub');
        const form = document.getElementById('form-zona-pub');
        if (!modal || !form) return;

        const zona = currentZonasPub.find(z => z.id === id);
        if (!zona) return;

        const disp = zona.dispositivo || (zona.tipo === 'mobile' || (zona.id && zona.id.includes('mobile')) ? 'mobile' : 'desktop');

        document.getElementById('modal-pub-title').textContent = "Editar Zona de Publicidade";
        document.getElementById('pub-id').value = zona.id;
        document.getElementById('pub-nome').value = zona.nome || '';
        document.getElementById('pub-dispositivo').value = disp;
        document.getElementById('pub-pagina').value = zona.pagina || 'todas';

        // Dimensões e Formato
        let w = (disp === 'mobile' ? 320 : 300);
        let h = (disp === 'mobile' ? 100 : 250);
        if (zona.largura && zona.altura) {
            w = parseInt(zona.largura, 10);
            h = parseInt(zona.altura, 10);
        } else if (zona.formato) {
            const m = String(zona.formato).match(/(\d+)\s*[xX*]\s*(\d+)/);
            if (m) {
                w = parseInt(m[1], 10);
                h = parseInt(m[2], 10);
            }
        }
        const fmtStr = `${w}x${h}`;
        const inputLargura = document.getElementById('pub-largura');
        const inputAltura = document.getElementById('pub-altura');
        const inputFormato = document.getElementById('pub-formato');
        const selPreset = document.getElementById('pub-formato-preset');
        const prevText = document.getElementById('pub-dimensoes-preview');

        if (inputLargura) inputLargura.value = w;
        if (inputAltura) inputAltura.value = h;
        if (inputFormato) inputFormato.value = fmtStr;
        if (selPreset) {
            const optExiste = Array.from(selPreset.options).some(o => o.value === fmtStr);
            selPreset.value = optExiste ? fmtStr : 'custom';
        }
        if (prevText) prevText.textContent = `${w} × ${h} px`;

        // Se pub_zone_id estiver vazio mas presente no código HTML, auto-extrai
        let zoneId = (zona.pub_zone_id || '').trim();
        if (!zoneId && zona.codigo_html) {
            const mZone = zona.codigo_html.match(/data-pub-zone=["']([^"']+)["']/i);
            if (mZone) zoneId = mZone[1].trim();
        }
        document.getElementById('pub-zone-id').value = zoneId;
        document.getElementById('pub-script-url').value = zona.script_url || 'https://pub-adserver-worker.nwaltercarvalho.workers.dev/pub.js';
        document.getElementById('pub-codigo-html').value = zona.codigo_html || '';
        document.getElementById('pub-ordem').value = zona.ordem || 1;
        document.getElementById('pub-ativo').checked = !!zona.ativo;

        modal.classList.remove('hidden');
    };

    window.deletePublicidadeZona = async function(id) {
        const zona = currentZonasPub.find(z => z.id === id);
        if (!zona) return;

        if (!confirm(`Tem a certeza que deseja eliminar o espaço "${zona.nome || 'Zona'}"?`)) {
            return;
        }

        currentZonasPub = currentZonasPub.filter(z => z.id !== id);
        renderPublicidadeAdmin();

        try {
            const { error } = await supabase.from('clube_config').upsert({
                chave: 'publicidade_adserver',
                dados: currentZonasPub
            });
            if (error) throw error;
        } catch (err) {
            console.error("Erro ao eliminar zona de publicidade:", err);
            alert("Erro ao eliminar: " + err.message);
            loadPublicidadeAdmin();
        }
    };

    window.fecharModalPublicidade = function() {
        const modal = document.getElementById('modal-zona-pub');
        if (modal) modal.classList.add('hidden');
    };

    // Listeners do Módulo de Publicidade
    const btnNovaZonaPub = document.getElementById('btn-nova-zona-pub');
    if (btnNovaZonaPub) {
        btnNovaZonaPub.addEventListener('click', () => {
            const modal = document.getElementById('modal-zona-pub');
            const form = document.getElementById('form-zona-pub');
            if (!modal || !form) return;

            document.getElementById('modal-pub-title').textContent = "Nova Zona de Publicidade";
            form.reset();
            document.getElementById('pub-id').value = '';
            document.getElementById('pub-dispositivo').value = 'desktop';
            document.getElementById('pub-pagina').value = 'todas';
            document.getElementById('pub-formato-preset').value = '300x250';
            document.getElementById('pub-largura').value = 300;
            document.getElementById('pub-altura').value = 250;
            document.getElementById('pub-formato').value = '300x250';
            const prevText = document.getElementById('pub-dimensoes-preview');
            if (prevText) prevText.textContent = '300 × 250 px';
            document.getElementById('pub-script-url').value = 'https://pub-adserver-worker.nwaltercarvalho.workers.dev/pub.js';
            document.getElementById('pub-ordem').value = currentZonasPub.length + 1;
            document.getElementById('pub-ativo').checked = true;

            modal.classList.remove('hidden');
        });
    }

    const selectDispositivoPub = document.getElementById('pub-dispositivo');
    if (selectDispositivoPub) {
        selectDispositivoPub.addEventListener('change', (e) => {
            const val = e.target.value;
            const inputNome = document.getElementById('pub-nome');
            const selPreset = document.getElementById('pub-formato-preset');
            const inputLargura = document.getElementById('pub-largura');
            const inputAltura = document.getElementById('pub-altura');
            const inputFormato = document.getElementById('pub-formato');
            const prevText = document.getElementById('pub-dimensoes-preview');

            if (val === 'mobile') {
                if (selPreset) selPreset.value = '320x100';
                if (inputLargura) inputLargura.value = 320;
                if (inputAltura) inputAltura.value = 100;
                if (inputFormato) inputFormato.value = '320x100';
                if (prevText) prevText.textContent = '320 × 100 px';
                if (inputNome && !inputNome.value) inputNome.placeholder = 'Ex: Top Index (320x100)';
            } else if (val === 'desktop') {
                if (selPreset) selPreset.value = '300x250';
                if (inputLargura) inputLargura.value = 300;
                if (inputAltura) inputAltura.value = 250;
                if (inputFormato) inputFormato.value = '300x250';
                if (prevText) prevText.textContent = '300 × 250 px';
                if (inputNome && !inputNome.value) inputNome.placeholder = 'Ex: Zona 1 - Sidebar Topo (300x250)';
            }
        });
    }

    const selectPresetPub = document.getElementById('pub-formato-preset');
    if (selectPresetPub) {
        selectPresetPub.addEventListener('change', (e) => {
            const val = e.target.value;
            const inputLargura = document.getElementById('pub-largura');
            const inputAltura = document.getElementById('pub-altura');
            const inputFormato = document.getElementById('pub-formato');
            const prevText = document.getElementById('pub-dimensoes-preview');

            if (val !== 'custom') {
                const parts = val.split('x');
                if (parts.length === 2) {
                    const w = parseInt(parts[0], 10);
                    const h = parseInt(parts[1], 10);
                    if (inputLargura) inputLargura.value = w;
                    if (inputAltura) inputAltura.value = h;
                    if (inputFormato) inputFormato.value = val;
                    if (prevText) prevText.textContent = `${w} × ${h} px`;
                }
            }
        });
    }

    const atualizarDimensoesCustomPub = () => {
        const inputLargura = document.getElementById('pub-largura');
        const inputAltura = document.getElementById('pub-altura');
        const inputFormato = document.getElementById('pub-formato');
        const selPreset = document.getElementById('pub-formato-preset');
        const prevText = document.getElementById('pub-dimensoes-preview');

        const w = parseInt(inputLargura?.value, 10) || 0;
        const h = parseInt(inputAltura?.value, 10) || 0;
        const fmtStr = `${w}x${h}`;

        if (inputFormato) inputFormato.value = fmtStr;
        if (selPreset) {
            const optExiste = Array.from(selPreset.options).some(o => o.value === fmtStr);
            selPreset.value = optExiste ? fmtStr : 'custom';
        }
        if (prevText) prevText.textContent = `${w} × ${h} px`;
    };

    const inputLarguraPub = document.getElementById('pub-largura');
    const inputAlturaPub = document.getElementById('pub-altura');
    if (inputLarguraPub) inputLarguraPub.addEventListener('input', atualizarDimensoesCustomPub);
    if (inputAlturaPub) inputAlturaPub.addEventListener('input', atualizarDimensoesCustomPub);

    const txtCodigoHtmlPub = document.getElementById('pub-codigo-html');
    if (txtCodigoHtmlPub) {
        txtCodigoHtmlPub.addEventListener('input', (e) => {
            const txt = e.target.value;
            const inputZoneId = document.getElementById('pub-zone-id');
            const mZone = txt.match(/data-pub-zone=["']([^"']+)["']/i);
            if (mZone && inputZoneId && !inputZoneId.value.trim()) {
                inputZoneId.value = mZone[1].trim();
            }
            const mDim = txt.match(/(\d+)\s*[xX*]\s*(\d+)/);
            if (mDim) {
                const w = parseInt(mDim[1], 10);
                const h = parseInt(mDim[2], 10);
                const inputLargura = document.getElementById('pub-largura');
                const inputAltura = document.getElementById('pub-altura');
                if (inputLargura && inputAltura) {
                    inputLargura.value = w;
                    inputAltura.value = h;
                    atualizarDimensoesCustomPub();
                }
            }
        });
    }

    // Filtros de visualização na tabela (Todos / Desktop / Mobile)
    const btnsFiltroPub = document.querySelectorAll('.btn-filtro-pub');
    btnsFiltroPub.forEach(btn => {
        btn.addEventListener('click', () => {
            btnsFiltroPub.forEach(b => {
                b.style.background = 'transparent';
                b.style.color = 'var(--text-secondary)';
                b.classList.remove('active');
            });
            btn.style.background = '#ffffff';
            btn.style.color = 'var(--text-primary)';
            btn.classList.add('active');

            filtroDispositivoPub = btn.getAttribute('data-filtro') || 'todos';
            renderPublicidadeAdmin();
        });
    });

    const btnRecarregarPub = document.getElementById('btn-recarregar-pub');
    if (btnRecarregarPub) {
        btnRecarregarPub.addEventListener('click', loadPublicidadeAdmin);
    }

    const btnFecharModalPub = document.getElementById('btn-fechar-modal-pub');
    if (btnFecharModalPub) btnFecharModalPub.addEventListener('click', window.fecharModalPublicidade);

    const btnCancelarPub = document.getElementById('btn-cancelar-pub');
    if (btnCancelarPub) btnCancelarPub.addEventListener('click', window.fecharModalPublicidade);

    const formZonaPub = document.getElementById('form-zona-pub');
    if (formZonaPub) {
        formZonaPub.addEventListener('submit', async (e) => {
            e.preventDefault();

            const id = document.getElementById('pub-id').value;
            const nome = document.getElementById('pub-nome').value.trim();
            const dispositivo = document.getElementById('pub-dispositivo').value || 'desktop';
            const pagina = document.getElementById('pub-pagina').value || 'todas';
            const largura = parseInt(document.getElementById('pub-largura').value, 10) || (dispositivo === 'mobile' ? 320 : 300);
            const altura = parseInt(document.getElementById('pub-altura').value, 10) || (dispositivo === 'mobile' ? 100 : 250);
            const formato = `${largura}x${altura}`;
            let pubZoneId = document.getElementById('pub-zone-id').value.trim();
            const scriptUrl = document.getElementById('pub-script-url').value.trim();
            const codigoHtml = document.getElementById('pub-codigo-html').value.trim();
            const ordem = parseInt(document.getElementById('pub-ordem').value, 10) || 1;
            const ativo = document.getElementById('pub-ativo').checked;

            if (!pubZoneId && codigoHtml) {
                const m = codigoHtml.match(/data-pub-zone=["']([^"']+)["']/i);
                if (m) pubZoneId = m[1].trim();
            }

            if (id) {
                // Atualizar existente
                const zona = currentZonasPub.find(z => z.id === id);
                if (zona) {
                    zona.nome = nome;
                    zona.dispositivo = dispositivo;
                    zona.pagina = pagina;
                    zona.formato = formato;
                    zona.largura = largura;
                    zona.altura = altura;
                    zona.pub_zone_id = pubZoneId;
                    zona.script_url = scriptUrl;
                    zona.codigo_html = codigoHtml;
                    zona.ordem = ordem;
                    zona.ativo = ativo;
                }
            } else {
                // Nova zona
                const newId = 'pub_zona_' + Date.now();
                currentZonasPub.push({
                    id: newId,
                    nome: nome,
                    dispositivo: dispositivo,
                    pagina: pagina,
                    formato: formato,
                    largura: largura,
                    altura: altura,
                    pub_zone_id: pubZoneId,
                    script_url: scriptUrl,
                    codigo_html: codigoHtml,
                    ordem: ordem,
                    ativo: ativo,
                    tipo: 'adserver'
                });
            }

            currentZonasPub.sort((a, b) => (Number(a.ordem) || 0) - (Number(b.ordem) || 0));
            window.fecharModalPublicidade();
            renderPublicidadeAdmin();

            try {
                const { error } = await supabase.from('clube_config').upsert({
                    chave: 'publicidade_adserver',
                    dados: currentZonasPub
                });
                if (error) throw error;
            } catch (err) {
                console.error("Erro ao guardar zona de publicidade:", err);
                alert("Erro ao guardar no Supabase: " + err.message);
            }
        });
    }

    // =======================================================
    // BIBLIOTECA TÉCNICA (ADMIN: CATEGORIAS & MODERAÇÃO)
    // =======================================================
    let currentBibCategorias = [];
    let currentBibItens = [];

    const formBibCategoria = document.getElementById('form-biblioteca-categoria');
    const adminBibCatsTbody = document.getElementById('admin-bib-categorias-tbody');
    const adminBibItensTbody = document.getElementById('admin-bib-itens-tbody');
    const adminBibFilterCat = document.getElementById('admin-bib-filter-cat');
    const adminBibFilterSearch = document.getElementById('admin-bib-filter-search');

    window.loadBibliotecaAdmin = async function() {
        if (!adminBibCatsTbody) return;
        try {
            const [resCats, resItens] = await Promise.all([
                supabase.from('biblioteca_categorias').select('*').order('ordem', { ascending: true }).order('nome', { ascending: true }),
                supabase.from('biblioteca_itens').select('*').order('created_at', { ascending: false })
            ]);

            if (resCats.error) throw resCats.error;
            currentBibCategorias = resCats.data || [];
            currentBibItens = resItens.data || [];

            renderBibCategoriasAdmin();
            popularSelectFiltroBibAdmin();
            renderBibItensAdmin();
        } catch (err) {
            console.error('Erro ao carregar biblioteca no Admin:', err);
            adminBibCatsTbody.innerHTML = `<tr><td colspan="5" style="padding: 18px; text-align: center; color: #dc2626;">Erro ao carregar Biblioteca (verifique se executou setup_biblioteca.sql): ${escapeHtml(err.message)}</td></tr>`;
        }
    };

    function renderBibCategoriasAdmin() {
        if (!adminBibCatsTbody) return;
        if (currentBibCategorias.length === 0) {
            adminBibCatsTbody.innerHTML = '<tr><td colspan="5" style="padding: 20px; text-align: center; color: var(--text-secondary);">Nenhuma categoria criada. Crie a primeira acima.</td></tr>';
            return;
        }
        adminBibCatsTbody.innerHTML = currentBibCategorias.map(c => `
            <tr style="border-bottom: 1px solid var(--border-color);">
                <td style="padding: 10px; text-align: center; font-weight: 700;">${c.ordem ?? 0}</td>
                <td style="padding: 10px; text-align: center; font-size: 1.2rem;">${escapeHtml(c.icone || '📁')}</td>
                <td style="padding: 10px; font-weight: 700; color: var(--text-primary);">${escapeHtml(c.nome)}</td>
                <td style="padding: 10px; text-align: center;">
                    <button type="button" onclick="window.toggleBibCategoria(${c.id}, ${!c.ativo})" style="border: none; border-radius: 999px; padding: 4px 10px; font-size: 0.78rem; font-weight: 700; cursor: pointer; background: ${c.ativo !== false ? '#dcfce7' : '#f1f5f9'}; color: ${c.ativo !== false ? '#166534' : '#64748b'};">
                        ${c.ativo !== false ? '✅ Ativa' : '⏸️ Inativa'}
                    </button>
                </td>
                <td style="padding: 10px; text-align: center;">
                    <div style="display: flex; gap: 6px; justify-content: center;">
                        <button type="button" class="btn-secondary" onclick="window.editarBibCategoria(${c.id})" style="padding: 4px 8px; font-size: 0.8rem;" title="Editar">✏️</button>
                        <button type="button" class="btn-secondary" onclick="window.eliminarBibCategoria(${c.id})" style="padding: 4px 8px; font-size: 0.8rem; color: #dc2626; border-color: #fecaca; background: #fef2f2;" title="Eliminar">🗑️</button>
                    </div>
                </td>
            </tr>
        `).join('');
    }

    function popularSelectFiltroBibAdmin() {
        if (!adminBibFilterCat) return;
        const valAtual = adminBibFilterCat.value || 'todas';
        adminBibFilterCat.innerHTML = '<option value="todas">Todas as Categorias</option>' +
            currentBibCategorias.map(c => `<option value="${c.id}">${escapeHtml(c.icone || '📁')} ${escapeHtml(c.nome)}</option>`).join('');
        adminBibFilterCat.value = valAtual;
    }

    function renderBibItensAdmin() {
        if (!adminBibItensTbody) return;
        const catFilter = adminBibFilterCat?.value || 'todas';
        const searchFilter = (adminBibFilterSearch?.value || '').toLowerCase().trim();

        const catMap = {};
        currentBibCategorias.forEach(c => { catMap[c.id] = c; });

        const filtrados = currentBibItens.filter(item => {
            if (catFilter !== 'todas' && String(item.categoria_id) !== String(catFilter)) return false;
            if (searchFilter) {
                const hay = `${item.titulo || ''} ${item.descricao || ''} ${item.autor_nome || ''}`.toLowerCase();
                if (!hay.includes(searchFilter)) return false;
            }
            return true;
        });

        if (filtrados.length === 0) {
            adminBibItensTbody.innerHTML = '<tr><td colspan="6" style="padding: 20px; text-align: center; color: var(--text-secondary);">Nenhum material encontrado na Biblioteca.</td></tr>';
            return;
        }

        const tipoBadge = (tipo) => {
            if (tipo === 'pdf') return '<span style="background: #fee2e2; color: #b91c1c; padding: 2px 8px; border-radius: 6px; font-size: 0.75rem; font-weight: 700;">📕 PDF</span>';
            if (tipo === 'doc') return '<span style="background: #dbeafe; color: #1d4ed8; padding: 2px 8px; border-radius: 6px; font-size: 0.75rem; font-weight: 700;">📘 DOC</span>';
            if (tipo === 'video_link' || tipo === 'video_file') return '<span style="background: #f3e8ff; color: #7e22ce; padding: 2px 8px; border-radius: 6px; font-size: 0.75rem; font-weight: 700;">🎬 Vídeo</span>';
            return '<span style="background: #f1f5f9; color: #475569; padding: 2px 8px; border-radius: 6px; font-size: 0.75rem; font-weight: 700;">📎 Ficheiro</span>';
        };

        adminBibItensTbody.innerHTML = filtrados.map(item => {
            const cat = catMap[item.categoria_id];
            const catLabel = cat ? `${escapeHtml(cat.icone || '📁')} ${escapeHtml(cat.nome)}` : '<span style="color:#94a3b8;">Sem categoria</span>';
            const dataStr = item.created_at ? new Date(item.created_at).toLocaleDateString('pt-PT') : '-';
            return `
                <tr style="border-bottom: 1px solid var(--border-color);">
                    <td style="padding: 10px;">
                        <div style="font-weight: 700; color: var(--text-primary);">${escapeHtml(item.titulo)}</div>
                        ${item.descricao ? `<div style="font-size: 0.8rem; color: var(--text-secondary); margin-top: 2px;">${escapeHtml(item.descricao)}</div>` : ''}
                    </td>
                    <td style="padding: 10px; font-weight: 600;">${catLabel}</td>
                    <td style="padding: 10px; text-align: center;">${tipoBadge(item.tipo)}</td>
                    <td style="padding: 10px; font-weight: 600;">👤 ${escapeHtml(item.autor_nome || 'Treinador')}</td>
                    <td style="padding: 10px; font-size: 0.82rem; color: var(--text-secondary);">${dataStr}</td>
                    <td style="padding: 10px; text-align: center;">
                        <div style="display: flex; gap: 6px; justify-content: center;">
                            <a href="${escapeHtml(item.ficheiro_url)}" target="_blank" rel="noopener noreferrer" class="btn-secondary" style="padding: 4px 8px; font-size: 0.8rem; text-decoration: none;" title="Abrir">🔗</a>
                            <button type="button" class="btn-secondary" onclick="window.eliminarBibItemAdmin(${item.id})" style="padding: 4px 8px; font-size: 0.8rem; color: #dc2626; border-color: #fecaca; background: #fef2f2;" title="Eliminar">🗑️</button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    if (adminBibFilterCat) adminBibFilterCat.addEventListener('change', renderBibItensAdmin);
    if (adminBibFilterSearch) adminBibFilterSearch.addEventListener('input', renderBibItensAdmin);

    window.resetFormBibCategoria = function() {
        const idEl = document.getElementById('bib-cat-id');
        const icEl = document.getElementById('bib-cat-icone');
        const nmEl = document.getElementById('bib-cat-nome');
        const ordEl = document.getElementById('bib-cat-ordem');
        const btnSave = document.getElementById('btn-save-bib-cat');
        const btnCancel = document.getElementById('btn-cancel-bib-cat');
        if (idEl) idEl.value = '';
        if (icEl) icEl.value = '📁';
        if (nmEl) nmEl.value = '';
        if (ordEl) ordEl.value = String((currentBibCategorias.length || 0) + 1);
        if (btnSave) btnSave.textContent = '➕ Guardar Categoria';
        if (btnCancel) btnCancel.classList.add('hidden');
    };

    window.editarBibCategoria = function(id) {
        const cat = currentBibCategorias.find(c => c.id === id);
        if (!cat) return;
        document.getElementById('bib-cat-id').value = cat.id;
        document.getElementById('bib-cat-icone').value = cat.icone || '📁';
        document.getElementById('bib-cat-nome').value = cat.nome || '';
        document.getElementById('bib-cat-ordem').value = cat.ordem ?? 0;
        document.getElementById('btn-save-bib-cat').textContent = '💾 Atualizar Categoria';
        document.getElementById('btn-cancel-bib-cat').classList.remove('hidden');
    };

    window.toggleBibCategoria = async function(id, novoEstado) {
        try {
            const { error } = await supabase.from('biblioteca_categorias').update({ ativo: novoEstado }).eq('id', id);
            if (error) throw error;
            await loadBibliotecaAdmin();
        } catch (err) {
            alert('Erro ao atualizar categoria: ' + err.message);
        }
    };

    window.eliminarBibCategoria = async function(id) {
        const cat = currentBibCategorias.find(c => c.id === id);
        if (!confirm(`Eliminar a categoria "${cat?.nome || ''}"? Os documentos associados ficarão sem categoria.`)) return;
        try {
            const { error } = await supabase.from('biblioteca_categorias').delete().eq('id', id);
            if (error) throw error;
            await loadBibliotecaAdmin();
        } catch (err) {
            alert('Erro ao eliminar categoria: ' + err.message);
        }
    };

    window.eliminarBibItemAdmin = async function(id) {
        if (!confirm('Tem a certeza que deseja eliminar este material da Biblioteca?')) return;
        try {
            const item = currentBibItens.find(i => i.id === id);
            if (item && item.ficheiro_url && item.ficheiro_url.includes('/storage/v1/object/public/biblioteca/')) {
                const pathPart = item.ficheiro_url.split('/storage/v1/object/public/biblioteca/')[1];
                if (pathPart) await supabase.storage.from('biblioteca').remove([decodeURIComponent(pathPart)]);
            }
            const { error } = await supabase.from('biblioteca_itens').delete().eq('id', id);
            if (error) throw error;
            await loadBibliotecaAdmin();
        } catch (err) {
            alert('Erro ao eliminar item: ' + err.message);
        }
    };

    if (formBibCategoria) {
        formBibCategoria.addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = document.getElementById('bib-cat-id')?.value;
            const icone = (document.getElementById('bib-cat-icone')?.value || '📁').trim();
            const nome = (document.getElementById('bib-cat-nome')?.value || '').trim();
            const ordem = parseInt(document.getElementById('bib-cat-ordem')?.value || '0', 10) || 0;
            if (!nome) return;

            const btn = document.getElementById('btn-save-bib-cat');
            if (btn) btn.disabled = true;
            try {
                if (id) {
                    const { error } = await supabase.from('biblioteca_categorias').update({ nome, icone, ordem }).eq('id', Number(id));
                    if (error) throw error;
                } else {
                    const { error } = await supabase.from('biblioteca_categorias').insert([{ nome, icone, ordem, ativo: true }]);
                    if (error) throw error;
                }
                window.resetFormBibCategoria();
                await loadBibliotecaAdmin();
            } catch (err) {
                alert('Erro ao guardar categoria: ' + err.message);
            } finally {
                if (btn) btn.disabled = false;
            }
        });
    }

    // Iniciar carregamento das tabs quando ativadas
    let adminBibModoAtual = 'ficheiro';
    const modalAdminBibAdicionar = document.getElementById('modal-admin-bib-adicionar');
    const formAdminBibAdicionar = document.getElementById('form-admin-bib-adicionar');

    window.setAdminBibModo = function(modo) {
        adminBibModoAtual = modo === 'link' ? 'link' : 'ficheiro';
        const btnF = document.getElementById('btn-admin-bib-modo-ficheiro');
        const btnL = document.getElementById('btn-admin-bib-modo-link');
        const boxF = document.getElementById('admin-bib-box-ficheiro');
        const boxL = document.getElementById('admin-bib-box-link');
        if (adminBibModoAtual === 'ficheiro') {
            if (btnF) { btnF.style.border = '1.5px solid #7e22ce'; btnF.style.background = '#faf5ff'; btnF.style.color = '#7e22ce'; }
            if (btnL) { btnL.style.border = '1px solid #cbd5e1'; btnL.style.background = '#fff'; btnL.style.color = '#475569'; }
            if (boxF) boxF.style.display = 'block';
            if (boxL) boxL.style.display = 'none';
        } else {
            if (btnL) { btnL.style.border = '1.5px solid #7e22ce'; btnL.style.background = '#faf5ff'; btnL.style.color = '#7e22ce'; }
            if (btnF) { btnF.style.border = '1px solid #cbd5e1'; btnF.style.background = '#fff'; btnF.style.color = '#475569'; }
            if (boxL) boxL.style.display = 'block';
            if (boxF) boxF.style.display = 'none';
        }
    };

    window.openModalAdminBibAdicionar = function() {
        if (!modalAdminBibAdicionar) return;
        const selCat = document.getElementById('admin-bib-add-cat');
        if (selCat) {
            const ativas = currentBibCategorias.filter(c => c.ativo !== false);
            if (ativas.length === 0) {
                selCat.innerHTML = '<option value="" disabled selected>Crie primeiro uma categoria ativa</option>';
            } else {
                selCat.innerHTML = '<option value="" disabled selected>Selecionar Categoria...</option>' +
                    ativas.map(c => `<option value="${c.id}">${escapeHtml(c.icone || '📁')} ${escapeHtml(c.nome)}</option>`).join('');
            }
        }
        if (formAdminBibAdicionar) formAdminBibAdicionar.reset();
        window.setAdminBibModo('ficheiro');
        const stEl = document.getElementById('admin-bib-add-status');
        if (stEl) stEl.classList.add('hidden');
        modalAdminBibAdicionar.classList.remove('hidden');
    };

    window.closeModalAdminBibAdicionar = function() {
        if (modalAdminBibAdicionar) modalAdminBibAdicionar.classList.add('hidden');
    };

    if (formAdminBibAdicionar) {
        formAdminBibAdicionar.addEventListener('submit', async (e) => {
            e.preventDefault();
            const catId = document.getElementById('admin-bib-add-cat')?.value;
            const titulo = (document.getElementById('admin-bib-add-titulo')?.value || '').trim();
            const descricao = (document.getElementById('admin-bib-add-desc')?.value || '').trim();
            const stEl = document.getElementById('admin-bib-add-status');
            const btn = document.getElementById('btn-admin-bib-guardar');
            if (!catId || !titulo) {
                alert('Selecione uma categoria e preencha o título.');
                return;
            }

            const showSt = (txt, isErr = false) => {
                if (!stEl) return;
                stEl.textContent = txt;
                stEl.classList.remove('hidden');
                stEl.style.background = isErr ? '#fef2f2' : '#f0fdf4';
                stEl.style.color = isErr ? '#b91c1c' : '#166534';
            };

            if (btn) { btn.disabled = true; btn.textContent = 'A publicar...'; }
            try {
                const { data: { user } } = await supabase.auth.getUser();
                const autorNome = (adminNameSpan?.textContent || '').trim() || user?.email || 'Admin BCV';
                const autorId = user?.id || null;

                let ficheiroUrl = '';
                let ficheiroNome = null;
                let tamanhoBytes = 0;
                let tipoFinal = 'outro';

                if (adminBibModoAtual === 'link') {
                    const linkVal = (document.getElementById('admin-bib-add-link')?.value || '').trim();
                    if (!linkVal) throw new Error('Insira o link do vídeo.');
                    ficheiroUrl = linkVal;
                    tipoFinal = 'video_link';
                } else {
                    const file = document.getElementById('admin-bib-add-ficheiro')?.files?.[0];
                    if (!file) throw new Error('Selecione um ficheiro.');
                    const ext = (file.name.split('.').pop() || '').toLowerCase();
                    if (ext === 'pdf') tipoFinal = 'pdf';
                    else if (['doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'txt', 'odt'].includes(ext)) tipoFinal = 'doc';
                    else if (['mp4', 'mov', 'webm', 'm4v', 'avi'].includes(ext)) tipoFinal = 'video_file';
                    else tipoFinal = 'outro';

                    showSt('⏳ A enviar ficheiro...');
                    const safeName = file.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9._-]/g, '_');
                    const storagePath = `itens/${Date.now()}_${safeName}`;

                    const { error: upErr } = await supabase.storage.from('biblioteca').upload(storagePath, file, {
                        cacheControl: '3600',
                        upsert: false
                    });
                    if (upErr) throw upErr;

                    const { data: pubData } = supabase.storage.from('biblioteca').getPublicUrl(storagePath);
                    ficheiroUrl = pubData.publicUrl;
                    ficheiroNome = file.name;
                    tamanhoBytes = file.size || 0;
                }

                const { error: insErr } = await supabase.from('biblioteca_itens').insert([{
                    categoria_id: Number(catId),
                    titulo,
                    descricao,
                    tipo: tipoFinal,
                    ficheiro_url: ficheiroUrl,
                    ficheiro_nome: ficheiroNome,
                    tamanho_bytes: tamanhoBytes,
                    autor_id: autorId,
                    autor_nome: autorNome
                }]);
                if (insErr) throw insErr;

                window.closeModalAdminBibAdicionar();
                await loadBibliotecaAdmin();
            } catch (err) {
                console.error('Erro ao publicar na Biblioteca (Admin):', err);
                showSt('❌ ' + (err.message || 'Erro ao publicar'), true);
            } finally {
                if (btn) { btn.disabled = false; btn.textContent = '💾 Publicar na Biblioteca'; }
            }
        });
    }

    // Iniciar carregamento das tabs quando ativadas
    const tabButtons = document.querySelectorAll('.tab-btn');
    tabButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const target = btn.getAttribute('data-tab');
            
            // Esconder todas as panes
            document.querySelectorAll('.tab-pane').forEach(p => p.classList.add('hidden'));
            // Remover active de todos os botões
            tabButtons.forEach(b => b.classList.remove('active'));
            
            // Mostrar a pane destino
            const targetPane = document.getElementById(target);
            if (targetPane) {
                targetPane.classList.remove('hidden');
                btn.classList.add('active');
            }

            if (target === 'tab-noticias') loadNoticiasAdmin();
            if (target === 'tab-agenda') loadAgenda();
            if (target === 'tab-resultados') {
                loadResultados();
                loadCompeticoesAdmin();
            }
            if (target === 'tab-equipas') loadEquipas();
            if (target === 'tab-competicoes') loadCompeticoesAdmin();
            if (target === 'tab-patrocinadores') loadPatrocinadores();
            if (target === 'tab-publicidade') loadPublicidadeAdmin();
            if (target === 'tab-biblioteca') loadBibliotecaAdmin();
            if (target === 'tab-config') loadConfiguracoes();
            if (target === 'tab-equipamentos') loadEquipamentos();
            if (target === 'tab-desportiva') loadDesportiva();
            if (target === 'tab-financeira') loadFinanceira();
        });
    });

    // Iniciar
    checkSession();
});

