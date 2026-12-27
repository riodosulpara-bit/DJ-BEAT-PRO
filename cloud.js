/* Cloudflare R2 integration. Local library and all original DJ controls remain unchanged. */
(() => {
  const $ = id => document.getElementById(id);
  const state = { api: localStorage.getItem('djBeatProCloudApi') || '', token: '', tracks: [], active: false, folder: '' };
  const cleanBase = () => state.api.trim().replace(/\/+$/, '');
  const status = (message, error = false) => { const el = $('cloudStatus'); if (el) { el.textContent = message; el.classList.toggle('error', error); } };
  const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const apiFetch = (path, options = {}) => fetch(`${cleanBase()}${path}`, { ...options, headers: { ...(options.headers || {}), ...(state.token && state.active ? { Authorization: `Bearer ${state.token}` } : {}) } });
  function render() {
    const list = $('cloudTrackList'); if (!list) return;
    const folderGrid = $('cloudFolderGrid');
    const folders = new Map();
    state.tracks.forEach(track => {
      const parts = String(track.key || '').replace(/^tracks\//, '').split('/');
      if (parts.length > 1) {
        const folder = parts[0];
        folders.set(folder, (folders.get(folder) || 0) + 1);
      }
    });
    if (folderGrid) {
      const allActive = !state.folder;
      folderGrid.innerHTML = `<button class="cloud-folder ${allActive ? 'active' : ''}" data-cloud-folder="">🌐 TODAS AS MÚSICAS <span class="folder-count">${state.tracks.length}</span></button>` +
        Array.from(folders.entries()).sort((a,b)=>a[0].localeCompare(b[0])).map(([name,count]) =>
          `<button class="cloud-folder ${state.folder===name?'active':''}" data-cloud-folder="${escapeHtml(name)}">📁 ${escapeHtml(name)} <span class="folder-count">${count}</span></button>`
        ).join('');
    }
    const pathLabel = $('cloudFolderPath');
    if (pathLabel) pathLabel.textContent = state.folder ? `Pasta: ${state.folder}` : 'Todas as pastas';
    const visible = state.tracks.filter(track => {
      const key = String(track.key || '').replace(/^tracks\//, '');
      const parts = key.split('/');
      return state.folder ? parts[0] === state.folder : true;
    });
    if (!visible.length) { list.innerHTML = '<div class="empty">Nenhuma música nesta pasta. O administrador pode enviar músicas ou pastas pelo painel acima.</div>'; return; }
    list.innerHTML = visible.map(track => {
      const i = state.tracks.indexOf(track);
      return `<div class="track-row cloud-track-row"><span class="track-num">♫</span><div class="track-name" title="${escapeHtml(track.name)}">${escapeHtml(track.name)}<span class="track-sub">${(track.size / 1048576).toFixed(1)} MB • ${escapeHtml(track.folder || 'RAIZ')} • NUVEM</span></div><button class="mini-btn" data-cloud-load="a" data-cloud-index="${i}">A CARREGAR</button><button class="mini-btn pink" data-cloud-load="b" data-cloud-index="${i}">B CARREGAR</button>${state.active ? `<button class="mini-btn cloud-delete" data-cloud-delete="${i}" title="Excluir faixa">EXCLUIR</button>` : ''}</div>`;
    }).join('');
  }
  async function refresh() {
    if (!state.api) { status('Configure o endereço da API', true); return; }
    status('Conectando à biblioteca...');
    try {
      const response = await apiFetch('/api/tracks');
      if (!response.ok) throw new Error(`API respondeu ${response.status}`);
      const data = await response.json(); state.tracks = Array.isArray(data.tracks) ? data.tracks : [];
      render(); status(`${state.tracks.length} música(s) compartilhada(s)`);
    } catch (error) { status(`Falha ao conectar: ${error.message}`, true); }
  }
  function loadCloudTrack(deck, track) {
    const audio = document.getElementById(deck === 'a' ? 'audioA' : 'audioB');
    const title = document.getElementById(deck === 'a' ? 'titleA' : 'titleB');
    const time = document.getElementById(deck === 'a' ? 'timeA' : 'timeB');
    if (!audio || !track?.url) return;
    audio.src = track.url; audio.load(); title.textContent = track.name; time.textContent = '00:00 / --:--';
    document.querySelectorAll('.deck').forEach(el => el.classList.toggle('deck-selected', el.dataset.deck === deck));
    window.dispatchEvent(new CustomEvent('djbeatpro:cloud-track-loaded', { detail: { deck, track } }));
    status(`Faixa carregada no Deck ${deck.toUpperCase()}: ${track.name}`);
  }
  async function upload(files) {
    if (!state.active || !state.token) { status('Ative a sessão administrativa antes de enviar.', true); return; }
    const valid = Array.from(files).filter(file => file.type.startsWith('audio/'));
    if (!valid.length) { status('Selecione arquivos de áudio.', true); return; }
    const progress = $('cloudProgress'); progress.hidden = false; progress.textContent = `Enviando ${valid.length} arquivo(s)...`;
    const form = new FormData(); valid.forEach(file => form.append('files', file, file.name));
    try {
      const response = await apiFetch('/api/upload', { method: 'POST', body: form });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || `Erro ${response.status}`);
      progress.textContent = `${data.count} música(s) enviada(s) com sucesso.`; await refresh();
    } catch (error) { progress.textContent = `Falha no envio: ${error.message}`; status('Falha no upload', true); }
    $('cloudUploadFiles').value = '';
    if ($('cloudUploadFolder')) $('cloudUploadFolder').value = '';
  }
  async function removeTrack(index) {
    const track = state.tracks[index]; if (!track || !state.active) return;
    if (!confirm(`Excluir "${track.name}" da biblioteca compartilhada?`)) return;
    try {
      const response = await apiFetch(`/api/tracks/${encodeURIComponent(track.key)}`, { method: 'DELETE' });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || `Erro ${response.status}`);
      status(`Faixa excluída: ${track.name}`); await refresh();
    } catch (error) { status(`Falha ao excluir: ${error.message}`, true); }
  }
  $('cloudApiBase').value = state.api;
  $('cloudSaveApi').addEventListener('click', () => {
    const value = $('cloudApiBase').value.trim();
    if (!/^https:\/\//i.test(value)) { status('Informe uma URL HTTPS válida para a API.', true); return; }
    state.api = value; localStorage.setItem('djBeatProCloudApi', value); refresh();
  });
  $('cloudRefresh').addEventListener('click', refresh);
  $('cloudAdminSession').addEventListener('click', async () => {
    if (state.active) {
      state.token = ''; state.active = false; $('cloudUploadFiles').disabled = true; if ($('cloudUploadFolder')) $('cloudUploadFolder').disabled = true;
      $('cloudAdminSession').textContent = 'ATIVAR SESSÃO'; $('cloudAdminToken').placeholder = 'Cole o token configurado no Worker'; render(); status('Sessão administrativa encerrada');
      return;
    }
    const token = $('cloudAdminToken').value.trim();
    if (!token) { status('Informe o token administrativo.', true); return; }
    state.token = token; state.active = true;
    $('cloudAdminSession').disabled = true;
    try {
      const response = await apiFetch('/api/admin/check');
      if (!response.ok) throw new Error('Token inválido ou API indisponível.');
      state.active = true; $('cloudUploadFiles').disabled = false; if ($('cloudUploadFolder')) $('cloudUploadFolder').disabled = false;
      $('cloudAdminSession').textContent = 'ENCERRAR SESSÃO'; $('cloudAdminToken').value = '';
      $('cloudAdminToken').placeholder = 'Sessão administrativa ativa'; render(); status('Sessão administrativa ativada');
    } catch (error) { state.token = ''; state.active = false; status(error.message, true); }
    finally { $('cloudAdminSession').disabled = false; }
  });
  $('cloudUploadFiles').addEventListener('change', e => upload(e.target.files));
  $('cloudUploadFolder')?.addEventListener('change', e => upload(e.target.files));
  $('cloudFolderGrid')?.addEventListener('click', e => {
    const folder = e.target.closest('[data-cloud-folder]');
    if (!folder) return;
    state.folder = folder.dataset.cloudFolder || '';
    render();
  });
  $('cloudTrackList').addEventListener('click', e => {
    const load = e.target.closest('[data-cloud-load]');
    if (load) loadCloudTrack(load.dataset.cloudLoad, state.tracks[Number(load.dataset.cloudIndex)]);
    const del = e.target.closest('[data-cloud-delete]'); if (del) removeTrack(Number(del.dataset.cloudDelete));
  });
  if (state.api) refresh();
})();
