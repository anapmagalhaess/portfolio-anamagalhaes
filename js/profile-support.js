(() => {
  // IIFE mantém variáveis e funções deste recurso fora do escopo global da página.
  const button = document.getElementById('profile-support-button');
  const countElement = document.getElementById('profile-support-count');
  const messageElement = document.getElementById('profile-support-message');
  const card = document.querySelector('.profile-support');
  const config = window.SUPABASE_CONFIG;
  const preferenceKey = 'ana-profile-support-v1';

  if (!button || !countElement || !messageElement || !card) return;

  // O cliente e a identidade anônima são preenchidos após a conexão com o Supabase
  let client;
  let userId = null;
  let isSupported = false;
  try {
    isSupported = localStorage.getItem(preferenceKey) === 'true';
  } catch {
    // A preferência continua sendo consultada no Supabase se o storage estiver bloqueado
  }
  let count = 0;
  let busy = false;

  function render() {
    // Reflete o estado atual no texto, contador e atributos acessíveis do botão
    button.setAttribute('aria-pressed', String(isSupported));
    button.classList.toggle('is-supported', isSupported);
    button.querySelector('.support-button-label').textContent = isSupported
      ? 'Retirar estrelinha'
      : 'Deixe uma estrelinha';
    const countText = new Intl.NumberFormat('pt-BR').format(count);
    if (countElement.textContent !== countText) countElement.textContent = countText;
    button.setAttribute('aria-label', `${isSupported ? 'Retirar estrelinha' : 'Deixar uma estrelinha'}. Total de apoios: ${countText}`);
  }

  function setMessage(text, isError = false) {
    messageElement.textContent = text;
    messageElement.classList.toggle('is-error', isError);
  }

  async function refreshState() {
    // Busca em paralelo o total público e se este navegador já deixou apoio
    if (!client || !userId) return;

    const [countResult, supportResult] = await Promise.all([
      client.rpc('get_profile_support_count'),
      client.from('profile_supports').select('user_id').eq('user_id', userId).maybeSingle(),
    ]);

    if (countResult.error) throw countResult.error;
    if (supportResult.error) throw supportResult.error;

    count = Number(countResult.data || 0);
    isSupported = Boolean(supportResult.data);
    try {
      localStorage.setItem(preferenceKey, String(isSupported));
    } catch {
      // A linha da tabela continua sendo a fonte de verdade para a preferência
    }
    render();
  }

  async function initialize() {
    // Sem credenciais válidas, informa o problema e evita inicializar uma conexão incompleta
    if (!window.supabase || !config || typeof config.url !== 'string' || typeof config.publishableKey !== 'string' || !/^https:\/\//.test(config.url) || config.url.includes('SEU-PROJETO') || config.publishableKey.includes('SUA_CHAVE')) {
      setMessage('O mural de estrelinha precisa ser configurado para funcionar.', true);
      countElement.textContent = '—';
      return;
    }

    client = window.supabase.createClient(config.url, config.publishableKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    });

    // Reutiliza a sessão salva, se ainda não houver usuário, cria uma identidade anônima
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    let user = sessionData.session?.user;

    if (!user) {
      const { data, error } = await client.auth.signInAnonymously();
      if (error) throw error;
      user = data.user;
    }

    if (!user) throw new Error('Não foi possível iniciar a sessão de apoio.');
    userId = user.id;
    await refreshState();
    setMessage('Deixe uma estrelinha por aqui ♡');
    button.disabled = false;

    // Atualiza o contador periodicamente apenas quando a aba está visível
    window.setInterval(() => {
      if (!document.hidden) refreshState().catch(() => {});
    }, 20000);
  }

  button.addEventListener('click', async () => {
    // Evita operações duplicadas enquanto a atualização remota está em andamento
    if (!client || !userId || busy) return;
    busy = true;
    button.disabled = true;

    try {
      // Alterna entre remover a estrela existente e inserir um novo para o usuário anônimo
      if (isSupported) {
        const { error } = await client.from('profile_supports').delete().eq('user_id', userId);
        if (error) throw error;
        isSupported = false;
        try { localStorage.setItem(preferenceKey, 'false'); } catch { /* A remoção já foi salva no Supabase. */ }
        setMessage('Sua estrelinha  foi retirado. Se quiser, pode deixar outra estrelinha ♡');
      } else {
        const { error } = await client.from('profile_supports').insert({ user_id: userId });
        if (error) throw error;
        isSupported = true;
        try { localStorage.setItem(preferenceKey, 'true'); } catch { /* A preferência continua salva na tabela. */ }
        setMessage('Obrigada por deixar uma estrelinha por aqui! ♡');
        button.classList.remove('is-celebrating');
        void button.offsetWidth;
        button.classList.add('is-celebrating');
      }

      render();
      await refreshState();
    } catch {
      setMessage('Não foi possível atualizar sua estrelinha agora. Tente novamente.', true);
    } finally {
      // Reabilita o botão mesmo se a chamada ao Supabase falhar
      busy = false;
      button.disabled = false;
    }
  });

  button.addEventListener('animationend', () => button.classList.remove('is-celebrating'));
  // Exibe um estado compreensível caso a inicialização ou a consulta inicial falhe
  initialize().catch(() => {
    setMessage('Não foi possível conectar ao mural agora. Tente novamente mais tarde.', true);
    countElement.textContent = '—';
  });
  render();
})();
