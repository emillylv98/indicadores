/* Gestão de Metas: aba exclusiva da administradora autorizada.
   Quem pode abrir é decidido no banco (tabela gestao_metas_acesso, com RLS). Este arquivo só tem a tela:
   nenhuma meta ou número de loja fica escrito aqui. */
window.GestaoMetas = (() => {
  "use strict";
  const LOJAS = [["palmas", "Matriz"], ["teotonio", "Teotônio"], ["guarai", "Guaraí"], ["lem", "LEM"]];
  const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
  const IND = [["tot", "Faturamento geral", "meta_geral"], ["man", "Manipulados", "meta_manipulado"], ["mp", "Marca própria", "meta_marca_propria"], ["rev", "Revenda", "meta_revenda"]];
  const LIM = [["rej", "Rejeitados", "limite_rejeitados"], ["desc", "Desconto", "limite_desconto"]];
  const CAMPOS = [["dias_uteis", "Dias úteis"], ["meta_geral", "Meta geral"], ["meta_manipulado", "Manipulados"], ["meta_marca_propria", "Marca própria"],
    ["meta_revenda", "Revenda"], ["limite_rejeitados", "Limite rejeit. %"], ["limite_desconto", "Limite desc. %"]];
  const PERTO = 0.85, PERTO_LIM = 0.9; // amarelo: a partir de 85% da meta / a partir de 90% do limite

  let c = null, metas = new Map(), hist = {}, rasc = new Map(), erroCarga = false;
  let f = null; // filtros: {loja, ano, mes (0 = ano todo), ind, tela}

  const chave = (l, a, m) => l + "|" + a + "|" + m;
  const nomeLoja = l => (LOJAS.find(x => x[0] === l) || [l, l])[1];
  const nInd = i => IND.find(x => x[0] === i);
  const reais = v => v == null ? "–" : (v < 0 ? "−" : "") + "R$ " + Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const curto = v => v == null ? "–" : (v < 0 ? "−" : "") + "R$ " + (Math.abs(v) >= 1e6 ? (Math.abs(v) / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + " mi" : Math.abs(v) >= 1000 ? (Math.abs(v) / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil" : Math.abs(v).toLocaleString("pt-BR", { maximumFractionDigits: 0 }));
  const perc = v => v == null ? "–" : (v * 100).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%";
  const dec = v => v == null ? "–" : v.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  const num = v => v == null || v === "" ? null : Number(v);

  /* ---- acesso e dados ---- */
  async function verificar(sb, sessao) {
    limpar();
    if (!sb) return false;
    try {
      const { data, error } = await sb.from("gestao_metas_acesso").select("login");
      if (error || !data || !data.some(x => x.login === sessao.login)) return false;
    } catch (e) { return false; }
    hist = realizado(sessao);
    estilo();
    await carregar(sb);
    return true;
  }
  async function carregar(sb) {
    try {
      const { data, error } = await sb.from("metas_lojas").select("*");
      erroCarga = !!error;
      if (!error) metas = new Map(data.map(r => [chave(r.loja, r.ano, r.mes), r]));
    } catch (e) { erroCarga = true; }
  }
  function limpar() { c = null; metas = new Map(); hist = {}; rasc = new Map(); f = null; erroCarga = false; }

  // Realizado: o mesmo que já alimenta o app (planilhas). metasReal traz todos os anos.
  function realizado(sessao) {
    if (sessao.metasReal) return sessao.metasReal;
    const ano = (/\/(20\d\d)/.exec(sessao.atualizado || "") || [])[1], out = {};
    if (ano) for (const L of sessao.lojas || []) for (const m of L.hist || []) {
      const n = MESES.findIndex(x => x.slice(0, 3) === m.mes) + 1;
      if (!n) continue;
      ((out[ano] = out[ano] || {})[L.slug] = out[ano][L.slug] || {})[n] = {
        aberto: m.atual && m.diasRealizados < m.diasUteis, dias: m.diasUteis, feitos: m.atual ? m.diasRealizados : m.diasUteis, meta: m.meta, real: m.real,
        efet: (m.orc || []).reduce((s, o) => s + (o.efet || 0), 0), rej: (m.orc || []).reduce((s, o) => s + (o.rej || 0), 0) };
    }
    return out;
  }

  /* ---- cálculo ---- */
  // Uma loja em um mês. Campo sem cadastro usa a meta que já está na planilha.
  function celula(loja, ano, mes) {
    const r = ((hist[ano] || {})[loja] || {})[mes] || null, m = metas.get(chave(loja, ano, mes)) || {};
    const x = { loja, ano, mes, tem: !!r, meta: {}, real: {}, proj: {}, planilha: false };
    x.dias = num(m.dias_uteis) ?? (r ? r.dias : null);
    x.feitos = r ? r.feitos : 0;
    x.aberto = !!r && r.aberto && x.feitos < x.dias;
    x.resta = !r ? x.dias : x.aberto ? x.dias - x.feitos : 0;
    for (const [i, , campo] of IND) {
      let v = num(m[campo]);
      if (v == null && r && r.meta[i]) { v = r.meta[i]; x.planilha = true; }
      x.meta[i] = v || null;
      x.real[i] = r ? r.real[i] || 0 : null;
      x.proj[i] = r ? (x.aberto && x.feitos ? x.real[i] / x.feitos * x.dias : x.real[i]) : null;
    }
    x.ter = r ? r.real.ter || 0 : 0;
    x.lim = { rej: num(m.limite_rejeitados), desc: num(m.limite_desconto) };
    x.q = { rej: r && r.efet ? { n: r.rej, b: r.efet } : null, desc: r && r.desc && r.desc.b ? { n: r.desc.v, b: r.desc.b, ate: r.desc.ate } : null };
    return x;
  }
  const lojasSel = () => f.loja === "todas" ? LOJAS.map(x => x[0]) : [f.loja];
  const celulas = (lojas, ano, mes) => lojas.flatMap(l => (mes ? [mes] : MESES.map((_, i) => i + 1)).map(m => celula(l, ano, m)));

  // Soma de várias lojas ou meses. Só entra na conta quem tem meta, para não comparar realizado sem meta.
  function soma(cs, i) {
    const com = cs.filter(x => x.meta[i]), dado = com.filter(x => x.tem);
    if (!com.length) return { meta: null, real: cs.some(x => x.tem) ? cs.reduce((s, x) => s + (x.real[i] || 0), 0) : null };
    const meta = com.reduce((s, x) => s + x.meta[i], 0);
    if (!dado.length) return { meta, real: null, falta: meta, dia: porDia(com, i), ritmo: null };
    const real = dado.reduce((s, x) => s + x.real[i], 0);
    return { meta, real, pct: real / meta, dif: real - meta, falta: Math.max(0, meta - real), dia: porDia(com, i),
      proj: dado.reduce((s, x) => s + x.proj[i], 0), ritmo: dado.reduce((s, x) => s + x.proj[i], 0) / dado.reduce((s, x) => s + x.meta[i], 0),
      aberto: dado.some(x => x.aberto) || dado.length < com.length };
  }
  // Por dia: o que falta em cada loja dividido pelos dias que restam nela; no consolidado, soma as lojas.
  function porDia(cs, i) {
    let t = 0, algum = false;
    for (const l of new Set(cs.map(x => x.loja))) {
      const d = cs.filter(x => x.loja === l), dias = d.reduce((s, x) => s + (x.resta || 0), 0);
      const falta = d.reduce((s, x) => s + x.meta[i] - (x.real[i] || 0), 0);
      if (dias > 0) { algum = true; t += Math.max(0, falta) / dias; }
    }
    return algum ? t : null;
  }
  // Consolidado de um ano em que alguma loja não tem nenhum dado: avisa, para não comparar grupos diferentes.
  function avisoLojas(ano) {
    if (f.loja !== "todas") return "";
    const cs = celulas(LOJAS.map(x => x[0]), ano, 0), com = x => x.tem || x.meta.tot;
    const sem = LOJAS.filter(([l]) => !cs.some(x => x.loja === l && com(x))).map(x => x[1]);
    return sem.length && sem.length < LOJAS.length ? `${ano} não tem dados de ${sem.join(" e ")}: o total soma só as outras lojas.` : "";
  }
  const diasRest = cs => Math.max(0, ...[...new Set(cs.map(x => x.loja))].map(l => cs.filter(x => x.loja === l).reduce((s, x) => s + (x.resta || 0), 0)));
  function limite(cs, q) {
    const d = cs.filter(x => x.q[q]), b = d.reduce((s, x) => s + x.q[q].b, 0), av = d.filter(x => x.lim[q] != null);
    const um = cs.length === 1 ? cs[0] : null;
    return { pct: b ? d.reduce((s, x) => s + x.q[q].n, 0) / b : null, lim: um && um.lim[q] != null ? um.lim[q] / 100 : null,
      dentro: av.filter(x => x.q[q].n / x.q[q].b <= x.lim[q] / 100).length, de: av.length, ate: um && um.q[q] ? um.q[q].ate : null };
  }

  /* ---- cores (sempre com texto junto) ---- */
  const stMeta = v => v == null ? "nd" : v >= 1 ? "ok" : v >= PERTO ? "med" : "baixo";
  const stLim = (v, l) => v == null || l == null ? "nd" : v > l ? "baixo" : v >= l * PERTO_LIM ? "med" : "ok";
  const TXT = { ok: "Meta atingida", med: "Perto da meta", baixo: "Abaixo da meta", nd: "Sem dados" };
  const TXTR = { ok: "No ritmo da meta", med: "Perto da meta", baixo: "Abaixo do ritmo", nd: "Sem dados" };
  const TXTL = { ok: "Dentro do limite", med: "Perto do limite", baixo: "Acima do limite", nd: "Sem limite" };
  const pill = (st, t) => `<span class="pill ${st}">${t}</span>`;
  const barra = (p, pr, st) => `<div class="gm-bar gm-${st}"><i class="pr" style="width:${Math.min(100, (pr || 0) * 100)}%"></i><i style="width:${Math.min(100, (p || 0) * 100)}%"></i></div>`;

  /* ---- painel ---- */
  function filtros() {
    const agora = new Date().getFullYear(), anos = new Set(Object.keys(hist).map(Number));
    for (const r of metas.values()) anos.add(r.ano);
    for (let a = 2025; a <= agora + 3; a++) anos.add(a);
    const op = (v, t, s) => `<option value="${v}"${String(v) === String(s) ? " selected" : ""}>${t}</option>`;
    const cad = f.tela === "cadastro";
    return `<div class="gm-top"><h2 class="sec-title"><span class="chip"></span>Gestão de Metas</h2>
      <div class="seg" role="group" aria-label="Tela da gestão"><button data-gmtela="painel" aria-pressed="${!cad}">Painel</button><button data-gmtela="cadastro" aria-pressed="${cad}">Cadastrar metas</button></div></div>
      <div class="gm-filtros"><label>Loja<select data-gmf="loja">${cad ? "" : op("todas", "Todas as lojas", f.loja)}${LOJAS.map(([v, n]) => op(v, n, cad ? f.lojaCad : f.loja)).join("")}</select></label>
      ${cad ? "" : `<label>Mês<select data-gmf="mes">${op(0, "Ano todo", f.mes)}${MESES.map((n, i) => op(i + 1, n, f.mes)).join("")}</select></label>`}
      <label>Ano<select data-gmf="ano">${[...anos].sort((a, b) => b - a).map(a => op(a, a, f.ano)).join("")}</select></label></div>`;
  }

  function resumo(cs) {
    const s = soma(cs, "tot"), per = (f.mes ? MESES[f.mes - 1] + " de " : "") + f.ano, onde = f.loja === "todas" ? "Todas as lojas" : nomeLoja(f.loja);
    const tit = `<div class="canal-h"><span>Faturamento geral · ${onde} · ${per}</span></div>`;
    if (s.meta == null) return `<div class="card an">${tit}${s.real != null ? `<p>Realizado: <b>${reais(s.real)}</b></p>` : ""}<p class="aguarda">Nenhuma meta cadastrada para este período. Toque em <b>Cadastrar metas</b> para começar.</p></div>`;
    const st = stMeta(s.ritmo), rest = diasRest(cs.filter(x => x.meta.tot)), fora = [...new Set(cs.filter(x => x.tem && !x.meta.tot).map(x => f.mes ? nomeLoja(x.loja) : MESES[x.mes - 1]))];
    const ter = cs.reduce((t, x) => t + x.ter, 0);
    const diaria = f.mes ? cs.reduce((t, x) => t + (x.meta.tot && x.dias ? x.meta.tot / x.dias : 0), 0) : null;
    const k = (t, v, d) => `<div><span>${t}</span><b class="num">${v}</b>${d ? `<small>${d}</small>` : ""}</div>`;
    return `<div class="card an">${tit}
      <div class="gm-hero"><div class="gm-pct"><b class="num">${perc(s.pct)}</b><span>da meta atingida</span>${pill(st, s.real == null ? "Ainda sem vendas" : (s.aberto ? TXTR : TXT)[st])}</div>
        <div class="gm-prog">${barra(s.pct, s.aberto ? s.proj / s.meta : 0, st)}
          <p class="legenda">${s.aberto && s.real != null ? `<span><i class="gm-l ${st}"></i>realizado</span><span><i class="gm-l pr ${st}"></i>projeção</span><span>No ritmo atual, ${f.mes ? "o mês fecha" : "os meses com vendas fecham"} em <b>${perc(s.ritmo)}</b> da meta.</span>` : ""}</p></div></div>
      <div class="kpis gm-k">${k("Meta", reais(s.meta), diaria ? `meta diária ${reais(diaria)}` : "")}${k("Realizado", reais(s.real))}
        ${k("Diferença", s.real == null ? "–" : (s.dif > 0 ? "+" : "") + reais(s.dif), "realizado menos meta")}${k("Falta para a meta", reais(s.falta), s.falta === 0 ? "meta atingida" : "")}
        ${k("Necessário por dia", s.falta === 0 ? "–" : reais(s.dia), rest > 0 ? `${f.loja === "todas" ? "somando todas as lojas, em " : ""}${dec(rest)} dias comerciais restantes` : "sem dias restantes")}</div>
      ${ter > 0 ? `<p class="muted nota">O faturamento geral inclui ${reais(ter)} de terceiros, que não têm meta própria.</p>` : ""}
      ${fora.length ? `<p class="aguarda">Sem meta geral cadastrada, por isso fora desta conta: ${fora.join(", ")}.</p>` : ""}
      ${cs.some(x => x.planilha) ? `<p class="muted nota">Onde não há meta cadastrada aqui, o painel usa a meta que já está na planilha da loja.</p>` : ""}
      ${avisoLojas(f.ano) ? `<p class="muted nota">${avisoLojas(f.ano)}</p>` : ""}</div>`;
  }

  function indicadores(cs) {
    const itens = IND.slice(1).map(([i, n]) => {
      const s = soma(cs, i), st = stMeta(s.ritmo);
      return `<div class="card gm-ind"><div class="canal-h"><span>${n}</span>${pill(st, s.meta == null ? "Sem meta" : s.real == null ? "Sem vendas" : (s.aberto ? TXTR : TXT)[st])}</div>
        <div class="gm-big"><b class="num">${perc(s.pct)}</b><span class="num">${reais(s.real)}<br>de ${reais(s.meta)}</span></div>${barra(s.pct, s.aberto ? s.proj / s.meta : 0, st)}
        <dl><dt>Diferença</dt><dd class="num">${s.dif == null ? "–" : (s.dif > 0 ? "+" : "") + reais(s.dif)}</dd><dt>Falta</dt><dd class="num">${s.meta == null ? "–" : reais(s.falta)}</dd>${s.aberto && s.proj != null ? `<dt>Projeção</dt><dd class="num">${perc(s.ritmo)}</dd>` : ""}</dl></div>`;
    });
    const lims = LIM.map(([q, n]) => {
      const s = limite(cs, q), st = cs.length === 1 ? stLim(s.pct, s.lim) : !s.de ? "nd" : s.dentro === s.de ? "ok" : "baixo";
      const un = f.mes ? "lojas" : f.loja === "todas" ? "" : "meses";
      const txt = s.pct == null ? "Sem dados" : cs.length === 1 ? TXTL[st] : s.de ? `${s.dentro} de ${s.de}${un && " " + un} no limite` : "Sem limite";
      const esc = Math.max(s.lim ? s.lim * 1.5 : 0, s.pct || 0, .01);
      return `<div class="card gm-ind"><div class="canal-h"><span>${n}</span>${pill(st, txt)}</div>
        <div class="gm-big"><b class="num">${perc(s.pct)}</b><span class="num">${cs.length === 1 ? `limite<br>${s.lim == null ? "não cadastrado" : perc(s.lim)}` : f.mes ? "média de todas<br>as lojas" : "média do ano"}</span></div>
        ${cs.length > 1 ? (f.mes ? `<div class="gm-ll">${cs.map(x => { const y = limite([x], q); return `<div><span>${nomeLoja(x.loja)}</span><small class="num">${y.lim == null ? "sem limite" : "limite " + perc(y.lim)}</small>${pill(stLim(y.pct, y.lim), y.pct == null ? "sem dados" : perc(y.pct))}</div>`; }).join("")}</div>` : s.de ? `<p class="muted nota">Cada mês${f.loja === "todas" ? " de cada loja" : ""} é comparado com o próprio limite.</p>` : "") : `<div class="gm-bar gm-${st}"><i style="width:${(s.pct || 0) / esc * 100}%"></i>${s.lim ? `<em style="left:${s.lim / esc * 100}%" title="Limite ${perc(s.lim)}"></em>` : ""}</div>`}
        ${s.lim != null && s.pct != null ? `<dl><dt>Diferença</dt><dd class="num">${s.pct > s.lim ? "+" : "−"}${dec(Math.abs(s.pct - s.lim) * 100)} pontos</dd><dt>${s.pct > s.lim ? "Passou do limite" : "Folga até o limite"}</dt><dd class="num">${dec(Math.abs(s.pct - s.lim) * 100)} pontos</dd></dl>` : ""}
        <p class="muted nota">${s.pct == null ? (q === "desc" ? "Aparece quando o relatório de descontos do período for enviado." : "Sem orçamentos lançados no período.") : q === "desc" ? `Desconto sobre o valor cheio das vendas com desconto${s.ate ? `, até ${s.ate}` : ""}.` : "Orçamentos rejeitados sobre os feitos."}</p></div>`;
    });
    return `<div class="gm-grid">${itens.join("")}</div><div class="gm-grid">${lims.join("")}</div>`;
  }

  const escolhaInd = () => `<div class="seg gm-seg" role="group" aria-label="Indicador">${IND.map(([i, n]) => `<button data-gmind="${i}" aria-pressed="${f.ind === i}">${i === "tot" ? "Geral" : n}</button>`).join("")}</div>`;

  function comparativo() {
    const lin = LOJAS.map(([l, n]) => { const cs = celulas([l], f.ano, f.mes); return { l, n, s: soma(cs, f.ind), r: limite(cs, "rej"), d: limite(cs, "desc"), um: cs.length === 1 }; });
    const cel = (x, um) => x.pct == null ? "–" : pill(um ? stLim(x.pct, x.lim) : !x.de ? "nd" : x.dentro === x.de ? "ok" : "baixo", perc(x.pct));
    const max = Math.max(1, ...lin.map(x => Math.max(x.s.pct || 0, x.s.ritmo || 0)));
    return `<div class="card an"><div class="canal-h"><span>Comparativo entre lojas · ${nInd(f.ind)[1]}</span></div>
      <div class="gm-comp">${lin.map(({ n, s }) => { const st = stMeta(s.ritmo); return `<div class="gm-cl" title="${n}: realizado ${reais(s.real)} de ${reais(s.meta)}"><span class="gm-cn">${n}</span>
        <div class="gm-bar gm-${st}"><i class="pr" style="width:${(s.aberto && s.proj ? s.proj / s.meta : 0) / max * 100}%"></i><i style="width:${(s.pct || 0) / max * 100}%"></i><em style="left:${100 / max}%"></em></div>
        <b class="num">${s.meta == null ? "sem meta" : perc(s.pct)}</b></div>`; }).join("")}</div>
      <p class="legenda"><span><i class="gm-lm"></i>meta (100%)</span><span>barra clara: projeção</span></p>
      <div class="tbl-wrap"><table><thead><tr><th>Loja</th><th>Meta</th><th>Realizado</th><th>Falta</th><th>Por dia</th><th>Projeção</th><th>Rejeit.</th><th>Desc.</th></tr></thead><tbody>
      ${lin.map(({ n, s, r, d, um }) => `<tr><td>${n}</td><td>${curto(s.meta)}</td><td>${curto(s.real)}</td><td>${s.meta == null ? "–" : curto(s.falta)}</td><td>${s.meta == null || s.falta === 0 ? "–" : curto(s.dia)}</td><td>${pill(stMeta(s.ritmo), perc(s.ritmo))}</td><td>${cel(r, um)}</td><td>${cel(d, um)}</td></tr>`).join("")}</tbody></table></div></div>`;
  }

  function mensal() {
    const H = MESES.map((n, i) => ({ n, m: i + 1, s: soma(celulas(lojasSel(), f.ano, i + 1), f.ind) }));
    const W = 480, A = 190, pb = 22, pt = 10, slot = W / 12, bw = 20;
    const max = Math.max(1, ...H.map(x => Math.max(x.s.meta || 0, x.s.real || 0, x.s.proj || 0))) * 1.05, y = v => pt + (A - pt - pb) * (1 - v / max);
    const g = H.map(({ n, m, s }) => {
      const cx = slot * (m - .5), st = stMeta(s.ritmo), r = v => { const h = A - pb - y(v), q = Math.min(4, h); return `M${cx - bw / 2},${A - pb}V${y(v) + q}q0,-${q} ${q},-${q}h${bw - 2 * q}q${q},0 ${q},${q}V${A - pb}Z`; };
      return `<g data-gmmes="${m}" tabindex="0" role="button" aria-label="Abrir ${n}" class="gm-m${f.mes === m ? " sel" : ""}"><title>${n}: realizado ${reais(s.real)} · meta ${reais(s.meta)} · ${perc(s.pct)}</title><rect x="${cx - slot / 2}" y="0" width="${slot}" height="${A}" rx="6"/>
        ${s.aberto && s.proj ? `<path class="gm-f ${st} pr" d="${r(s.proj)}"/>` : ""}${s.real ? `<path class="gm-f ${st}" d="${r(s.real)}"/>` : ""}
        ${s.meta ? `<line x1="${cx - bw / 2 - 4}" x2="${cx + bw / 2 + 4}" y1="${y(s.meta)}" y2="${y(s.meta)}"/>` : ""}<text x="${cx}" y="${A - 7}" text-anchor="middle">${n.slice(0, 3)}</text></g>`;
    }).join("");
    return `<div class="card an"><div class="canal-h"><span>Mês a mês · ${f.ano} · ${nInd(f.ind)[1]}</span></div>
      <svg class="gm-svg" viewBox="0 0 ${W} ${A}" role="group" aria-label="Meta e realizado por mês">${g}</svg>
      <p class="legenda"><span><i class="gm-lm"></i>meta</span><span><i class="gm-l ok"></i>atingiu</span><span><i class="gm-l med"></i>perto (85% ou mais)</span><span><i class="gm-l baixo"></i>abaixo</span><span>Toque em um mês para abrir.</span></p>
      <details><summary>Ver tabela mês a mês</summary><div class="tbl-wrap"><table><thead><tr><th>Mês</th><th>Meta</th><th>Realizado</th><th>Atingido</th><th>Diferença</th></tr></thead><tbody>
      ${H.map(({ n, s }) => `<tr><td>${n}${s.aberto && s.real != null ? "*" : ""}</td><td>${reais(s.meta)}</td><td>${reais(s.real)}</td><td>${pill(stMeta(s.ritmo), perc(s.pct))}</td><td>${s.dif == null ? "–" : (s.dif > 0 ? "+" : "") + reais(s.dif)}</td></tr>`).join("")}</tbody></table></div><p class="muted nota">* mês em andamento: a cor segue a projeção.</p></details></div>`;
  }

  function anual() {
    const anos = [...new Set([...Object.keys(hist).map(Number), ...[...metas.values()].map(r => r.ano)])].sort((a, b) => b - a);
    const lin = anos.map(a => ({ a, s: soma(celulas(lojasSel(), a, 0), f.ind) })).filter(x => x.s.meta != null || x.s.real != null);
    if (!lin.length) return "";
    return `<div class="card an"><div class="canal-h"><span>Histórico anual · ${nInd(f.ind)[1]}</span></div><div class="tbl-wrap"><table><thead><tr><th>Ano</th><th>Meta</th><th>Realizado</th><th>Atingido</th><th>Diferença</th></tr></thead><tbody>
      ${lin.map(({ a, s }) => `<tr><td>${a}${s.aberto && s.real != null ? "*" : ""}</td><td>${reais(s.meta)}</td><td>${reais(s.real)}</td><td>${pill(stMeta(s.ritmo), perc(s.pct))}</td><td>${s.dif == null ? "–" : (s.dif > 0 ? "+" : "") + reais(s.dif)}</td></tr>`).join("")}</tbody></table></div>
      <p class="muted nota">* ano em andamento: a cor segue o ritmo dos meses que já têm vendas.${lin.map(x => avisoLojas(x.a)).filter(Boolean).map(x => " " + x).join("")}</p></div>`;
  }

  /* ---- cadastro ---- */
  const fmtCampo = (campo, v) => v == null ? "" : Number(v).toLocaleString("pt-BR", campo.startsWith("meta_") ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 2, useGrouping: false });
  // aceita 1.024.089,10 · 1024089.10 · 21,25 · 21.25 · R$ e %
  function lerNum(campo, t) {
    let s = String(t).replace(/R\$|%|\s/g, "");
    if (!s) return null;
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    else if (campo.startsWith("meta_") && /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
    const v = Number(s);
    if (campo === "dias_uteis" && (v <= 0 || v > 31)) return NaN;
    if (campo.startsWith("limite_") && v > 100) return NaN;
    return Math.round(v * 100) / 100;
  }
  const valorCampo = (l, a, m, campo) => { const d = rasc.get(chave(l, a, m)); return d && campo in d ? d[campo] : fmtCampo(campo, num((metas.get(chave(l, a, m)) || {})[campo])); };
  const daPlanilha = (l, a, m, campo) => { const r = ((hist[a] || {})[l] || {})[m]; if (!r) return null; if (campo === "dias_uteis") return r.dias || null; const i = IND.find(x => x[2] === campo); return i ? r.meta[i[0]] || null : null; };

  function linhaCalc(l, a, m) {
    const v = campo => { const x = lerNum(campo, valorCampo(l, a, m, campo)); return x == null ? daPlanilha(l, a, m, campo) : x; };
    const g = v("meta_geral"), d = v("dias_uteis"), partes = ["meta_manipulado", "meta_marca_propria", "meta_revenda"].map(v);
    const s = partes.every(x => x != null && !isNaN(x)) ? partes.reduce((p, x) => p + x, 0) : null;
    return { diaria: g && d ? g / d : null, aviso: g && s != null && Math.abs(s - g) > 1 ? `Manipulados + marca própria + revenda dá ${reais(s)}, diferente da meta geral.` : "" };
  }
  function cadastro() {
    const l = f.lojaCad, a = f.ano;
    const linhas = MESES.map((n, i) => {
      const m = i + 1, k = linhaCalc(l, a, m);
      return `<tr data-gmlin="${m}"><th scope="row">${n}</th>${CAMPOS.map(([campo, rot], j) => {
        const p = daPlanilha(l, a, m, campo), cel = `<td data-l="${rot}"><input inputmode="decimal" autocomplete="off" aria-label="${rot}, ${n}" data-gmc="${campo}" data-m="${m}" value="${c.esc(valorCampo(l, a, m, campo))}" placeholder="${p == null ? "" : fmtCampo(campo, p)}"></td>`;
        return j === 1 ? cel + `<td data-l="Meta diária" class="num gm-dia">${reais(k.diaria)}</td>` : cel; }).join("")}</tr><tr class="gm-av" data-gmav="${m}"${k.aviso ? "" : " hidden"}><td colspan="9">${k.aviso}</td></tr>`;
    }).join("");
    return `<div class="card an"><div class="canal-h"><span>Metas de ${nomeLoja(l)} · ${a}</span></div>
      <p class="muted nota">Preencha um mês de cada vez ou copie uma coluna da planilha e cole no primeiro mês. Dias úteis aceitam fração, como 21,25. A meta diária é calculada sozinha. Em cinza claro: o que já está na planilha da loja, usado enquanto você não cadastra.</p>
      <div class="gm-cad"><table><thead><tr><th>Mês</th>${CAMPOS.map(([, r], j) => `<th>${r}</th>` + (j === 1 ? "<th>Meta diária</th>" : "")).join("")}</tr></thead><tbody>${linhas}</tbody></table></div>
      <div class="gm-salvar"><button class="btn" data-gmsalvar>Salvar metas</button><span role="status" data-gmmsg>${pendentes()}</span></div></div>`;
  }
  const pendentes = () => rasc.size ? `${rasc.size} ${rasc.size > 1 ? "meses com alterações" : "mês com alteração"} para salvar.` : "";
  function anotar(m, campo, valor) {
    const k = chave(f.lojaCad, f.ano, m), d = { ...rasc.get(k) };
    if (valor.trim() === fmtCampo(campo, num((metas.get(k) || {})[campo]))) delete d[campo]; else d[campo] = valor;
    if (Object.keys(d).length) rasc.set(k, d); else rasc.delete(k);
    const lc = linhaCalc(f.lojaCad, f.ano, m), av = c.app.querySelector(`[data-gmav="${m}"]`);
    c.app.querySelector(`[data-gmlin="${m}"] .gm-dia`).textContent = reais(lc.diaria);
    av.hidden = !lc.aviso; av.firstElementChild.textContent = lc.aviso;
    c.app.querySelector("[data-gmmsg]").textContent = pendentes();
  }
  async function salvar(bt) {
    const msg = t => { const e = c.app.querySelector("[data-gmmsg]"); if (e) e.textContent = t; };
    if (!rasc.size) return msg("Nada mudou.");
    const linhas = [], envio = new Map(rasc);
    for (const [k, d] of envio) {
      const [loja, ano, mes] = k.split("|"), r = { loja, ano: +ano, mes: +mes }, at = metas.get(k) || {};
      for (const [campo, rot] of CAMPOS) {
        const v = campo in d ? lerNum(campo, d[campo]) : num(at[campo]);
        if (Number.isNaN(v)) return msg(`Confira ${rot} de ${MESES[mes - 1]} (${nomeLoja(loja)}, ${ano}): "${d[campo]}" não é um valor válido.`);
        r[campo] = v;
      }
      linhas.push(r);
    }
    bt.disabled = true; msg("Salvando…");
    let res;
    try { res = await c.sb.from("metas_lojas").upsert(linhas, { onConflict: "loja,ano,mes" }).select(); } catch (e) { res = { error: e }; }
    if (!c) return; // saiu do app durante o envio
    bt.disabled = false;
    if (res.error || !res.data || res.data.length !== linhas.length) return msg("Não foi possível salvar. Nada foi perdido: confira a internet e tente de novo.");
    for (const r of res.data) metas.set(chave(r.loja, r.ano, r.mes), r);
    for (const [k, d] of envio) if (rasc.get(k) === d) rasc.delete(k);
    c.render();
    msg(`Salvo: ${linhas.length} ${linhas.length > 1 ? "meses" : "mês"}. ${pendentes()}`);
  }

  /* ---- tela ---- */
  function estilo() {
    if (document.getElementById("gm-css")) return;
    const s = document.createElement("style"); s.id = "gm-css"; s.textContent = CSS; document.head.appendChild(s);
  }
  function abrir(ctx) {
    c = ctx;
    if (!f) {
      const anos = Object.keys(hist).map(Number), ano = anos.length ? Math.max(...anos) : new Date().getFullYear();
      const ms = Object.values(hist[ano] || {}).flatMap(x => Object.keys(x).map(Number));
      f = { loja: "todas", lojaCad: "palmas", ano, mes: ms.length ? Math.max(...ms) : 0, ind: "tot", tela: "painel" };
    }
    const cad = f.tela === "cadastro", tema = cad ? f.lojaCad : f.loja;
    c.app.dataset.loja = tema === "todas" ? "palmas" : tema;
    let h = c.header(null) + `<main class="pad"><div class="inner">` + c.abas() + filtros();
    if (erroCarga) h += `<div class="card an"><p class="aguarda">Não consegui carregar as metas cadastradas agora. Saia e entre de novo antes de alterar.</p></div>`;
    if (cad) h += erroCarga ? "" : cadastro();
    else { const cs = celulas(lojasSel(), f.ano, f.mes); h += resumo(cs) + indicadores(cs) + escolhaInd() + `<div class="gm-duas">${comparativo()}${mensal()}</div>` + anual(); }
    c.app.innerHTML = h + `</div></main>`;
    c.ligar(); ligar();
  }
  function ligar() {
    const qs = s => c.app.querySelectorAll(s), re = () => c.render();
    qs("[data-gmtela]").forEach(b => b.onclick = () => { f.tela = b.dataset.gmtela; if (f.tela === "cadastro" && f.loja !== "todas") f.lojaCad = f.loja; re(); });
    qs("[data-gmf]").forEach(s => s.onchange = () => { const n = s.dataset.gmf; f[n === "loja" && f.tela === "cadastro" ? "lojaCad" : n] = n === "loja" ? s.value : +s.value; re(); });
    qs("[data-gmind]").forEach(b => b.onclick = () => { f.ind = b.dataset.gmind; re(); });
    qs("[data-gmmes]").forEach(g => { const v = () => { f.mes = f.mes === +g.dataset.gmmes ? 0 : +g.dataset.gmmes; re(); }; g.onclick = v; g.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); v(); } }; });
    qs("[data-gmc]").forEach(i => {
      i.oninput = () => anotar(+i.dataset.m, i.dataset.gmc, i.value);
      i.onblur = () => { const v = lerNum(i.dataset.gmc, i.value); i.classList.toggle("gm-inv", Number.isNaN(v)); };
      i.onpaste = e => { // cola uma ou mais colunas copiadas do Excel
        const t = e.clipboardData.getData("text").replace(/\r/g, "").replace(/\n+$/, "");
        if (!/[\n\t]/.test(t)) return;
        e.preventDefault();
        const j0 = CAMPOS.findIndex(x => x[0] === i.dataset.gmc);
        t.split("\n").forEach((lin, dm) => lin.split("\t").forEach((v, dj) => {
          const cp = CAMPOS[j0 + dj], el = cp && c.app.querySelector(`[data-gmc="${cp[0]}"][data-m="${+i.dataset.m + dm}"]`);
          if (!el) return;
          const n = lerNum(cp[0], v); el.value = n == null ? "" : Number.isNaN(n) ? v.trim() : fmtCampo(cp[0], n);
          el.classList.toggle("gm-inv", Number.isNaN(n)); anotar(+el.dataset.m, cp[0], el.value);
        }));
      };
    });
    const b = c.app.querySelector("[data-gmsalvar]"); if (b) b.onclick = () => salvar(b);
  }
  window.addEventListener("beforeunload", e => { if (rasc.size) e.preventDefault(); });

  const CSS = `
:root{--gm-am:#e3a008}
.abas.a5{display:grid;grid-template-columns:1fr 1fr}.abas.a5 button:last-child{grid-column:1/-1}
@media (min-width:640px){.abas.a5{grid-template-columns:repeat(5,1fr)}.abas.a5 button:last-child{grid-column:auto}}
.gm-top{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
.gm-filtros{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}
.gm-filtros select{font:inherit;font-size:1rem;padding:11px 12px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--ink);text-transform:none;letter-spacing:0;min-width:0;width:100%}
.gm-hero{display:grid;grid-template-columns:auto 1fr;gap:8px 22px;align-items:center}
.gm-pct{display:flex;flex-direction:column;gap:3px;align-items:flex-start}.gm-pct>b{font-family:var(--f-display);font-weight:800;font-size:2.6rem;line-height:1}.gm-pct>span:nth-child(2){font-size:.82rem;color:var(--muted)}
.gm-prog{display:flex;flex-direction:column;gap:8px;min-width:0}
@media (max-width:520px){.gm-hero{grid-template-columns:1fr}}
.gm-ok{--st:var(--good)}.gm-med{--st:var(--gm-am)}.gm-baixo{--st:var(--bad)}.gm-nd{--st:var(--muted)}
.gm-bar{position:relative;height:12px;border-radius:99px;background:var(--track)}
.gm-bar i{position:absolute;inset:0 auto 0 0;border-radius:99px;background:var(--st)}.gm-bar i.pr{opacity:.32}
.gm-bar em{position:absolute;top:-4px;bottom:-4px;width:2px;margin-left:-1px;background:var(--ink)}
.gm-l.ok{background:var(--good)}.gm-l.med{background:var(--gm-am)}.gm-l.baixo{background:var(--bad)}.gm-l.nd{background:var(--muted)}.gm-l.pr{opacity:.32}
.legenda .gm-lm{height:2px;background:var(--ink)}
.gm-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:12px}
.gm-ind{display:flex;flex-direction:column;gap:12px}.gm-ind .pill{text-transform:none;letter-spacing:0}.gm-ind .nota{margin:0}
.gm-big{display:flex;justify-content:space-between;align-items:flex-end;gap:10px}.gm-big b{font-family:var(--f-display);font-weight:800;font-size:1.75rem;line-height:1}.gm-big span{font-size:.8rem;color:var(--muted);text-align:right}
.gm-ind dl{display:grid;grid-template-columns:1fr auto;gap:4px 10px;margin:0;font-size:.84rem}.gm-ind dt{color:var(--muted)}.gm-ind dd{margin:0;font-weight:600;text-align:right}
.gm-seg{align-self:flex-start;flex-wrap:wrap}
.kpis.gm-k{grid-template-columns:repeat(auto-fit,minmax(142px,1fr))}.kpis.gm-k b{font-size:1.12rem;white-space:nowrap}
.gm-ll{display:flex;flex-direction:column;gap:7px;font-size:.84rem}.gm-ll div{display:grid;grid-template-columns:1fr auto auto;gap:10px;align-items:center}.gm-ll small{color:var(--muted)}
.gm-duas{display:grid;grid-template-columns:minmax(0,1fr);gap:18px}
.gm-comp{display:flex;flex-direction:column;gap:12px}.gm-cl{display:grid;grid-template-columns:74px 1fr 72px;gap:10px;align-items:center;font-size:.86rem}.gm-cl b{text-align:right}.gm-cn{font-weight:600}
.gm-svg{width:100%;max-width:720px;height:auto;display:block;margin:0 auto}.gm-svg text{font-size:11px;fill:var(--muted);font-family:var(--f-body)}.gm-svg line{stroke:var(--ink);stroke-width:2;stroke-linecap:round}
.gm-m{cursor:pointer}.gm-m rect{fill:transparent}.gm-m:hover rect,.gm-m.sel rect{fill:var(--track)}.gm-m.sel text{fill:var(--ink);font-weight:700}
.gm-f.ok{fill:var(--good)}.gm-f.med{fill:var(--gm-am)}.gm-f.baixo{fill:var(--bad)}.gm-f.nd{fill:var(--muted)}.gm-f.pr{opacity:.32}
.gm-cad{overflow-x:auto}.gm-cad table{min-width:900px}.gm-cad td,.gm-cad th{padding:4px;border-bottom:0}.gm-cad tbody th{text-align:left;font-size:.86rem}.gm-cad thead th{white-space:normal;vertical-align:bottom}
.gm-cad input[data-gmc^=meta_]{min-width:116px}.gm-cad input{width:100%;min-width:62px;padding:9px 8px;font-size:.88rem;text-align:right;border-radius:8px;font-variant-numeric:tabular-nums}.gm-cad input::placeholder{color:var(--muted);opacity:.65}.gm-cad input.gm-inv{border-color:var(--bad);background:var(--bad-bg)}
.gm-cad .gm-dia{font-weight:600;font-size:.84rem}.gm-cad .gm-av td{color:var(--warn);font-size:.78rem;text-align:left;white-space:normal;padding:0 4px 8px}
@media (max-width:520px){.kpis.gm-k{gap:12px 10px}.kpis.gm-k b{font-size:.92rem}.gm-svg text{font-size:15px}}
@media (max-width:760px){.gm-cad table{min-width:0;display:block}.gm-cad thead{display:none}.gm-cad tbody{display:flex;flex-direction:column}
.gm-cad tr:not([hidden]){display:grid;grid-template-columns:1fr 1fr;gap:4px 10px}.gm-cad tr[data-gmlin]{border-top:1px solid var(--line);padding:12px 0}.gm-cad tbody th{grid-column:1/-1;font-family:var(--f-display);font-size:1.05rem}
.gm-cad td{display:flex;flex-direction:column;gap:3px;text-align:left;padding:2px 0}.gm-cad td::before{content:attr(data-l);font-size:.72rem;color:var(--muted);font-weight:600}.gm-cad .gm-dia{justify-content:flex-start}.gm-cad .gm-av td{grid-column:1/-1}.gm-cad .gm-av td::before{content:none}.gm-cad input{font-size:1rem}}
.gm-salvar{display:flex;align-items:center;gap:14px;flex-wrap:wrap;position:sticky;bottom:0;background:var(--surface);padding:10px 0}.gm-salvar span{font-size:.86rem;color:var(--muted);flex:1;min-width:180px}
`;
  return { verificar, abrir, limpar };
})();
