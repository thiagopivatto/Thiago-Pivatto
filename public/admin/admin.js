(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const files = {
    'content/profile.json': 'Perfil',
    'content/i18n/pt-br.json': 'Interface — Português',
    'content/i18n/en.json': 'Interface — English',
    'content/i18n/es.json': 'Interface — Español',
  };
  const labels = {
    meta: 'Metadados',
    basics: 'Informações principais',
    contact: 'Contato',
    orgs: 'Empresas e organizações',
    metrics: 'Métricas',
    highlights: 'Destaques',
    positions: 'Experiências',
    projects: 'Projetos',
    skills: 'Habilidades',
    certifications: 'Certificações',
    education: 'Formação',
    languages: 'Idiomas',
    testimonials: 'Recomendações',
    caseStudies: 'Estudos de caso',
    aiAssisted: 'Uso de IA',
    logoRailOrgIds: 'Logotipos exibidos',
    trademarkNote: 'Aviso de marcas',
    lockedFields: 'Campos bloqueados',
    name: 'Nome',
    title: 'Título',
    summary: 'Resumo',
    description: 'Descrição',
    bullets: 'Tópicos',
    stack: 'Tecnologias',
    hidden: 'Oculto',
    archived: 'Arquivado',
    en: 'English',
    'pt-br': 'Português',
    es: 'Español',
  };

  let state = null;
  let busy = false;
  let uid = 0;

  const clone = (value) => JSON.parse(JSON.stringify(value));
  const label = (key) => labels[key] || String(key);

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (key === 'className') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
      else if (value !== false && value != null) node.setAttribute(key, value === true ? '' : value);
    }
    for (const child of children) if (child) node.append(child);
    return node;
  }

  function status(message, error = false, link) {
    const node = $('status');
    node.className = error ? 'error' : '';
    node.replaceChildren(document.createTextNode(message));
    if (link) {
      node.append(' ', el('a', { href: link, target: '_blank', rel: 'noopener noreferrer', text: 'Abrir pull request' }));
    }
  }

  function changedFiles() {
    if (!state) return [];
    return Object.keys(state.data).filter(
      (file) => JSON.stringify(state.data[file]) !== JSON.stringify(state.original[file]),
    );
  }

  function updateControls() {
    const changed = changedFiles().length > 0;
    $('download').disabled = !state || busy;
    $('publish').disabled = !state || !state.github || !changed || busy;
    $('discard').disabled = !changed || busy;
    $('disconnect').hidden = !state;
  }

  function confirmDiscard() {
    return !changedFiles().length || window.confirm('Descartar as alterações que ainda não foram salvas?');
  }

  function decodeBase64(value) {
    const binary = atob(value.replace(/\s/g, ''));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  async function github(config, endpoint, options = {}) {
    const response = await fetch(`https://api.github.com/repos/${config.repo}${endpoint}`, {
      ...options,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${config.token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      },
      cache: 'no-store',
    });
    if (!response.ok) {
      let detail = '';
      try {
        const body = await response.json();
        detail = body.message || '';
      } catch {
        // Ignore non-JSON error responses.
      }
      throw new Error(`GitHub (${response.status}): ${detail || response.statusText}`);
    }
    return response.json();
  }

  const encodeBranch = (branch) => branch.split('/').map(encodeURIComponent).join('/');

  function setBusy(value) {
    busy = value;
    for (const node of document.querySelectorAll('#connection button, #connection input, #workspace input, #workspace textarea, #workspace select, #workspace button')) {
      node.disabled = value;
    }
    updateControls();
  }

  function load(data, githubConfig = null, sha = null) {
    state = { data: clone(data), original: clone(data), github: githubConfig, sha };
    const select = $('document');
    select.replaceChildren();
    for (const file of Object.keys(data)) {
      select.append(el('option', { value: file, text: files[file] || file }));
    }
    $('workspace').hidden = false;
    $('search').value = '';
    renderSections();
    updateControls();
  }

  function currentFile() {
    return $('document').value;
  }

  function renderSections() {
    const data = state.data[currentFile()];
    const select = $('section');
    select.replaceChildren();
    for (const key of Object.keys(data)) {
      select.append(el('option', { value: key, text: label(key) }));
    }
    if (currentFile() === 'content/profile.json' && 'basics' in data) select.value = 'basics';
    renderEditor();
  }

  function isLocalized(value) {
    return (
      value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      typeof value.en === 'string' &&
      Object.keys(value).every((key) => ['en', 'pt-br', 'es'].includes(key))
    );
  }

  function summarize(value, index) {
    if (value && typeof value === 'object') {
      const title = value.name || value.title || value.author || value.school || value.id || value.slug;
      if (typeof title === 'string') return title;
      if (title && typeof title === 'object') return title['pt-br'] || title.en || `Item ${index + 1}`;
      if (typeof value.en === 'string') return (value['pt-br'] || value.en).slice(0, 80);
    }
    if (typeof value === 'string') return value.slice(0, 80) || `Item ${index + 1}`;
    return `Item ${index + 1}`;
  }

  function matches(value, key, query) {
    if (!query) return true;
    return `${key} ${label(key)} ${JSON.stringify(value)}`.toLowerCase().includes(query);
  }

  function primitive(parent, key, display) {
    const value = parent[key];
    const id = `field-${++uid}`;
    const wrapper = el('div', { className: 'field' });
    const lab = el('label', { for: id });
    lab.append(el('span', { className: 'field-name', text: display }));

    let input;
    if (typeof value === 'boolean') {
      input = el('input', { id, type: 'checkbox' });
      input.checked = value;
      input.addEventListener('change', () => {
        parent[key] = input.checked;
        updateControls();
      });
    } else if (value === null) {
      input = el('input', { id, type: 'text', placeholder: 'Vazio (null)' });
      input.addEventListener('input', () => {
        parent[key] = input.value === '' ? null : input.value;
        updateControls();
      });
    } else if (typeof value === 'number') {
      input = el('input', { id, type: 'number', step: 'any' });
      input.value = String(value);
      input.addEventListener('input', () => {
        if (input.value !== '') parent[key] = Number(input.value);
        updateControls();
      });
    } else {
      const text = String(value ?? '');
      input =
        text.length > 100 || text.includes('\n') || ['description', 'summary', 'en', 'pt-br', 'es'].includes(String(key))
          ? el('textarea', { id, rows: text.length > 300 ? '7' : '3' })
          : el('input', { id, type: 'text' });
      input.value = text;
      input.addEventListener('input', () => {
        parent[key] = input.value;
        updateControls();
      });
    }
    lab.append(input);
    wrapper.append(lab);
    return wrapper;
  }

  function renderValue(parent, key, display, query = '') {
    const value = parent[key];
    if (value === null || typeof value !== 'object') return primitive(parent, key, display);

    if (isLocalized(value)) {
      const group = el('fieldset', { className: 'field' });
      group.style.border = '0';
      group.style.padding = '0';
      group.style.marginInline = '0';
      group.append(el('legend', { className: 'field-name', text: display }));
      const grid = el('div', { className: 'localized' });
      for (const locale of ['pt-br', 'en', 'es']) {
        if (!(locale in value)) {
          // Keep optional translations absent until the user enters text.
          const id = `field-${++uid}`;
          const input = el('textarea', { id, rows: '3' });
          input.addEventListener('input', () => {
            if (input.value) value[locale] = input.value;
            else delete value[locale];
            updateControls();
          });
          grid.append(el('div', { className: 'field' }, [el('label', { for: id }, [el('span', { text: label(locale) }), input])]));
        } else {
          grid.append(primitive(value, locale, label(locale)));
        }
      }
      group.append(grid);
      return group;
    }

    if (Array.isArray(value)) {
      const container = el('div', { className: 'field' });
      container.append(el('div', { className: 'field-name', text: `${display} (${value.length})` }));

      value.forEach((item, index) => {
        if (!matches(item, String(index + 1), query)) return;
        const actions = el('div', { className: 'item-actions' });
        const move = (delta) => {
          const target = index + delta;
          if (target < 0 || target >= value.length) return;
          [value[index], value[target]] = [value[target], value[index]];
          changedAndRender();
        };
        actions.append(
          el('button', { type: 'button', text: 'Subir', disabled: index === 0, onclick: () => move(-1) }),
          el('button', { type: 'button', text: 'Descer', disabled: index === value.length - 1, onclick: () => move(1) }),
          el('button', {
            type: 'button',
            className: 'danger',
            text: 'Remover',
            onclick: () => {
              if (window.confirm(`Remover "${summarize(item, index)}"?`)) {
                value.splice(index, 1);
                changedAndRender();
              }
            },
          }),
        );

        if (item !== null && typeof item === 'object') {
          const details = el('details');
          details.append(el('summary', { text: `${index + 1}. ${summarize(item, index)}` }));
          let rendered = false;
          const fill = () => {
            if (rendered) return;
            rendered = true;
            details.append(actions, renderChildren(item));
          };
          details.addEventListener('toggle', () => {
            if (details.open) fill();
          });
          if (query) {
            details.open = true;
            fill();
          }
          container.append(details);
        } else {
          const row = el('div', { className: 'field' });
          row.append(primitive(value, index, `${display} ${index + 1}`), actions);
          container.append(row);
        }
      });

      container.append(
        el('button', {
          type: 'button',
          text: '+ Adicionar item',
          onclick: () => {
            let item;
            if (value.length) {
              const last = value[value.length - 1];
              item = blankLike(last);
            } else {
              item = emptyForKey(key);
            }
            value.push(item);
            changedAndRender();
          },
        }),
      );
      return container;
    }

    const details = el('details');
    details.append(el('summary', { text: display }));
    let rendered = false;
    const fill = () => {
      if (rendered) return;
      rendered = true;
      details.append(renderChildren(value));
    };
    details.addEventListener('toggle', () => {
      if (details.open) fill();
    });
    if (query) {
      details.open = true;
      fill();
    }
    return details;
  }

  function blankLike(value, key = '') {
    if (Array.isArray(value)) return [];
    if (value && typeof value === 'object') {
      const result = {};
      for (const [k, v] of Object.entries(value)) {
        if (['githubId', 'lockedFields', 'hidden', 'archived'].includes(k)) continue;
        result[k] = blankLike(v, k);
      }
      return result;
    }
    if (typeof value === 'boolean') return false;
    if (typeof value === 'number') return 0;
    if (value === null) return null;
    if (key === 'id' || key === 'slug') return `novo-${Date.now().toString(36)}`;
    if (['type', 'category', 'level', 'group', 'source'].includes(key)) return value;
    return '';
  }

  function emptyForKey(key) {
    if (key === 'testimonials') {
      return { id: `novo-${Date.now().toString(36)}`, author: '', text: { en: '', 'pt-br': '', es: '' }, source: 'manual' };
    }
    if (['summary', 'bullets'].includes(String(key))) return { en: '', 'pt-br': '', es: '' };
    return '';
  }

  function renderChildren(object, query = '') {
    const fragment = document.createDocumentFragment();
    if (Array.isArray(object)) {
      const holder = { items: object };
      // Nested arrays are uncommon; render through a wrapper and preserve references.
      fragment.append(renderValue(holder, 'items', 'Itens', query));
      return fragment;
    }
    for (const key of Object.keys(object)) {
      if (['__proto__', 'constructor', 'prototype'].includes(key)) continue;
      if (!matches(object[key], key, query)) continue;
      fragment.append(renderValue(object, key, label(key), matches(object[key], key, query) && query && !`${key} ${label(key)}`.toLowerCase().includes(query) ? query : ''));
    }
    return fragment;
  }

  function renderEditor() {
    if (!state) return;
    const data = state.data[currentFile()];
    const section = $('section').value;
    const query = $('search').value.trim().toLowerCase();
    const editor = $('editor');
    editor.replaceChildren();
    if (!section) return;

    const value = data[section];
    if (value !== null && typeof value === 'object' && !Array.isArray(value) && !isLocalized(value)) {
      editor.append(el('h2', { text: label(section) }), renderChildren(value, query));
    } else {
      editor.append(renderValue(data, section, label(section), query));
    }
  }

  function changedAndRender() {
    const scroll = window.scrollY;
    renderEditor();
    updateControls();
    window.scrollTo(0, scroll);
  }

  function validate(data) {
    const errors = [];
    const visit = (value, path) => {
      if (Array.isArray(value)) {
        value.forEach((item, i) => visit(item, `${path}[${i}]`));
      } else if (value && typeof value === 'object') {
        for (const [key, child] of Object.entries(value)) visit(child, path ? `${path}.${key}` : key);
      } else if (typeof value === 'string') {
        const key = path.split('.').pop();
        if (['url', 'liveUrl', 'repoUrl', 'linkedinUrl', 'linkedin', 'github', 'calendly'].includes(key) && value) {
          try {
            if (new URL(value).protocol !== 'https:') errors.push(`${path}: use um link https.`);
          } catch {
            errors.push(`${path}: link inválido.`);
          }
        }
      }
    };
    for (const file of changedFiles()) visit(data[file], file);

    const profile = data['content/profile.json'];
    if (profile) {
      for (const collection of ['positions', 'projects', 'caseStudies', 'testimonials', 'orgs']) {
        const ids = new Set();
        for (const item of profile[collection] || []) {
          if (!item.id) errors.push(`${collection}: existe um item sem identificador.`);
          else if (ids.has(item.id)) errors.push(`${collection}: identificador duplicado "${item.id}".`);
          ids.add(item.id);
        }
      }
    }
    return errors;
  }

  $('connect-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy || !confirmDiscard()) return;
    const config = {
      repo: $('repo').value.trim(),
      branch: $('branch').value.trim(),
      token: $('token').value.trim(),
    };
    if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(config.repo)) {
      status('Informe o repositório no formato proprietário/repositório.', true);
      return;
    }
    setBusy(true);
    status('Carregando conteúdo do GitHub…');
    try {
      const ref = await github(config, `/git/ref/heads/${encodeBranch(config.branch)}`);
      const sha = ref.object.sha;
      const data = {};
      await Promise.all(
        Object.keys(files).map(async (file) => {
          const result = await github(config, `/contents/${file}?ref=${encodeURIComponent(sha)}`);
          data[file] = JSON.parse(decodeBase64(result.content));
        }),
      );
      const ordered = Object.fromEntries(Object.keys(files).map((file) => [file, data[file]]));
      load(ordered, config, sha);
      $('token').value = '';
      status(`Conectado a ${config.repo} (${config.branch}).`);
    } catch (error) {
      status(error.message, true);
    } finally {
      setBusy(false);
    }
  });

  $('load-local').addEventListener('click', async () => {
    if (busy || !confirmDiscard()) return;
    setBusy(true);
    try {
      const response = await fetch('/api/admin/content', { cache: 'no-store' });
      if (!response.ok) {
        throw new Error('A cópia local só está disponível no servidor de desenvolvimento. Conecte-se ao GitHub ou abra um arquivo JSON.');
      }
      load(await response.json());
      status('Cópia local carregada. Baixe os arquivos para salvar suas alterações.');
    } catch (error) {
      status(error.message, true);
    } finally {
      setBusy(false);
    }
  });

  $('file-input').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file || busy) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('O arquivo deve conter um objeto JSON.');
      }
      let target;
      if (parsed.basics && Array.isArray(parsed.positions)) target = 'content/profile.json';
      else if (parsed.nav && parsed.meta) {
        const language = file.name.replace(/\.json$/i, '');
        const candidate = `content/i18n/${language}.json`;
        if (!files[candidate]) throw new Error('O arquivo de tradução deve se chamar en.json, pt-br.json ou es.json.');
        target = candidate;
      } else {
        throw new Error('Formato não reconhecido. Abra content/profile.json ou um arquivo de content/i18n.');
      }

      if (state) {
        state.data[target] = parsed;
        state.original[target] = clone(parsed);
        const select = $('document');
        if (![...select.options].some((o) => o.value === target)) {
          select.append(el('option', { value: target, text: files[target] }));
        }
        select.value = target;
        renderSections();
        updateControls();
      } else {
        load({ [target]: parsed });
      }
      status(`Arquivo ${file.name} aberto.`);
    } catch (error) {
      status(error.message, true);
    }
  });

  $('document').addEventListener('change', () => {
    $('search').value = '';
    renderSections();
  });
  $('section').addEventListener('change', () => {
    $('search').value = '';
    renderEditor();
  });
  let searchTimer;
  $('search').addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(renderEditor, 200);
  });

  $('discard').addEventListener('click', () => {
    if (!confirmDiscard()) return;
    state.data = clone(state.original);
    renderEditor();
    updateControls();
    status('Alterações descartadas.');
  });

  $('disconnect').addEventListener('click', () => {
    if (!confirmDiscard()) return;
    state = null;
    $('workspace').hidden = true;
    $('editor').replaceChildren();
    $('token').value = '';
    updateControls();
    status('Desconectado.');
  });

  $('download').addEventListener('click', () => {
    if (!state) return;
    const changed = changedFiles();
    const selected = changed.length ? changed : [currentFile()];
    for (const file of selected) {
      const blob = new Blob([JSON.stringify(state.data[file], null, 2) + '\n'], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = el('a', { href: url, download: file.split('/').pop() });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  });

  $('publish').addEventListener('click', async () => {
    if (!state?.github || busy) return;
    const errors = validate(state.data);
    if (errors.length) {
      status(errors.join('\n'), true);
      return;
    }
    const changed = changedFiles();
    if (!changed.length) return;

    const config = state.github;
    const snapshot = clone(state.data);
    setBusy(true);
    status('Criando pull request…');
    try {
      const ref = await github(config, `/git/ref/heads/${encodeBranch(config.branch)}`);
      if (ref.object.sha !== state.sha) {
        throw new Error('O repositório foi alterado desde que você abriu o conteúdo. Baixe suas alterações e reconecte-se para carregar a versão mais recente.');
      }
      const baseCommit = await github(config, `/git/commits/${state.sha}`);
      const tree = await github(config, '/git/trees', {
        method: 'POST',
        body: JSON.stringify({
          base_tree: baseCommit.tree.sha,
          tree: changed.map((file) => ({
            path: file,
            mode: '100644',
            type: 'blob',
            content: JSON.stringify(snapshot[file], null, 2) + '\n',
          })),
        }),
      });
      const commit = await github(config, '/git/commits', {
        method: 'POST',
        body: JSON.stringify({
          message: 'content: update portfolio content',
          tree: tree.sha,
          parents: [state.sha],
        }),
      });
      const branch = `content/edit-${new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)}-${Math.random().toString(36).slice(2, 6)}`;
      await github(config, '/git/refs', {
        method: 'POST',
        body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: commit.sha }),
      });
      const pull = await github(config, '/pulls', {
        method: 'POST',
        body: JSON.stringify({
          title: 'Atualizar conteúdo do portfólio',
          head: branch,
          base: config.branch,
          body: `Alterações feitas pelo painel de conteúdo.\n\n${changed.map((file) => `- ${file}`).join('\n')}`,
        }),
      });
      state.original = snapshot;
      status('Pull request criado. O conteúdo será publicado após a aprovação e o merge.', false, pull.html_url);
    } catch (error) {
      status(error.message, true);
    } finally {
      setBusy(false);
    }
  });

  window.addEventListener('beforeunload', (event) => {
    if (changedFiles().length) {
      event.preventDefault();
      event.returnValue = '';
    }
  });
})();
