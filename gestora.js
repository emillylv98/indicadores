/* Visão da gestora: resultado, equipe, variações, oportunidades e ficha individual (aba Análises de quem recebe "gest").
   Os números vêm prontos de gestora.py, só com as lojas do login. Aqui ficam contas simples, frases e simulação.
   G.priv = também vê a Gestão de Metas: descontos, limite, 2025 e registros de acompanhamento só aparecem com ele.
   Realizado, projetado e simulado nunca se misturam: cada bloco diz qual deles mostra. */
window.VisaoGestora = (() => {
  "use strict";
  const CAT = ["Manipulados", "Marca própria", "Revenda", "Vendas para outra loja"], CATm = ["manipulados", "marca própria", "revenda", "vendas para outra loja"];
  const MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const MIN_J = 3, MIN_ORC = 30, MIN_APR = 15, MIN_DIA = 50; // dias úteis, fórmulas com decisão, aprovadas e R$ por dia para comparar
  const CRIT = { v: 5, n: 3 };
  let c = null, G = null, crit = { ...CRIT }, limites = null, regs = null, st = null;
  const inicio = () => ({ esc: null, ult: null, ficha: null, ord: "pct", todos: false, eq: null, sim: 10, volta: 0, ab: {}, vmais: false });
  const largo = matchMedia("(min-width:900px)");
  largo.addEventListener("change", () => { if (c && document.querySelector(".vg")) c.render(); });

  // ----- formatos -----
  const soma = a => a.reduce((t, v) => t + (v || 0), 0), col = ls => [0, 1, 2, 3].map(i => soma(ls.map(x => x[i])));
  const br = (v, n = 0) => v.toLocaleString("pt-BR", { minimumFractionDigits: n, maximumFractionDigits: n });
  const dec = v => v.toLocaleString("pt-BR", { maximumFractionDigits: 2 }), dias = v => br(v, Math.abs(v - Math.round(v)) < .05 ? 0 : 1);
  const rs = v => (Math.round(v) < 0 ? "−" : "") + "R$ " + br(Math.abs(v)), mais = (v, f = rs) => (Math.round(v) > 0 ? "+" : "") + f(v);
  const rc = v => { const a = Math.abs(v); return (Math.round(v) < 0 ? "−" : "") + "R$ " + (a >= 999500 ? br(a / 1e6, 2) + " mi" : a >= 99950 ? br(a / 1e3) + " mil" : a >= 10000 ? br(a / 1e3, 1) + " mil" : br(a)); };
  const rn = v => rc(v).replace("R$ ", ""), rk = v => rs(v).replace("R$ ", ""); // em tabela com "R$" no título
  // o arredondamento nunca muda a faixa: 99,96% não vira 100%, 84,8% não vira 85%
  const pt = (v, n = 0) => { if (v == null) return "–"; const q = 10 ** n, x = v * 100, r = Math.round(x * q) / q; return [85, 100].some(l => x < l && r >= l) ? br(Math.floor(x * 10 + 1e-9) / 10, 1) + "%" : br(x, n) + "%"; };
  const pp = v => { const x = Math.abs(v * 100); return br(x, x < 9.95 ? 1 : 0) + " p.p."; };
  const dm = iso => iso ? iso.slice(8, 10) + "/" + iso.slice(5, 7) : "", mesDe = k => MES[+k.slice(5) - 1], mesAb = k => { const m = mesDe(k); return m[0].toUpperCase() + m.slice(1, 3); };
  const pl = (n, um, varios) => `${br(n)} ${n === 1 ? um : varios}`, lista = l => l.length > 1 ? l.slice(0, -1).join(", ") + " e " + l[l.length - 1] : l[0] || "";
  const esc = s => c.esc(s == null ? "" : s);
  const seta = (v, txt, inv) => `<b class="nw ${(v > 0) !== !!inv ? "up" : "down"}">${v > 0 ? "↑" : "↓"} ${txt}</b>`, igual = u => `<b class="nw muted">= 0${u}</b>`, nada = `<span class="muted">–</span>`;
  const varia = (v, inv) => v == null ? nada : Math.round(Math.abs(v) * 100) === 0 ? igual("%") : seta(v, br(Math.abs(v) * 100) + "%", inv);
  const variaP = (v, inv) => v == null ? nada : Math.abs(v) < .0005 ? igual(" p.p.") : seta(v, pp(v), inv);
  const faixa = v => v == null ? "nd" : v >= 1 ? "ok" : v >= .85 ? "med" : "baixo", FX = { ok: "100% ou mais", med: "85% a 99,99%", baixo: "abaixo de 85%", nd: "sem meta" };
  const periodo = ms => ms.length === 1 ? mesDe(ms[0]) : lista(ms.map(k => mesAb(k).toLowerCase())), media = ms => (ms.length === 1 ? "" : "média de ") + periodo(ms);

  // ----- contas -----
  const loja = s => G.lojas.find(L => L.s === s), chaves = o => Object.keys(o);
  const parte = (x, L) => ({ m: x.m, r: x.r, p: x.r.map(v => L.j ? v / L.j * L.g : 0), dia: x.r.map(v => L.j ? v / L.j : 0), f: L.g > L.j ? (soma(x.m) - soma(x.r)) / (L.g - L.j) : 0, rest: Math.max(0, L.g - L.j), j: L.j });
  function junta(ps) { // cada loja é projetada com os próprios dias úteis e só depois somada
    const [m, r, p, dia] = ["m", "r", "p", "dia"].map(k => col(ps.map(x => x[k]))), M = soma(m), R = soma(r), P = soma(p);
    return { m, r, p, dia, M, R, P, D: soma(dia), pct: M ? P / M : null, real: M ? R / M : null, nec: soma(ps.map(x => x.f)), rest: [...new Set(ps.map(x => x.rest.toFixed(2)))].map(Number).sort((a, b) => a - b), j: ps.length ? Math.min(...ps.map(x => x.j)) : 0 };
  }
  // a venda feita para outra loja está nas duas planilhas; no consolidado conta uma vez só
  const semRep = (t, dup, varias) => varias && dup ? [t[0], t[1], t[2], t[3] - dup] : t;
  const resultado = ls => junta(ls.map(L => parte({ m: L.m, r: semRep(L.r, L.dup, ls.length > 1) }, L)));
  function baseLoja(ls) { // média por dia útil dos últimos meses fechados
    const v = [0, 0, 0, 0]; let ms = null;
    for (const L of ls) {
      const h = L.h.slice(-crit.n), u = soma(h.map(x => x[1])); if (h.length < Math.min(2, crit.n)) return null;
      col(h.map(x => semRep(x[3], x[6], ls.length > 1))).forEach((t, i) => { v[i] += t / u; }); ms = h.map(x => x[0]);
    }
    return { v, t: soma(v), ms };
  }
  // projeção em cada atualização do mês, refeita com a meta e os dias úteis de hoje
  function serieLojas(ls) {
    const M = soma(ls.map(L => soma(L.m))), foto = (L, d) => L.f.filter(x => x[0] === d).pop();
    return [...new Set(ls[0].f.map(x => x[0]))].filter(d => ls.every(L => foto(L, d))).map(d => {
      const q = ls.map(L => { const f = foto(L, d); return { j: f[1], g: L.g, t: soma(semRep(f[2], f[3], ls.length > 1)) }; });
      return { d, q, j: Math.max(...q.map(x => x.j)), p: M ? soma(q.map(x => x.t / x.j * x.g)) / M : null };
    });
  }
  const seriePessoa = x => { const g = Math.max(...x.vs.map(s => loja(s).g)); return x.p.f.map(([d, j, t]) => ({ d, j, q: [{ j, t: soma(t) }], p: x.tot.M ? soma(t) / j * g / x.tot.M : null })); };
  function janela(S) { // ritmo dos últimos 7 dias úteis contra o que vinha antes
    const a = S[S.length - 1], cs = a ? S.filter(x => a.q.every((y, i) => y.j - x.q[i].j >= MIN_J)) : []; if (!cs.length) return null;
    const b = cs.reduce((m, x) => Math.abs(a.j - x.j - 7) < Math.abs(a.j - m.j - 7) ? x : m);
    return { d: b.d, n: a.j - b.j, r: soma(a.q.map((y, i) => (y.t - b.q[i].t) / (y.j - b.q[i].j))), antes: soma(b.q.map(x => x.t / x.j)) };
  }
  const mesesBase = () => G.lojas.map(L => L.h.slice(-crit.n).map(x => x[0])).sort((a, b) => b.length - a.length)[0] || [];
  const metaDia = x => soma(x.vs.map(s => soma(x.p.l[s].m) / loja(s).g));
  // dias úteis em que a venda passou da própria meta diária; só entra atualização de um dia (não mede dia trabalhado)
  function regular(x, de, ate) {
    const f = x.p.f, md = metaDia(x), k = [0, 0]; if (!md) return k;
    f.forEach((y, i) => { if (!i || (de && y[0] < de) || (ate && y[0] >= ate)) return; const u = y[1] - f[i - 1][1]; if (u <= 0 || u > 1.5) return; k[1] += 1; if ((soma(y[2]) - soma(f[i - 1][2])) / u >= md) k[0] += 1; });
    return k;
  }
  function pessoa(p, um) { // um = loja escolhida; tot soma as lojas da pessoa e loc é só a parte da loja
    const ks = chaves(p.l), vs = ks.filter(s => !p.l[s].rep), tot = junta(vs.map(s => parte(p.l[s], loja(s)))), cm = ks.filter(s => soma(p.l[s].m) > 0);
    const S = f => (um ? [um] : ks).map(s => p.l[s] && p.l[s][f]).filter(Boolean), so = f => { const l = S(f); return l.length ? l[0].map((_, i) => f === "nr" && i === 6 ? Math.max(...l.map(x => x[6])) : soma(l.map(x => x[i]))) : null; };
    const ms = mesesBase(), hs = p.h.filter(x => ms.includes(x[0]) && soma(x[3]) > 0), b = hs.length >= Math.min(2, crit.n) ? { v: col(hs.map(x => x[3])).map(t => t / soma(hs.map(x => x[1]))), ms: hs.map(x => x[0]) } : null; if (b) b.t = soma(b.v);
    const ev = b && b.t && tot.j >= MIN_J ? tot.D / b.t - 1 : null, o = so("o"), ab = so("ab"), rec = so("rc"), tk = so("tk"), passou = rec && ab ? rec[0] + rec[2] + ab[0] : 0;
    return {
      p, c: p.c, n: p.n, vs, cm, duas: cm.length > 1, fora: !!p.fora, tot, loc: um ? junta([parte(p.l[um], loja(um))]) : tot, b, ev, nh: hs.length,
      gr: ev == null ? "sem" : ev >= crit.v / 100 ? "sobe" : ev <= -crit.v / 100 ? "cai" : "est", o, conv: o && o[0] >= MIN_ORC ? 1 - o[1] / o[0] : null,
      tk: tk && tk[1] >= MIN_APR ? tk[0] / tk[1] : null, ab, rc: rec, nr: so("nr"), tx: passou >= 20 ? rec[0] / passou : null
    };
  }
  const equipe = ls => G.pes.filter(p => ls.some(L => p.l[L.s] && soma(p.l[L.s].m) > 0)).map(p => pessoa(p, ls.length === 1 ? ls[0].s : null));
  const junto = (ls, f) => { const l = ls.map(L => L[f]); return l.every(Boolean) ? l[0].map((v, i) => typeof v !== "number" ? v : f === "nr" && i === 6 ? Math.max(...l.map(x => x[i])) : soma(l.map(x => x[i]))) : null; };
  const limDe = L => { const x = (limites || []).find(y => y.loja === L.s && +y.ano === +G.ate.slice(0, 4) && +y.mes === +G.ate.slice(5, 7)); return x && x.limite_desconto != null ? +x.limite_desconto / 100 : null; };
  // conversão no último relatório e no de uma semana antes, somando as lojas
  function convSemana(ls) {
    const q = ls.map(L => { const a = L.os[L.os.length - 1], b = a && L.os.filter(z => (new Date(a[0]) - new Date(z[0])) / 864e5 >= 7).pop(); return b && [a, b]; });
    return q.length && q.every(Boolean) ? [0, 1].map(i => 1 - soma(q.map(x => x[i][2])) / soma(q.map(x => x[i][1]))) : null;
  }

  // ----- variações: só o que passa do critério, sempre com número e período -----
  function variacoes(ps) {
    const out = [];
    for (const x of ps) {
      const its = [], cv = x.p.cv, ft = x.p.fat, e = (ft && ft.e) || {}, vale = v => v ? `, cerca de ${rs(Math.abs(v))} por dia útil.` : ".";
      if (x.b && x.ev != null) {
        const d = x.tot.D - x.b.t;
        if (Math.abs(x.ev) >= crit.v / 100 && Math.abs(d) >= MIN_DIA) {
          const cs = x.tot.dia.map((v, i) => ({ i, v: v - x.b.v[i] })).filter(y => y.v * d > 0).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)), k = cs[0];
          const resp = Math.abs(k.v) >= Math.abs(d) * .6 || cs.length < 2 ? `${d < 0 ? "A redução" : "O aumento"} em ${CATm[k.i]} corresponde a ${rs(Math.abs(k.v))} por dia.` : `${CAT[k.i]} e ${CATm[cs[1].i]} somam ${rs(Math.abs(k.v + cs[1].v))} por dia.`;
          its.push({ k: "ritmo", v: d, big: `${mais(d)} por dia`, t: `Contra a própria ${media(x.b.ms)}. ${resp}` });
        }
      }
      if (cv && cv.ac != null && Math.abs(cv.c - cv.ac) >= .03) its.push({ k: "conv", v: e.c || (cv.c - cv.ac) * 1000, big: `${cv.c > cv.ac ? "+" : "−"}${pp(cv.c - cv.ac)}`, t: `De ${pt(cv.ac, 1)} para ${pt(cv.c, 1)} desde ${dm(cv.ad)}${vale(e.c)}` });
      if (ft && ft.t && Math.abs(ft.t[1] / ft.t[0] - 1) >= .07) its.push({ k: "tk", v: ft.t[1] > ft.t[0] ? Math.abs(e.t) : -Math.abs(e.t), big: `${mais(ft.t[1] - ft.t[0])} por fórmula`, t: `De ${rs(ft.t[0])} para ${rs(ft.t[1])} desde ${dm(ft.ad)}${vale(e.t)}` });
      if (ft && ft.v && (ft.v[1] <= ft.v[0] * .85 || ft.v[1] >= ft.v[0] * 1.15)) its.push({ k: "vol", v: e.v || (ft.v[1] - ft.v[0]) * 100, big: `${ft.v[1] > ft.v[0] ? "+" : "−"}${br(Math.abs(ft.v[1] - ft.v[0]), 1)} fórmulas por dia`, t: `De ${br(ft.v[0], 1)} para ${br(ft.v[1], 1)} desde ${dm(ft.ad)}${vale(e.v)}` });
      its.forEach(y => out.push({ ...y, x }));
    }
    return out.sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
  }
  function daLoja(ls, R, b) { // leitura da loja em frases curtas
    const l = [], q = convSemana(ls), nome = ls.length > 1 ? `As ${ls.length} lojas juntas projetam` : "A loja projeta";
    if (b && R.j >= MIN_J && R.M) {
      const v = R.D / b.t - 1, contra = R.pct < 1 ? v >= .005 : v <= -.005;
      l.push(`${nome} ${pt(R.pct, 1)} da meta, ${contra ? "apesar do" : "com"} faturamento diário ${Math.abs(v) < .005 ? "igual" : `${br(Math.abs(v) * 100)}% ${v > 0 ? "superior" : "inferior"}`} à ${b.ms.length > 1 ? media(b.ms) : "média de " + periodo(b.ms)}.`);
      const k = R.dia.map((x, i) => ({ i, v: x - b.v[i] })).sort((x, y) => Math.abs(y.v) - Math.abs(x.v))[0];
      if (Math.abs(k.v) >= Math.max(MIN_DIA, b.t * .01)) l.push(`${CAT[k.i]} foi a categoria que mais mudou: ${mais(k.v)} por dia útil.`);
    }
    if (q && Math.abs(q[0] - q[1]) >= .01) l.push(`A conversão ${q[0] > q[1] ? "subiu" : "caiu"} ${pp(q[0] - q[1])} em uma semana e está em ${pt(q[0], 1)}.`);
    if (ls.length === 1 && ls[0].de && ls[0].da) { const a = ls[0].de[0] / ls[0].de[1], z = ls[0].da[0] / ls[0].da[1]; if (Math.abs(a - z) >= .01) l.push(`O desconto está em ${pt(a, 1)} do valor cheio, ${pp(a - z)} ${a < z ? "abaixo" : "acima"} do mês anterior.`); }
    return l;
  }

  // ----- peças de tela -----
  const chip = (t, k) => `<span class="vg-c ${k}">${t}</span>`, REAL = chip("Realizado", "r"), PROJ = chip("Projetado", "p"), SIMU = chip("Simulado", "s");
  const det = (id, cl, sum, corpo, ab) => `<details class="${cl}" data-vgb="${esc(id)}"${(id in st.ab ? st.ab[id] : ab) ? " open" : ""}><summary>${sum}</summary>${corpo}</details>`;
  const bloco = (id, titulo, resumo, corpo, fechado) => det(id, `card vg-b vg-${id}`, `<h2>${titulo}</h2><span class="vg-rs">${resumo || ""}</span>`, `<div class="vg-in">${corpo}</div>`, largo.matches ? fechado !== 2 : !fechado);
  const mais_ = (id, sum, corpo, ab) => det(id, "vg-cr", sum, corpo, ab);
  const kpi = (r, v, s) => `<div><span>${r}</span><b class="num">${v}</b>${s ? `<small>${s}</small>` : ""}</div>`;
  const nota = t => `<p class="vg-n">${t}</p>`, vazio = t => `<p class="vg-nd">${t}</p>`;
  const linhas = l => `<div class="vg-li">${l.filter(Boolean).map(([t, v, s, k]) => `<div class="${k || ""}"><span><b>${t}</b>${s ? `<small>${s}</small>` : ""}</span><b class="num v">${v}</b></div>`).join("")}</div>`;
  const tabela = (cab, lin, cl) => `<div class="tbl-wrap"><table class="${cl || "vg-th"}"><thead><tr>${cab.map(x => `<th>${x}</th>`).join("")}</tr></thead><tbody>${lin.map(x => x.length === 1 ? `<tr class="g"><th colspan="${cab.length}">${x[0]}</th></tr>` : `<tr>${x.map(y => `<td>${y}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  // barra da meta: realizado cheio, projetado claro, marca nos 100%
  const barra = (real, proj, cl) => { const mx = Math.max(1, (proj || 0) * 1.02), w = v => Math.min(100, Math.max(0, (v || 0) / mx * 100)).toFixed(1); return `<div class="vg-bar ${cl || ""}" role="img" aria-label="Realizado ${pt(real)}, projetado ${pt(proj)} da meta"><i class="p" style="width:${w(proj)}%"></i><i class="r" style="width:${w(real)}%"></i><u style="left:${w(1)}%"></u></div>`; };
  function linha(pts, o) { // pts: [{x: 0 a 1, v, r: rótulo do eixo, tip}]
    if (pts.length < 2) return vazio("Aparece a partir da segunda atualização.");
    const vs = pts.map(p => p.v).concat(o.ref != null ? [o.ref] : []), a = Math.min(...vs), z = Math.max(...vs), f = (z - a) * .16 || Math.abs(z) * .05 || 1, u = pts[pts.length - 1], w = pts[pts.length - 2];
    // o número do último ponto fica em cima; se a linha chega por ali, vai para baixo e o gráfico ganha espaço
    const cai = (w.v - u.v) * Math.min(1, .16 / (u.x - w.x || 1)) > (z - a) * .06, fb = cai ? f * 2.6 : f, y = v => (1 - (v - a + fb) / (z - a + f + fb)) * 100;
    const sob = o.ref != null && Math.abs(y(o.ref) - y(pts[0].v)) < 16 && y(pts[0].v) <= y(o.ref);
    return `<div class="vg-lc" role="img" aria-label="${esc(o.nome)}: ${esc(pts[0].tip)}; ${esc(u.tip)}"><div class="vg-pl"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${o.ref != null ? `<line x1="0" x2="100" y1="${y(o.ref).toFixed(2)}" y2="${y(o.ref).toFixed(2)}"/>` : ""}<polyline points="${pts.map(p => (p.x * 100).toFixed(2) + "," + y(p.v).toFixed(2)).join(" ")}"/></svg>${o.ref != null ? `<em class="${sob ? "b" : ""}" style="top:${y(o.ref).toFixed(1)}%">${o.refT}</em>` : ""}${pts.map(p => `<i class="${p === u ? "u" : ""}" style="left:${(p.x * 100).toFixed(2)}%;top:${y(p.v).toFixed(1)}%" data-tip="${esc(p.tip)}"></i>`).join("")}<b class="${cai || y(u.v) < 34 ? "b" : ""}" style="top:${y(u.v).toFixed(1)}%">${o.f(u.v)}</b></div><div class="vg-ax"><span>${pts[0].r}</span><span>${u.r}</span></div></div>`;
  }
  const porData = (S, v, f, r) => { const a = S[0], z = S[S.length - 1]; return S.map(x => ({ x: z.j > a.j ? (x.j - a.j) / (z.j - a.j) : 0, v: v(x), r: dm(x.d), tip: `${dm(x.d)}: ${f(v(x))}${r ? r(x) : ""}` })); };
  function colunas(ms) { // [{k: mês, v, m: meta, at: mês em andamento, t: rótulo, tip}]
    const mx = Math.max(...ms.map(x => Math.max(x.v, x.m || 0))) * 1.04 || 1, h = v => (v / mx * 100).toFixed(1);
    return `<div class="vg-cols${ms.length > 6 ? " mt" : ""}" style="--n:${ms.length}">${ms.map(x => `<div data-tip="${esc(x.tip)}" class="${x.at ? "at" : ""} ${x.m && x.v >= x.m ? "sim" : ""}"><span class="pl"><i style="height:${h(x.v)}%"></i>${x.m ? `<u style="bottom:${h(x.m)}%"></u>` : ""}${x.t ? `<b style="bottom:${h(Math.max(x.v, x.m || 0))}%">${x.t}</b>` : ""}</span><small>${mesAb(x.k)}</small></div>`).join("")}</div>`;
  }
  const categorias = (R, b) => `<div class="vg-cats">${[0, 1, 2, 3].filter(i => R.m[i] || R.r[i]).map(i => {
    const m = R.m[i], p = R.p[i], q = m ? p / m : null;
    return `<div><div class="t"><b>${CAT[i]}</b><span class="pill ${faixa(q)}">${m ? pt(q) + " projetado" : "sem meta"}</span></div>${m ? barra(R.r[i] / m, q) : ""}<dl>${m ? `<div><dt>Meta</dt><dd>${rc(m)}</dd></div>` : ""}<div><dt>Realizado</dt><dd>${rc(R.r[i])}</dd></div><div><dt>Projeção</dt><dd>${rc(p)}</dd></div>${m ? `<div><dt>Diferença</dt><dd class="${p >= m ? "up" : "down"}">${mais(p - m, rc)}</dd></div>` : ""}<div><dt>Evolução</dt><dd>${varia(b && b.v[i] >= 1 ? R.dia[i] / b.v[i] - 1 : null)}</dd></div></dl></div>`;
  }).join("")}</div>`;
  // números que valem para a loja e para a pessoa
  const ritmo = (R, b, f, w) => { const inc = R.D ? R.nec / R.D - 1 : 0, r = R.rest; return [
    kpi("Média por dia útil", f(R.D), b ? `${varia(R.D / b.t - 1)} sobre a ${b.ms.length > 1 ? media(b.ms) : "média de " + periodo(b.ms)}` : "sem histórico suficiente"),
    r[r.length - 1] === 0 ? kpi("Mês encerrado", "0", "dias úteis restantes") : R.R >= R.M ? kpi("Média necessária", rs(0), "meta já vendida") : kpi("Média necessária", f(R.nec), inc >= .005 ? `<b class="down">+${br(inc * 100)}%</b> sobre a média atual` : "o ritmo atual alcança a meta"),
    kpi("Dias úteis restantes", r.length > 1 ? `${dec(r[0])} a ${dec(r[r.length - 1])}` : dec(r[0] || 0), r.length > 1 ? "conforme a loja" : ""),
    w ? kpi(`Últimos ${dias(w.n)} dias úteis`, f(w.r), `por dia, ${varia(w.r / w.antes - 1)} sobre o início do mês`) : ""].join(""); };
  const desde = (S, n) => { const u = S[S.length - 1], a = S[S.length - 2]; return a && u.p != null ? kpi(`Projeção desde ${dm(a.d)}`, variaP(u.p - a.p), `era ${pt(a.p, n)}`) : ""; };
  const destaque = (R, f, n) => { const d = R.P - R.M; return `<div class="vg-hero"><div class="vg-h1"><b class="num">${pt(R.pct, n)}</b><span>da meta, no ritmo atual<span class="pill ${faixa(R.pct)}">${FX[faixa(R.pct)]}</span></span></div>${barra(R.real, R.pct, "g")}
      <div class="vg-2"><div>${REAL}<b class="num">${f(R.R)}</b><small>${pt(R.real, n)} da meta</small></div><div>${PROJ}<b class="num">${f(R.P)}</b><small class="${d >= 0 ? "up" : "down"}">${f(Math.abs(d))} ${d >= 0 ? "acima" : "abaixo"} da meta</small></div></div></div>`; };

  // ----- 1. resultado -----
  function secResultado(ls, R, b, S) {
    const varias = ls.length > 1, dup = soma(ls.map(L => L.dup));
    const corpo = `${destaque(R, rc, 1)}<div class="vg-k">${kpi("Meta do mês", rc(R.M))}${ritmo(R, b, rc, janela(S))}${desde(S, 1)}</div>
      <div class="vg-g${varias ? "" : " w"}"><h3>Projeção ao longo do mês</h3>${linha(porData(S, x => x.p, v => pt(v, 1)), { nome: "Projeção da meta", ref: 1, refT: "100%", f: v => pt(v, 1) })}</div>
      ${varias ? `<div class="vg-g"><h3>Cada loja</h3><div class="vg-lj">${ls.map(L => { const x = resultado([L]), y = baseLoja([L]); return `<button data-vges="${L.s}" data-loja="${L.s}"><span class="n"><i></i>${esc(L.n)}</span><b class="num">${pt(x.pct, 1)}</b>${barra(x.real, x.pct)}<small class="num">${rc(x.R)} de ${rc(x.M)}</small><small>por dia ${y ? varia(x.D / y.t - 1) : "–"}</small></button>`; }).join("")}</div></div>` : ""}
      ${dup < 1 ? "" : nota(varias ? `Já descontados ${rs(dup)} de vendas que aparecem em duas planilhas (vendedor de uma loja que vendeu para outra).` : `Inclui ${rs(dup)} de vendas feitas para outra loja, que também aparecem nela.`)}`;
    return bloco("res", varias ? "Resultado consolidado" : "Resultado da loja", varias ? `${ls.length} lojas somadas` : esc(ls[0].n), corpo);
  }

  // ----- 2. equipe -----
  const GM = [["ok", "100% ou mais"], ["med", "85% a 99,99%"], ["baixo", "Abaixo de 85%"]], GE = [["sobe", "Evoluindo"], ["est", "Estáveis"], ["cai", "Em queda"], ["sem", "Sem histórico"]];
  function secEquipe(ps, varias) {
    const nomes = (k, l) => { const evo = GE.some(x => x[0] === k), o = [...l].sort((x, y) => evo ? (k === "cai" ? x.ev - y.ev : (y.ev || 0) - (x.ev || 0)) || y.nh - x.nh : y.loc.pct - x.loc.pct);
      return `<div class="vg-ls">${o.map(x => `<button data-vgf="${esc(x.c)}"><span>${esc(x.n)}${x.duas ? ` <small>${x.cm.length} lojas</small>` : x.fora ? " <small>só esta loja</small>" : ""}</span><span class="num">${!evo ? `${pt(x.loc.pct)} · ${mais(x.loc.P - x.loc.M, rc)}` : x.ev == null ? `${pl(x.nh, "mês", "meses")} de venda` : `${rs(x.tot.D)} por dia ${varia(x.ev)}`}</span></button>`).join("") || vazio("Ninguém neste grupo.")}</div>`; };
    const grupo = (gs, de) => { const l = gs.map(([k, t]) => [k, t, ps.filter(x => de(x) === k)]), ab = l.find(x => x[0] === st.eq);
      return `<div class="vg-st" aria-hidden="true">${l.map(([k, , p]) => p.length ? `<i class="${k}" style="flex:${p.length}"></i>` : "").join("")}</div><div class="vg-ts t${gs.length}">${l.map(([k, t, p]) => `<button class="${k}" data-vgeq="${k}" aria-expanded="${st.eq === k}"><b class="num">${p.length}</b><span>${t}</span></button>`).join("")}</div>${ab ? nomes(ab[0], ab[2]) : ""}`; };
    const op = (l, at) => l.map(([v, n]) => `<option value="${v}"${v === at ? " selected" : ""}>${n}</option>`).join(""), oq = crit.n === 1 ? "o mês anterior" : `a média de ${crit.n} meses`;
    const corpo = `<div class="vg-o3"><div><h3>Projeção contra a meta</h3>${grupo(GM, x => faixa(x.loc.pct))}</div><div><h3>Evolução contra o próprio histórico</h3>${grupo(GE, x => x.gr)}</div></div>
      ${mais_("crit", `Critério: ${crit.v}% a mais ou a menos que ${oq}`, `<div class="vg-sel"><label>Diferença mínima por dia útil<select id="vg-cv">${op([[3, "3%"], [5, "5%"], [10, "10%"], [15, "15%"]], crit.v)}</select></label><label>Comparar com<select id="vg-cn">${op([[1, "Mês anterior"], [3, "Média de 3 meses"], [6, "Média de 6 meses"]], crit.n)}</select></label></div>${nota(`Compara a venda por dia útil da pessoa com a dela mesma. Sem histórico: menos de ${crit.n === 1 ? "1 mês" : "2 meses"} de venda no período.${varias ? "" : G.lojas.length > 1 ? " Quem atende em duas lojas é comparado pela soma delas." : ps.some(x => x.fora) ? " Quem também atende em outra loja entra só com os números desta." : ""}`)}`)}`;
    return bloco("eq", "Desempenho da equipe", `${pl(ps.length, "vendedor", "vendedores")} com meta`, corpo);
  }

  // ----- 3. variações -----
  const KV = [["ritmo", "Venda por dia útil"], ["vol", "Fórmulas com decisão por dia útil"], ["conv", "Conversão de orçamentos"], ["tk", "Ticket médio por fórmula aprovada"]];
  function secVariacoes(ls, R, b, ps) { // a maior de cada tipo; o botão abre todas
    const V = variacoes(ps), L = daLoja(ls, R, b);
    const item = x => `<button data-vgf="${esc(x.x.c)}"><span class="h"><b>${esc(x.x.n)}</b><b class="num ${x.v < 0 ? "down" : "up"}">${x.big}</b></span><span>${x.t}</span></button>`;
    const lado = (t, l) => `<div><h3>${t}</h3>${KV.map(([k, n]) => { const q = l.filter(x => x.k === k); return q.length ? `<div class="k ${k}"><small>${n}${!st.vmais && q.length > 1 ? ` (maior de ${q.length})` : ""}</small>${(st.vmais ? q : q.slice(0, 1)).map(item).join("")}</div>` : ""; }).join("") || vazio("Nada acima do critério.")}</div>`;
    const D = V.filter(x => x.v < 0), A = V.filter(x => x.v > 0), tipos = l => new Set(l.map(x => x.k)).size;
    const corpo = `${L.length ? `<ul class="vg-fr">${L.map(t => `<li>${t}</li>`).join("")}</ul>` : ""}<div class="vg-v2${st.vmais ? " tudo" : ""}">${lado("Maiores reduções", D)}${lado("Maiores aumentos", A)}</div>
      ${V.length > tipos(D) + tipos(A) ? `<button class="vg-mais" data-vgvm>${st.vmais ? "Mostrar só a maior de cada tipo" : `Ver todas as ${V.length}`}</button>` : ""}${nota(`Critério: venda por dia ${crit.v}%, fórmulas 15%, conversão 3 p.p. e ticket médio 7%.<span class="cerca"> Os valores com "cerca de" são estimativas com o resto igual.</span>`)}`;
    return bloco("var", "Principais variações", `${pl(D.length, "redução", "reduções")} e ${pl(A.length, "aumento", "aumentos")} acima do critério`, corpo);
  }

  // ----- 4. oportunidades -----
  function secOportunidades(ls, R) {
    const ab = junto(ls, "ab"), rec = junto(ls, "rc"), nr = junto(ls, "nr"), de = junto(ls, "de"), passou = rec && ab ? rec[0] + rec[2] + ab[0] : 0, g = ab ? ab[3] * st.sim / 100 : 0;
    const exc = ls.map(L => { const l = limDe(L); return L.de && l != null ? Math.max(0, L.de[0] - L.de[1] * l) : null; }).filter(x => x != null), ate = dm(ls.map(L => L.rcd).filter(Boolean).sort()[0]), falta = ls.length - exc.length;
    // relatório que não veio na última atualização: o número é o de quando ele chegou
    const at = f => { const u = G.lojas.map(L => f(L)).filter(Boolean).sort().pop(), v = ls.filter(L => f(L) && (new Date(u) - new Date(f(L))) / 864e5 > 1); return [...new Set(v.map(f))].map(d => `${lista(v.filter(L => f(L) === d).map(L => esc(L.n)))} até ${dm(d)}`).join("; "); }, vo = at(L => L.os.length && L.os[L.os.length - 1][0]), vn = at(L => L.nrd);
    const velho = !vo && !vn ? "" : vo === vn ? `Rejeitados e não recebidas: ${vo}. ` : `${vo ? `Rejeitados: ${vo}. ` : ""}${vn ? `Não recebidas: ${vn}. ` : ""}`;
    const corpo = `<div class="vg-o3"><div><h3>Orçamentos rejeitados</h3>${linhas([
      ab ? ["Em aberto, recentes", rc(ab[3]), `${pl(ab[2], "orçamento", "orçamentos")} dos últimos ${G.curto} dias`] : ["Em aberto", "–", "sem relatório de rejeitados"],
      ab && ["Em aberto no mês", rc(ab[1]), `${pl(ab[0], "orçamento", "orçamentos")}, já com os recentes`, "sub"],
      rec ? ["Recuperado e pago", rc(rec[1]), `${pl(rec[0], "venda confirmada", "vendas confirmadas")} no caixa até ${ate}`] : ["Recuperado e pago", "–", "falta o relatório do caixa"],
      passou ? ["Taxa de recuperação", pt(rec[0] / passou, 1), `dos ${br(passou)} orçamentos que passaram pela lista no mês`, "sub"] : null])}
      ${ab && ab[3] && R.M ? `<div class="vg-sm"><div class="h">${SIMU}<span>Se parte dos recentes virar venda, além do ritmo atual</span></div><div class="vg-sg" role="group" aria-label="Percentual da simulação">${[5, 10, 15, 20].map(v => `<button data-vgs="${v}" aria-pressed="${v === st.sim}">${v}%</button>`).join("")}</div><p><b class="num">${mais(g, rc)}</b><span>a projeção iria de ${pt(R.pct, 1)} para ${pt((R.P + g) / R.M, 1)} da meta</span></p></div>` : ""}</div>
      <div>${G.priv ? `<h3>Descontos</h3>${linhas([de ? ["Concedido no mês", rc(de[0]), `${pt(de[0] / de[1], 1)} do valor cheio das vendas com desconto`] : ["Concedido no mês", "–", "falta o relatório de descontos"],
      de && (exc.length ? ["Acima do limite", rc(soma(exc)), ls.length === 1 ? `limite de ${pt(limDe(ls[0]), 1)}` : `${exc.filter(x => x > 0).length} de ${pl(exc.length, "loja", "lojas")} com limite cadastrado${falta ? `; ${falta} sem limite` : ""}`, "sub"] : ["Acima do limite", "–", "sem limite cadastrado em Gestão de Metas", "sub"])])}` : ""}
      <h3>Vendas não recebidas</h3>${linhas(nr ? [["Total pendente", rc(nr[1]), `${pl(nr[0], "venda", "vendas")}, sem cortesias e RRS`], ["Há mais de 7 dias", rc(nr[3]), pl(nr[2], "venda", "vendas"), "sub"], ["Há mais de 30 dias", rc(nr[5]), `${pl(nr[4], "venda", "vendas")}, já na linha acima`, "sub"]] : [["Total pendente", "–", "sem relatório de não recebidas"]])}</div></div>
      ${nota(`${velho}Os ${G.priv ? "três" : "dois"} grupos não se somam. A venda não recebida já está no faturamento${G.priv ? ", e desconto acima do limite não é receita garantida" : ""}.`)}`;
    return bloco("op", "Oportunidades financeiras", ab ? `${rc(ab[3])} em aberto, recentes` : "", corpo, 1);
  }

  // ----- 6. comparativo -----
  const ORD = [["pct", "% projetado", x => x.loc.pct], ["fat", "Faturamento", x => x.loc.R, x => `${rc(x.loc.R)} realizado`], ["def", "Déficit projetado", x => x.loc.P < x.loc.M ? x.loc.M - x.loc.P : null, x => `${rc(x.loc.P - x.loc.M)} para a meta`],
    ["exc", "Contribuição acima da meta", x => x.loc.P > x.loc.M ? x.loc.P - x.loc.M : null, x => `${mais(x.loc.P - x.loc.M, rc)} acima da meta`], ["evo", "Evolução individual", x => x.ev], ["que", "Queda individual", x => x.ev == null ? null : -x.ev],
    ["rej", "Maior rejeição", x => x.conv == null ? null : 1 - x.conv, x => `${pt(1 - x.conv, 1)} de rejeição`], ["con", "Menor conversão", x => x.conv == null ? null : -x.conv, x => `${pt(x.conv, 1)} de conversão`], ["tk", "Ticket médio", x => x.tk, x => `${rs(x.tk)} por fórmula`],
    ["abe", "Valor em aberto", x => x.ab && x.ab[1], x => `${rc(x.ab[1])} em aberto`], ["pen", "Vendas não recebidas", x => x.nr && x.nr[1], x => `${rc(x.nr[1])} não recebido`]];
  function ordenar(ps) { const f = ORD.find(x => x[0] === st.ord)[2]; return [...ps].sort((a, b) => { const x = f(a), y = f(b); return x == null || y == null ? (x == null) - (y == null) || a.n.localeCompare(b.n, "pt-BR") : y - x || a.n.localeCompare(b.n, "pt-BR"); }); }
  function secComparativo(ps, ls) {
    const o = ORD.find(x => x[0] === st.ord), l = ordenar(ps), n = st.todos ? l.length : 8, uma = ls.length === 1, dif = x => `<span class="${x.loc.P >= x.loc.M ? "up" : "down"}">${mais(x.loc.P - x.loc.M, rc)}</span>`, tag = x => x.duas || x.fora ? `<small class="vg-dl">${uma ? "só esta loja" : x.cm.length + " lojas"}</small>` : "", v = (x, f) => x == null ? "–" : f(x);
    const dois = ps.some(x => x.fora) ? `. "Só esta loja": também atende em outra.` : ps.some(x => x.duas) ? uma ? `, somando as lojas dela. "Só esta loja": também atende em outra.` : ". Quem atende em duas lojas aparece com os valores somados." : ".";
    const tab = () => tabela(["Vendedor", "Projetado", "Realizado", "Diferença", "Por dia", "Evolução", "Conversão", "Ticket médio", "Em aberto", "Não recebido", ""], l.map(x => [`<b>${esc(x.n)}</b>${tag(x)}`, `<span class="pill ${faixa(x.loc.pct)}">${pt(x.loc.pct)}</span>`, rc(x.loc.R), dif(x), rs(x.loc.D), varia(x.ev), pt(x.conv, 1), v(x.tk, rs), v(x.ab && x.ab[1], rc), v(x.nr && x.nr[1], rc), `<button class="vg-lk" data-vgf="${esc(x.c)}">Ver ficha</button>`]), "vg-tb");
    const cartao = x => det("c:" + x.c, "vg-cd", `<b class="n">${esc(x.n)}${tag(x)}</b><span class="pill ${faixa(x.loc.pct)}">${pt(x.loc.pct)}</span><span class="m num">${rs(x.loc.D)}/dia ${varia(x.ev)}</span>${o[3] ? `<span class="o num">${o[2](x) == null ? "–" : o[3](x)}</span>` : ""}`,
      `<dl>${[["Realizado", rc(x.loc.R)], ["Diferença", dif(x)], ["Conversão", pt(x.conv, 1)], ["Ticket médio", v(x.tk, rs)], ["Em aberto", v(x.ab && x.ab[1], rc)], ["Não recebido", v(x.nr && x.nr[1], rc)]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl><button class="vg-bt" data-vgf="${esc(x.c)}">Ver ficha individual</button>`);
    const corpo = `<label class="vg-or">Ordenar por<select id="vg-or">${ORD.map(x => `<option value="${x[0]}"${x[0] === st.ord ? " selected" : ""}>${x[1]}</option>`).join("")}</select></label>
      ${largo.matches ? tab() : `<div>${l.slice(0, n).map(cartao).join("")}</div>${l.length > 8 ? `<button class="vg-mais" data-vgtd>${st.todos ? "Mostrar só 8" : `Ver todos os ${l.length}`}</button>` : ""}`}
      ${nota(`${largo.matches ? "Evolução" : "Seta"}: venda por dia útil contra ${crit.n === 1 ? "o mês anterior" : `a média de ${crit.n} meses`} da própria pessoa${dois}`)}`;
    return bloco("cmp", "Comparativo dos vendedores", uma ? esc(ls[0].n) : "lojas somadas", corpo);
  }

  // ----- 7. histórico -----
  function secHistorico(ls, R) {
    const varias = ls.length > 1, at = G.ate.slice(0, 7), aa = `${+at.slice(0, 4) - 1}${at.slice(4)}`, val = x => soma(semRep(x[3], x[6], varias));
    const M = [...new Set(ls.flatMap(L => L.h.map(x => x[0])))].sort().map(k => { const de = ls.filter(L => L.h.some(x => x[0] === k)), q = de.map(L => L.h.find(x => x[0] === k)); return { k, de, v: soma(q.map(val)), m: soma(q.map(x => soma(x[2]))), d: soma(q.map(x => val(x) / x[1])) }; });
    const U = M.filter(x => x.de.length === ls.length).slice(-11), y = M.find(x => x.k === aa), pc = x => x.m ? x.v / x.m : null, bat = U.filter(x => pc(x) >= 1).length, mel = U.length ? U.reduce((a, x) => x.v > a.v ? x : a) : null;
    if (!U.length) return bloco("his", "Evolução histórica", "", vazio("Ainda não há meses fechados."), 1);
    const cs = [...U.map(x => ({ k: x.k, v: x.v, m: x.m, tip: `${mesDe(x.k)} de ${x.k.slice(0, 4)}: ${rs(x.v)}, ${pt(pc(x), 1)} da meta` })), { k: at, v: R.P, m: R.M, at: 1, t: pt(R.pct), tip: `${mesDe(at)}: projeção de ${rs(R.P)}, ${pt(R.pct, 1)} da meta` }];
    const corpo = `${colunas(cs)}<p class="legenda vg-lg"><span><i class="f"></i>alcançou a meta</span><span><i class="c"></i>abaixo da meta</span><span><i class="t"></i>meta</span><span><i class="p"></i>projetado</span></p>
      <div class="vg-k k3">${kpi("Meses na meta", `${bat} de ${U.length}`, `${mesAb(U[0].k).toLowerCase()} a ${mesAb(U[U.length - 1].k).toLowerCase()}`)}${kpi("Maior mês", rc(mel.v), mesDe(mel.k))}${y && y.v ? kpi(`Contra ${mesDe(aa)}/${aa.slice(2, 4)}`, varia(resultado(y.de).P / y.v - 1), `projeção sobre ${rc(y.v)}${y.de.length < ls.length ? `, só ${lista(y.de.map(L => esc(L.n)))}` : ""}`) : ""}</div>
      ${mais_("hist", "Ver mês a mês, em R$", tabela(["Mês", "Meta", "Vendido", "%", "Por dia"], [...U].reverse().map(x => [`${mesAb(x.k)}/${x.k.slice(2, 4)}`, rn(x.m), rn(x.v), `<span class="pill ${faixa(pc(x))}">${pt(pc(x))}</span>`, rn(x.d)])), largo.matches)}`;
    return bloco("his", "Evolução histórica", `${bat} de ${U.length} meses na meta`, corpo, 1);
  }

  // ----- 8. gamificação: o mesmo mês antes e depois do lançamento -----
  function gamificacao(ls, ps) {
    const varias = ls.length > 1, a = ls.map(L => L.f.filter(x => x[0] < G.lanc).pop()), z = ls.map(L => L.f[L.f.length - 1]); if (!a.every(Boolean) || a.some((x, i) => x[1] < MIN_J || z[i][1] - x[1] < MIN_J)) return null;
    const T = f => soma(semRep(f[2], f[3], varias)), d0 = soma(a.map(x => T(x) / x[1])), d1 = soma(a.map((x, i) => (T(z[i]) - T(x)) / (z[i][1] - x[1]))), l = [];
    l.push({ n: "Faturamento por dia útil", s: varias ? `${ls.length} lojas` : "loja toda", a: rc(d0), d: rc(d1), v: varia(d1 / d0 - 1) });
    const med = ps.map(x => { const f = x.p.f, i = f.filter(y => y[0] < G.lanc).pop(), u = f[f.length - 1], md = metaDia(x); return i && md && i[1] >= MIN_J && u[1] - i[1] >= MIN_J ? { a: soma(i[2]) / i[1] >= md, d: (soma(u[2]) - soma(i[2])) / (u[1] - i[1]) >= md } : null; }).filter(Boolean), na = med.filter(x => x.a).length, nd = med.filter(x => x.d).length;
    if (med.length) l.push({ n: "Vendedores no ritmo da meta", s: `de ${med.length} medidos`, a: na, d: nd, v: na === nd ? igual("") : seta(nd - na, Math.abs(nd - na)) });
    const rg = ps.map(x => [regular(x, null, G.lanc), regular(x, G.lanc)]).filter(x => x[0][1] >= 3 && x[1][1] >= 3), r = [0, 1].map(i => soma(rg.map(x => x[i][0])) / (soma(rg.map(x => x[i][1])) || 1));
    if (rg.length >= 3) l.push({ n: "Dias com a meta diária vendida", s: pl(rg.length, "medido", "medidos"), a: pt(r[0]), d: pt(r[1]), v: variaP(r[1] - r[0]) });
    return { l, v: d1 / d0 - 1, d0: lista([...new Set(a.map(x => dm(x[0])))]), d1: dm(z[0][0]), u0: Math.min(...a.map(x => x[1])), u1: Math.min(...a.map((x, i) => z[i][1] - x[1])) };
  }
  function secGame(ls, ps) {
    const g = gamificacao(ls, ps), ab = c.aberturas || [], us = new Set(ab.filter(a => Date.now() - new Date(a.aberto_em) < 7 * 864e5).map(a => a.login)), cm = ps.filter(x => x.p.med.some(m => m.nv)).length, nv = soma(ps.map(x => soma(x.p.med.map(m => m.nv))));
    const os = ls.every(L => L.os.length > 1) ? [L => L.os[0], L => L.os[L.os.length - 1]].map(f => ({ d: lista([...new Set(ls.map(L => dm(f(L)[0])))].sort()), c: 1 - soma(ls.map(L => f(L)[2])) / soma(ls.map(L => f(L)[1])) })) : null, rec = junto(ls, "rc"), nr = junto(ls, "nr");
    const corpo = `${g ? tabela(["Indicador", `Antes<small>até ${g.d0}</small>`, `Depois<small>até ${g.d1}</small>`, "Mudança"], g.l.map(x => [`${x.n}<small>${x.s}</small>`, x.a, x.d, x.v]), "vg-tg d3") : vazio("Faltam atualizações antes ou depois do lançamento para comparar.")}
      <h3>Medido só depois do lançamento</h3>${linhas([(ab.length || G.priv) && ["Abriram o app em 7 dias", ab.length ? `${ps.filter(x => us.has(x.p.lo)).length} de ${ps.length}` : "–", ab.length ? "" : "sem registro de abertura"], ["Com medalha no mês", `${cm} de ${ps.length}`, `${pl(nv, "nível conquistado", "níveis conquistados")}`],
        os && ["Conversão", pt(os[1].c, 1), `era ${pt(os[0].c, 1)} em ${os[0].d}, primeiro relatório por vendedor`], rec && ["Rejeitados recuperados", rc(rec[1]), `${pl(rec[0], "venda confirmada", "vendas confirmadas")} no caixa`], nr && ["Vendas não recebidas", br(nr[0]), "sem relatório igual antes do lançamento"], ["Missões concluídas", "–", "o app ainda não tem missões com prazo"]])}
      ${nota(`Lançamento em ${dm(G.lanc)}.${g ? ` Compara ${dec(g.u0)} dias úteis antes e ${dec(g.u1)} depois, no mesmo mês.` : ""} Mostra o que mudou no período; não prova que o app foi a causa.`)}`;
    return bloco("gam", "Efetividade da gamificação", `antes e depois de ${dm(G.lanc)}`, corpo, 1);
  }

  // ----- 9. detalhados -----
  function secDetalhes(ls) {
    const CN = { pdv: " PDV", web: " WEB" }, div = (a, b) => b ? pt(a / b, 1) : "–", fc = ls.every(L => L.fc), ul = l => l.length ? dm(l[l.length - 1][0]) : "–";
    const quadro = (t, cab, lin, n) => `<div><h3>${t}</h3>${tabela(cab, lin)}${n ? nota(n) : ""}</div>`;
    const corpo = `<div class="vg-dt">${quadro("Fórmulas com decisão no mês", ["", "Total", "Rejeit.", "% nº", "% valor"], ls.flatMap(L => L.o.map(o => [esc(L.n) + (L.o.length > 1 && CN[o.canal] || ""), br(o.efet || 0), br(o.rej || 0), div(o.rej, o.efet), div(o.vRej, o.vEfet)])), fc ? "Totais do Fórmula Certa." : "Com % em valor: totais do Fórmula Certa. Sem ele: soma das semanas da planilha.")}
      ${G.priv ? quadro("Descontos", ["", "Em R$", "%", "Limite", "Mês ant."], ls.map(L => [esc(L.n), L.de ? rn(L.de[0]) : "–", L.de ? div(L.de[0], L.de[1]) : "–", pt(limDe(L), 1), L.da ? div(L.da[0], L.da[1]) : "–"])) : ""}
      ${quadro("Não recebidas por idade, em R$", ["", "Total", "Até 7 dias", "8 a 30", "+ de 30"], ls.map(L => [esc(L.n), ...(L.nr ? [L.nr[1], L.nr[1] - L.nr[3], L.nr[3] - L.nr[5], L.nr[5]].map(rn) : ["–", "–", "–", "–"])]))}
      ${quadro("Até quando vai cada dado", ["", "Vendas", "Orçam.", "Não rec.", G.priv ? "Desc." : "Caixa"], ls.map(L => [esc(L.n), ul(L.f), ul(L.os), dm(L.nrd) || "–", dm(L.rcd) || "–"]))}</div>
      ${nota(`Ainda sem relatório: ${G.priv ? "desconto por vendedor, " : ""}quantidade de vendas por dia, folgas e faltas.`)}`;
    return bloco("det", "Indicadores detalhados", `orçamentos, ${G.priv ? "descontos, " : ""}prazos e datas`, corpo, 1);
  }

  // ----- ficha individual -----
  const TIPO = [["orientacao", "Orientação"], ["treinamento", "Treinamento"], ["reconhecimento", "Reconhecimento"], ["observacao", "Observação"]];
  function fichaTabela(x) {
    const p = x.p, T = x.tot, b = x.b, cv = p.cv, ft = p.fat || {}, l = [], ln = (n, a, h, v) => l.push([n, a, h == null ? "–" : h, v]);
    l.push([`Venda por dia útil, em R$${b ? ` · antes: ${media(b.ms)}` : ""}`]); ln("Total", rk(T.D), b && rk(b.t), varia(x.ev));
    [0, 1, 2, 3].forEach(i => { if (T.m[i] || T.r[i] || (b && b.v[i] >= 1)) ln(CAT[i], rk(T.dia[i]), b && rk(b.v[i]), varia(b && b.v[i] >= 1 ? T.dia[i] / b.v[i] - 1 : null)); });
    // orçamentos: contra o mês anterior quando ele já tem relatório por vendedor; senão, contra o relatório de uma semana antes
    const at = G.ate.slice(0, 7), d = new Date(at + "-15T12:00:00"); d.setMonth(d.getMonth() - 1);
    const ma = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, hm = p.h.find(h => h[0] === ma), oa = p.oa && p.oa[0] >= MIN_ORC && hm ? p.oa : null, apr = oa ? oa[0] - oa[1] : 0;
    const A = oa ? { r: mesDe(ma), v: [oa[0] / hm[1], cv && cv.n / T.j], c: 1 - oa[1] / oa[0], dc: x.conv == null ? null : x.conv - 1 + oa[1] / oa[0], t: oa[2] && apr >= MIN_APR ? oa[2] / apr : null } : cv && cv.ac != null ? { r: `até ${dm(cv.ad)}`, v: ft.v || [null, null], c: cv.ac, dc: cv.c - cv.ac, t: ft.t && ft.t[0] } : { r: "", v: [null, cv && T.j ? cv.n / T.j : null], c: null, dc: null, t: null };
    l.push([`Orçamentos${A.r ? ` · antes: ${A.r}` : cv ? " · sem relatório anterior" : ""}`]);
    ln("Fórmulas por dia", A.v[1] == null ? "–" : br(A.v[1], 1), A.v[0] == null ? null : br(A.v[0], 1), varia(A.v[0] ? A.v[1] / A.v[0] - 1 : null));
    ln("Conversão", pt(x.conv, 1), A.c == null ? null : pt(A.c, 1), variaP(A.dc));
    ln("Rejeição", x.conv == null ? "–" : pt(1 - x.conv, 1), A.c == null ? null : pt(1 - A.c, 1), variaP(A.dc == null ? null : -A.dc, 1));
    ln("Ticket médio", x.tk ? rs(x.tk) : "–", A.t ? rs(A.t) : null, varia(x.tk && A.t ? x.tk / A.t - 1 : null));
    l.push(["Ainda sem período para comparar"]); ln("Valor recuperado", x.rc ? rs(x.rc[1]) : "–", null, nada); if (G.priv) ln("Desconto concedido", "–", null, nada);
    return tabela(["Indicador", "Atual", "Antes", "Variação"], l, "vg-tg") + nota(`Ticket médio: valor por fórmula aprovada.${cv ? "" : ` Conversão e ticket precisam de ${MIN_ORC} fórmulas com decisão.`}${G.priv ? " O relatório de descontos não separa por vendedor." : ""}`);
  }
  function fichaImpactos(x) {
    const T = x.tot, b = x.b, ft = x.p.fat, e = (ft && ft.e) || {}; if (!b) return vazio(`Precisa de pelo menos ${crit.n === 1 ? "1 mês" : "2 meses"} de venda no período de comparação.`);
    const div = l => { const mx = Math.max(...l.map(y => Math.abs(y[1])), 1); return `<div class="vg-dv">${l.map(([n, v]) => `<div><span>${n}</span><span class="tr"><i class="${v < 0 ? "d" : "u"}" style="width:${(Math.abs(v) / mx * 50).toFixed(1)}%"></i></span><b class="num ${v < 0 ? "down" : "up"}">${mais(v)}</b></div>`).join("")}</div>`; };
    const vale = l => l.filter(y => y[1] && Math.abs(y[1]) >= 1).sort((q, z) => Math.abs(z[1]) - Math.abs(q[1])), cs = vale(CAT.map((n, i) => [n, T.dia[i] - b.v[i]])), or = vale([["Quantidade de fórmulas", e.v], ["Conversão", e.c], ["Ticket médio", e.t]]), d = T.D - b.t;
    return `<p class="vg-l">${Math.abs(d) < 1 ? `Vende por dia útil o mesmo que na própria ${media(b.ms)}.` : `Vende <b class="${d < 0 ? "down" : "up"}">${rs(Math.abs(d))} a ${d < 0 ? "menos" : "mais"}</b> por dia útil que na própria ${media(b.ms)}: ${rs(Math.abs(d * T.j))} no mês até aqui.`}</p>${cs.length ? `<h3>Por categoria, em R$ por dia útil</h3>${div(cs)}` : ""}
      ${or.length ? `<h3>Nos orçamentos, desde ${dm(ft.ad)}</h3>${div(or)}${nota("Efeito estimado de cada mudança por dia útil, com o resto igual. Não se soma ao quadro de cima.")}` : ""}`;
  }
  function fichaOperacional(x) {
    const nr = x.nr, cx = x.p.cx, id = nr && nr[0] ? [["Até 7 dias", nr[1] - nr[3], "a"], ["8 a 30 dias", nr[3] - nr[5], "m"], ["Mais de 30 dias", nr[5], "v"]] : null;
    return linhas([x.o ? ["Fórmulas rejeitadas", br(x.o[1]), `${pt(x.o[1] / x.o[0], 1)} das ${br(x.o[0])} com decisão`] : ["Fórmulas rejeitadas", "–", "sem relatório"], x.ab && ["Orçamentos em aberto", rc(x.ab[1]), `${pl(x.ab[0], "orçamento", "orçamentos")}; ${rc(x.ab[3])} dos últimos ${G.curto} dias`],
      x.rc ? ["Recuperações confirmadas", rc(x.rc[1]), `${pl(x.rc[0], "venda paga", "vendas pagas")}${x.tx != null ? `, ${pt(x.tx, 1)} do que passou pela lista` : ""}${x.rc[2] ? `; ${x.rc[2]} sem confirmação` : ""}`] : ["Recuperações confirmadas", "–", "falta o relatório do caixa"],
      nr ? ["Vendas não recebidas", rc(nr[1]), nr[0] ? `${pl(nr[0], "venda", "vendas")}, a mais antiga há ${pl(nr[6], "dia", "dias")}` : "nenhuma no relatório"] : ["Vendas não recebidas", "–", "sem relatório"], cx && ["Regularidade do caixa", `${cx[0]} de ${cx[1]}`, "dias medidos com todas as vendas no caixa"]])
      + (id ? `<h3>Não recebidas por idade</h3><div class="vg-st" aria-hidden="true">${id.map(y => y[1] > .5 ? `<i class="${y[2]}" style="flex:${y[1]}"></i>` : "").join("")}</div><div class="vg-id">${id.map(y => `<span><i class="${y[2]}"></i>${y[0]} <b class="num">${rc(y[1])}</b></span>`).join("")}</div>` : "");
  }
  function fichaMedalhas(x) {
    const p = x.p, T = x.tot, at = G.ate.slice(0, 7), fim = new Date(+at.slice(0, 4), +at.slice(5), 0).getDate(), passo = T.pct >= 1 ? null : [.6, .65, .7, .75, .8, .85, .9, .95, 1].find(v => v > T.pct + .001), md = p.med.filter(m => m.nv < m.max && m.q).sort((q, z) => q.o - z.o), H = {};
    const obj = (t, q, s) => `<div class="vg-ob"><div class="t"><b>${t}</b><span class="num">${q == null ? "–" : pt(q)}</span></div>${q == null ? "" : `<div class="vg-bar s"><i class="r" style="width:${(Math.min(1, q) * 100).toFixed(1)}%"></i></div>`}<small>${s}</small></div>`;
    const neutro = t => (t || "").replace(/\b(a|à) sua (melhor|primeira)/g, "$1 $2"); // o texto da medalha fala com o vendedor
    const med = m => obj(`${esc(m.n)}${m.max > 1 ? ` <small>nível ${m.nv} de ${m.max}</small>` : ""}`, m.p, `${esc(m.q)}. ${esc(neutro(m.falta))}`); p.conq.forEach(q => { (H[q.d.slice(0, 7)] = H[q.d.slice(0, 7)] || []).push(q); });
    return `${passo ? obj(`Projetar ${pt(passo)} da meta`, T.pct / passo, `Está em ${pt(T.pct)}.${x.fora ? "" : " É o próximo objetivo que a pessoa vê."}`) : obj("Vender a meta do mês", Math.min(1, T.real), T.R >= T.M ? "Meta já vendida." : `${rs(T.R)} vendidos, faltam ${rs(T.M - T.R)}.`)}${md.slice(0, 2).map(med).join("")}
      ${md.length > 2 ? mais_("medm", `Ver mais ${md.length - 2} em andamento`, md.slice(2).map(med).join("")) : ""}
      ${mais_("medh", `Histórico de conquistas (${p.conq.length})`, chaves(H).sort().reverse().map(k => `<h3>${mesDe(k)}</h3><div class="vg-cq">${H[k].map(q => `<div><span>${esc(q.n)}${q.nv > 1 ? ` <small>nível ${q.nv}</small>` : ""}</span><small>${dm(q.d)}</small></div>`).join("")}</div>`).join("") || vazio("Nenhuma ainda."))}
      ${nota(`Prazo de todos: ${fim}/${at.slice(5)}, fim do mês. O app ainda não tem missões com prazo próprio.${x.fora ? " O andamento das medalhas soma as lojas da pessoa e não aparece aqui." : ""}`)}`;
  }
  function fichaRegistros(x) {
    if (!regs) return vazio("O registro ainda não está ligado no banco de dados.");
    const f = x.p.f, z = f[f.length - 1], l = regs.filter(r => r.login === x.p.lo).sort((q, y) => y.data.localeCompare(q.data));
    const ad = r => { const i = f.filter(y => y[0] <= r.data).pop(); if (!i || i[1] < MIN_J || z[1] - i[1] < MIN_J) return "Antes e depois: precisa de 3 dias úteis de cada lado."; const q = soma(i[2]) / i[1], v = (soma(z[2]) - soma(i[2])) / (z[1] - i[1]); return `Venda por dia útil: ${rs(q)} antes, ${rs(v)} depois (${varia(v / q - 1)}). Não prova relação.`; };
    return `<div class="vg-cq">${l.map(r => `<div class="r"><span><b>${(TIPO.find(t => t[0] === r.tipo) || ["", r.tipo])[1]}</b> ${esc(r.nota)}</span><small>${dm(r.data)}</small><small class="w">${ad(r)}</small></div>`).join("") || vazio("Nenhum registro.")}</div>
      ${mais_("novo", "Novo registro", `<div class="vg-fm"><label>Tipo<select id="vg-rt">${TIPO.map(([v, n]) => `<option value="${v}">${n}</option>`).join("")}</select></label><label>Data<input id="vg-rd" type="date" value="${G.d}" max="${G.d}"></label><label class="w">Anotação<textarea id="vg-rn" rows="2" maxlength="500"></textarea></label><button class="vg-bt" id="vg-rg">Guardar</button><span id="vg-rm" role="status"></span></div>`)}${nota("Só as gestoras autorizadas veem.")}`;
  }
  function ficha(x) {
    const p = x.p, T = x.tot, S = seriePessoa(x), at = G.ate.slice(0, 7), rg = regular(x), gn = p.med.filter(m => m.nv).length, nr = (regs || []).filter(r => r.login === p.lo).length;
    const resumo = `${destaque(T, rs, 0)}<div class="vg-k">${kpi("Meta do mês", rs(T.M))}${ritmo(T, x.b, rs, janela(S))}${desde(S, 1)}${rg[1] >= 3 ? kpi("Regularidade", `${rg[0]} de ${rg[1]}`, "dias medidos com a meta diária vendida") : ""}</div>
      ${x.duas ? `<div class="vg-g"><h3>Por loja</h3>${linhas(x.vs.map(s => { const y = junta([parte(p.l[s], loja(s))]); return [esc(loja(s).n), pt(y.pct), y.M ? `${rs(y.R)} de ${rs(y.M)}` : `${rs(y.R)}, sem meta`]; }))}${nota("Os outros números da ficha somam as lojas.")}</div>` : ""}`;
    const ms = [...p.h.filter(h => soma(h[2]) > 0).slice(-5).map(h => ({ k: h[0], v: soma(h[3]) / soma(h[2]), m: 1, t: pt(soma(h[3]) / soma(h[2])), tip: `${mesDe(h[0])}: ${rs(soma(h[3]))} de ${rs(soma(h[2]))}` })), { k: at, v: T.pct || 0, m: 1, at: 1, t: pt(T.pct), tip: `${mesDe(at)}: projeção de ${rs(T.P)} para ${rs(T.M)}` }];
    const O = p.os.filter(o => o[1] >= MIN_ORC).map(o => ({ d: o[0], j: new Date(o[0]) / 864e5, c: 1 - o[2] / o[1], n: o[1], t: o[3] && o[1] - o[2] >= MIN_APR ? o[3] / (o[1] - o[2]) : null })), Ot = O.filter(o => o.t);
    const graficos = `<div class="vg-g2"><div><h3>% da meta por mês</h3>${colunas(ms)}<p class="legenda vg-lg"><span><i class="f"></i>alcançou</span><span><i class="c"></i>abaixo</span><span><i class="t"></i>meta</span><span><i class="p"></i>projetado</span></p></div><div><h3>Projeção em ${mesDe(at)}</h3>${linha(porData(S, y => y.p, v => pt(v)), { nome: "Projeção da meta", ref: 1, refT: "100%", f: v => pt(v) })}</div></div>
      ${O.length > 1 ? mais_("graf", "Ver conversão e ticket médio", `<div class="vg-g2"><div><h3>Conversão em cada relatório</h3>${linha(porData(O, y => y.c, v => pt(v, 1), y => ` de ${br(y.n)} fórmulas`), { nome: "Conversão", f: v => pt(v, 1) })}</div>${Ot.length > 1 ? `<div><h3>Ticket médio em cada relatório</h3>${linha(porData(Ot, y => y.t, rs), { nome: "Ticket médio", f: rs })}</div>` : ""}</div>`, largo.matches) : ""}`;
    const l = ordenar(equipe(escopo())), i = l.findIndex(y => y.c === x.c), viz = k => l[(i + k + l.length) % l.length];
    return `<div class="vg-top"><button class="vg-vt" data-vgv>← Voltar</button><h2>${esc(x.n)}</h2><span class="muted">${lista(x.cm.map(s => esc(loja(s).n)))} · vendas até ${dm(G.ate)}</span>${x.fora ? `<span class="muted">Também atende em outra loja, que não entra nestes números.</span>` : ""}</div>
      <div class="vg-gr">${bloco("fa", "Resumo", "", resumo)}${bloco("fb", "Indicadores e histórico", "", fichaTabela(x))}${bloco("fc", "Gráficos", "", graficos)}${bloco("fd", "Categorias", x.b ? `evolução: contra a própria ${media(x.b.ms)}` : "", categorias(T, x.b))}${bloco("fe", "Principais impactos", "", fichaImpactos(x))}${bloco("ff", "Orçamentos e caixa", "", fichaOperacional(x))}${bloco("fg", "Objetivos e medalhas", `${gn} de ${p.med.length} medalhas`, fichaMedalhas(x), 1)}${G.priv ? bloco("fh", "Acompanhamento", nr ? pl(nr, "registro", "registros") : "opcional", fichaRegistros(x), 2) : ""}</div>
      ${l.length > 1 && i >= 0 ? `<div class="vg-nv"><button data-vgf="${esc(viz(-1).c)}">← ${esc(viz(-1).n)}</button><button data-vgf="${esc(viz(1).c)}">${esc(viz(1).n)} →</button></div>` : ""}`;
  }

  // ----- tela -----
  const escopo = () => st.esc === "all" ? G.lojas : [loja(st.esc) || G.lojas[0]];
  function geral(ls) {
    const R = resultado(ls), b = baseLoja(ls), S = serieLojas(ls), ps = equipe(ls);
    return `<div class="vg-gr">${secResultado(ls, R, b, S)}${secEquipe(ps, ls.length > 1)}${secVariacoes(ls, R, b, ps)}${secOportunidades(ls, R)}${bloco("cat", "Desempenho por categoria", [0, 1, 2].filter(i => R.m[i]).map(i => `${CAT[i]} ${pt(R.p[i] / R.m[i])}`).join(" · "), categorias(R, b) + (b ? nota(`Evolução: venda por dia útil contra a ${b.ms.length > 1 ? media(b.ms) : "média de " + periodo(b.ms)}.`) : ""), 1)}${secComparativo(ps, ls)}${secHistorico(ls, R)}${secGame(ls, ps)}${secDetalhes(ls)}</div>`;
  }
  function desenhar() {
    const ls = escopo(), varias = ls.length > 1, L0 = ls.reduce((a, L) => L.j < a.j ? L : a), x = st.ficha && G.pes.find(p => p.c === st.ficha), base = c.sessao.lojas.find(L => L.slug === L0.s) || {};
    const tabs = G.lojas.length > 1 ? `<div class="tabs" role="group" aria-label="Loja">${G.lojas.map(L => `<button class="tab" data-vges="${L.s}" data-loja="${L.s}" aria-pressed="${!varias && L.s === ls[0].s}"><span class="dot"></span>${esc(L.n)}</button>`).join("")}<button class="tab" data-vges="all" aria-pressed="${varias}">Todas as lojas</button></div>` : "";
    c.app.dataset.loja = varias ? "palmas" : ls[0].s;
    const h = c.header({ ...base, loja: varias ? "Todas as lojas" : ls[0].n }, tabs) + `<main class="pad"><div class="inner vg${x ? " fi" : ""}">${c.abas()}${x ? ficha(pessoa(x, null)) : geral(ls)}</div></main>`;
    c.app.innerHTML = h.replace(/R\$ /g, "R$\u00a0").replace(/(\d) (p\.p\.|mil\b|mi\b)/g, "$1\u00a0$2");
    c.ligar(); eventos();
  }
  function eventos() {
    const A = c.app, um = id => document.getElementById(id), on = (s, f) => A.querySelectorAll(s).forEach(b => b.addEventListener("click", () => f(b)));
    const troca = f => { const y = scrollY; f(); c.render(); scrollTo(0, y); }, topo = (f, y = 0) => { f(); c.render(); scrollTo(0, y); };
    on("[data-vges]", b => topo(() => { Object.assign(st, { esc: b.dataset.vges, ficha: null, eq: null, todos: false, vmais: false }); if (st.esc !== "all") { st.ult = st.esc; c.escolher(st.esc); } }));
    on("[data-vgeq]", b => troca(() => { st.eq = st.eq === b.dataset.vgeq ? null : b.dataset.vgeq; })); on("[data-vgs]", b => troca(() => { st.sim = +b.dataset.vgs; }));
    on("[data-vgvm]", () => troca(() => { st.vmais = !st.vmais; })); on("[data-vgtd]", () => troca(() => { st.todos = !st.todos; }));
    on("[data-vgf]", b => { if (!st.ficha) st.volta = scrollY; topo(() => { st.ficha = b.dataset.vgf; }); A.querySelector(".vg-top").scrollIntoView(); }); on("[data-vgv]", () => topo(() => { st.ficha = null; }, st.volta));
    A.querySelectorAll("[data-aba]").forEach(b => b.addEventListener("click", () => { if (st) st.ficha = null; }, true));
    A.querySelectorAll("[data-vgb]>summary").forEach(s => s.addEventListener("click", () => { st.ab[s.parentElement.dataset.vgb] = !s.parentElement.open; }));
    const mu = (id, f) => { const e = um(id); if (e) e.addEventListener("change", () => troca(() => f(e.value))); }, guarda = () => { try { localStorage.setItem("vg-crit", JSON.stringify(crit)); } catch (e) { } };
    mu("vg-or", v => { st.ord = v; }); mu("vg-cv", v => { crit.v = +v; guarda(); }); mu("vg-cn", v => { crit.n = +v; guarda(); });
    if (um("vg-rg")) um("vg-rg").addEventListener("click", () => salvar(troca));
    let tip = um("vg-tip"); if (!tip) { tip = document.createElement("div"); tip.id = "vg-tip"; document.body.appendChild(tip); } tip.hidden = true;
    const mostra = e => { tip.textContent = e.dataset.tip; tip.hidden = false; const r = e.getBoundingClientRect(); tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, r.left + r.width / 2 - tip.offsetWidth / 2)) + "px"; tip.style.top = Math.max(6, r.top - tip.offsetHeight - 6) + "px"; }, some = () => { tip.hidden = true; };
    A.querySelectorAll("[data-tip]").forEach(e => { e.addEventListener("pointerenter", () => mostra(e)); e.addEventListener("click", () => mostra(e)); e.addEventListener("pointerleave", some); });
  }
  addEventListener("scroll", () => { const t = document.getElementById("vg-tip"); if (t) t.hidden = true; }, { passive: true });
  async function salvar(troca) {
    const v = id => document.getElementById(id), r = { login: G.pes.find(x => x.c === st.ficha).lo, data: v("vg-rd").value, tipo: v("vg-rt").value, nota: v("vg-rn").value.trim() }, m = v("vg-rm");
    if (r.nota.length < 3 || !r.data) { m.textContent = "Preencha a data e a anotação."; return; }
    v("vg-rg").disabled = true; const { error } = await c.sb.from("acompanhamentos").insert(r);
    if (error) { m.textContent = "Não foi possível guardar agora."; v("vg-rg").disabled = false; return; }
    troca(() => { regs.push(r); st.ab.novo = false; });
  }
  async function carregar() { // limites e registros: o banco só entrega a quem está em gestao_metas_acesso
    const g = G, q = async (t, s) => { try { const { data, error } = await c.sb.from(t).select(s); return error ? null : data || []; } catch (e) { return null; } };
    const r = await Promise.all([q("metas_lojas", "loja,ano,mes,limite_desconto"), q("acompanhamentos", "login,data,tipo,nota")]);
    if (G !== g) return; [limites, regs] = r; if (document.querySelector(".vg")) { const y = scrollY; c.render(); scrollTo(0, y); }
  }
  // ctx: {sb, app, header, abas, ligar, render, esc, sessao, aberturas, loja (slug escolhido nas outras abas), escolher(slug)}
  function abrir(ctx) {
    const nova = G !== ctx.sessao.gest; c = ctx;
    if (nova) {
      G = ctx.sessao.gest; st = inicio(); limites = regs = null; crit = { ...CRIT }; estilo();
      try { const x = JSON.parse(localStorage.getItem("vg-crit")); if (x && [3, 5, 10, 15].includes(x.v) && [1, 3, 6].includes(x.n)) crit = { v: x.v, n: x.n }; } catch (e) { }
    }
    if (ctx.loja !== st.ult) { st.ult = ctx.loja; st.esc = ctx.loja; st.ficha = null; } // trocou de loja em outra aba
    desenhar(); if (nova && c.sb && G.priv) carregar();
  }
  const limpar = () => { c = G = st = limites = regs = null; const t = document.getElementById("vg-tip"); if (t) t.remove(); };
  function estilo() { if (document.getElementById("vg-css")) return; const s = document.createElement("style"); s.id = "vg-css"; s.textContent = CSS; document.head.appendChild(s); }
  const CSS = `
/* --ac: cor da loja com contraste AA sobre o cartão, no claro e no escuro; --fill: barras; --claro: o que é projetado */
.vg{--ac:#006465;--fill:#00807A;--claro:color-mix(in srgb,var(--fill) 36%,var(--track));--neu:#8b9894;--amb:#c98a10}
[data-loja="teotonio"] .vg{--ac:#1f4fa0;--fill:#2f6fc4}[data-loja="guarai"] .vg{--ac:#a8480c;--fill:#d2601a}[data-loja="lem"] .vg{--ac:#2a5f9e;--fill:#2f6db5}
:root[data-theme="dark"] .vg{--ac:#7fd6c6;--fill:#4db3a2;--neu:#7d8b87;--amb:#e0a83a}:root[data-theme="dark"] [data-loja="teotonio"] .vg{--ac:#9cc6f0;--fill:#5a9fe0}:root[data-theme="dark"] [data-loja="guarai"] .vg{--ac:#f7b36a;--fill:#e0843c}:root[data-theme="dark"] [data-loja="lem"] .vg{--ac:#9dc3ee;--fill:#5b97d8}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .vg{--ac:#7fd6c6;--fill:#4db3a2;--neu:#7d8b87;--amb:#e0a83a}:root:not([data-theme="light"]) [data-loja="teotonio"] .vg{--ac:#9cc6f0;--fill:#5a9fe0}:root:not([data-theme="light"]) [data-loja="guarai"] .vg{--ac:#f7b36a;--fill:#e0843c}:root:not([data-theme="light"]) [data-loja="lem"] .vg{--ac:#9dc3ee;--fill:#5b97d8}}
main .inner.vg{gap:14px}
.vg p,.vg ul,.vg dl{margin:0}.vg .nw{white-space:nowrap}.vg small{font-size:.76rem;color:var(--muted);font-weight:400}.vg small.up{color:var(--good)}.vg small.down{color:var(--bad)}
.vg h3{font-size:.84rem;font-weight:700;color:var(--ink)}
.vg details{font-size:inherit}.vg summary{color:var(--ink);list-style:none}.vg summary::-webkit-details-marker{display:none}
.vg label{font-size:.8rem;letter-spacing:0;text-transform:none;gap:4px;font-weight:500;min-width:0}
.vg select,.vg input,.vg textarea{font:inherit;font-size:1rem;width:100%;min-width:0;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--ink);box-sizing:border-box}.vg textarea{-webkit-user-select:text;user-select:text;resize:vertical}
.vg-gr{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;align-items:start}
.vg-b>summary{display:grid;grid-template-columns:minmax(0,1fr) 12px;align-items:center;gap:2px 12px;padding:0;font-weight:400}.vg-b>summary h2{font-size:1.12rem}.vg-rs{grid-column:1;grid-row:2;font-size:.82rem;color:var(--muted)}.vg-rs:empty{display:none}.vg-b>summary::after{grid-column:2;grid-row:1/3}
.vg-b>summary::after,.vg-cd>summary::after,.vg-cr>summary::after{content:"";flex:none;width:7px;height:7px;border:solid var(--muted);border-width:0 2px 2px 0;transform:rotate(45deg) translate(-2px,-2px)}.vg details[open]>summary::after{transform:rotate(-135deg) translate(-2px,-2px)}
.vg-in{display:flex;flex-direction:column;gap:14px;margin-top:14px}.vg-g{display:flex;flex-direction:column;gap:8px;min-width:0}
.vg-n{font-size:.78rem;line-height:1.45;color:var(--muted)}.vg-n:empty{display:none}.vg-nd{font-size:.86rem;color:var(--muted)}.vg-l{font-size:.92rem}
.vg-hero{display:flex;flex-direction:column;gap:12px}.vg-h1{display:flex;align-items:center;gap:14px}.vg-h1>b{font-family:var(--f-display);font-weight:800;font-size:clamp(2.7rem,13vw,3.5rem);line-height:.95;letter-spacing:-.03em}.vg-h1>span{display:flex;flex-direction:column;align-items:flex-start;gap:5px;font-size:.86rem;color:var(--muted)}
.vg-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.vg-2>div{display:flex;flex-direction:column;align-items:flex-start;gap:3px;min-width:0}.vg-2 b.num{font-family:var(--f-display);font-weight:800;font-size:clamp(1.3rem,6vw,1.7rem);line-height:1.15;letter-spacing:-.02em;white-space:nowrap}
.vg-c{font-size:.72rem;font-weight:700;border-radius:6px;padding:2px 7px;border:1px solid transparent;white-space:nowrap}.vg-c.r{background:var(--ac);color:var(--surface)}.vg-c.p{background:var(--claro);color:var(--ink)}.vg-c.s{border:1px dashed var(--ink);color:var(--ink)}
.vg-bar{position:relative;height:9px;border-radius:99px;background:var(--track)}.vg-bar.g{height:14px}.vg-bar.s{height:7px}.vg-bar i{position:absolute;inset:0 auto 0 0;border-radius:99px}.vg-bar .p{background:var(--claro)}.vg-bar .r{background:var(--fill)}.vg-bar u{position:absolute;top:-3px;bottom:-3px;width:2px;margin-left:-2px;background:var(--ink)}
.vg-k{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 14px}.vg-k>div{display:flex;flex-direction:column;gap:1px;min-width:0;border-top:1px solid var(--line);padding-top:8px}.vg-k span{font-size:.78rem;color:var(--muted)}.vg-k>div>b{font-family:var(--f-display);font-weight:700;font-size:1.22rem;line-height:1.25;letter-spacing:-.01em}
.vg-lc{display:flex;flex-direction:column;gap:4px}.vg-pl{position:relative;height:112px;margin:0 6px}.vg-pl svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}.vg-pl polyline{fill:none;stroke:var(--fill);stroke-width:2;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke}.vg-pl line{stroke:var(--neu);stroke-width:1;stroke-dasharray:4 4;vector-effect:non-scaling-stroke}
.vg-pl i{position:absolute;width:24px;height:40px;margin:-20px 0 0 -12px;cursor:default}.vg-pl i::after{content:"";position:absolute;left:8px;top:16px;width:8px;height:8px;border-radius:50%;background:var(--fill);box-shadow:0 0 0 2px var(--surface);opacity:0}.vg-pl i.u::after,.vg-pl i:hover::after{opacity:1}
.vg-pl em{position:absolute;left:0;transform:translateY(-105%);font-style:normal;font-size:.72rem;color:var(--muted)}.vg-pl em.b{transform:translateY(8%)}.vg-pl>b{position:absolute;right:-6px;transform:translateY(-150%);font-size:.84rem;pointer-events:none}.vg-pl>b.b{transform:translateY(45%)}
.vg-ax{display:flex;justify-content:space-between;font-size:.72rem;color:var(--muted)}
.vg-lj{display:grid;grid-template-columns:minmax(0,1fr);gap:0}.vg-lj button{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px 10px;align-items:center;text-align:left;border:0;border-top:1px solid var(--line);background:none;padding:10px 0;min-width:0}.vg-lj .n{display:flex;align-items:center;gap:7px;font-weight:600}.vg-lj .n i{width:10px;height:10px;border-radius:3px;background:var(--l2)}.vg-lj .vg-bar{grid-column:1/-1}.vg-lj small:last-child{text-align:right}.vg-lj b.num{font-family:var(--f-display);font-size:1.05rem;text-align:right}
.vg-st{display:flex;gap:2px;height:10px;border-radius:99px;overflow:hidden}.vg-st .ok,.vg-st .sobe{background:var(--good)}.vg-st .med,.vg-st .m{background:var(--amb)}.vg-st .baixo,.vg-st .cai,.vg-st .v{background:var(--bad)}.vg-st .est{background:var(--neu)}.vg-st .sem{background:var(--track);box-shadow:inset 0 0 0 1px var(--neu)}.vg-st .a{background:var(--fill)}
.vg-ts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.vg-ts.t4{grid-template-columns:repeat(4,minmax(0,1fr))}.vg-ts button{display:flex;flex-direction:column;align-items:flex-start;gap:1px;min-width:0;min-height:64px;padding:8px;border:1px solid var(--line);border-radius:10px;background:none;text-align:left}.vg-ts button b{font-family:var(--f-display);font-size:1.45rem;line-height:1.1}.vg-ts button span{font-size:.74rem;line-height:1.25;color:var(--muted)}.vg-ts button{position:relative}.vg-ts button::after{content:"";position:absolute;right:9px;top:13px;width:5px;height:5px;border:solid var(--muted);border-width:0 2px 2px 0;transform:rotate(45deg)}.vg-ts button[aria-expanded="true"]::after{transform:rotate(-135deg);top:16px}.vg-ts button[aria-expanded="true"]{border-color:var(--ac);box-shadow:inset 0 0 0 1px var(--ac)}
.vg-ts .ok b,.vg-ts .sobe b{color:var(--good)}.vg-ts .med b{color:var(--warn)}.vg-ts .baixo b,.vg-ts .cai b{color:var(--bad)}.vg-ts button.ok,.vg-ts button.med,.vg-ts button.baixo{background:none}
.vg-ls{display:flex;flex-direction:column;background:var(--bg);border-radius:10px;padding:4px 12px}.vg-ls button{display:flex;justify-content:space-between;align-items:baseline;gap:10px;border:0;border-top:1px solid var(--line);background:none;padding:10px 0;text-align:left;font-size:.88rem}.vg-ls button:first-child{border-top:0}.vg-ls button>span:first-child{font-weight:600}.vg-ls button>span:last-child{text-align:right}.vg-ls .vg-nd{padding:8px 0}
.vg-cr>summary{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:.84rem;font-weight:600;color:var(--ac);padding:4px 0}.vg-cr>summary::after{border-color:var(--ac)}.vg-cr[open]>summary{margin-bottom:8px}.vg-cr>*+*+*{margin-top:10px}
.vg-sel,.vg-g2{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px 22px}.vg-g2>div{display:flex;flex-direction:column;gap:8px;min-width:0}
.vg-fr{list-style:none;padding:0;display:flex;flex-direction:column;gap:6px;font-size:.92rem}.vg-fr li{padding-left:12px;border-left:3px solid var(--fill)}
.vg-v2{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}.vg-v2 .k{border-top:1px solid var(--line);padding:8px 0}.vg-v2 h3+.k{border-top:0}.vg-v2 button{display:flex;flex-direction:column;gap:2px;width:100%;border:0;background:none;padding:3px 0 5px;text-align:left;font-size:.84rem;color:var(--muted)}.vg-v2 .h{display:flex;justify-content:space-between;gap:10px;font-size:.94rem;color:var(--ink)}.vg-v2 .h b:last-child{text-align:right}
.vg-li{display:flex;flex-direction:column}.vg-li>div{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:9px 0;border-top:1px solid var(--line)}.vg-li>div:first-child{border-top:0}.vg-li>div>span{display:flex;flex-direction:column;min-width:0;font-size:.9rem}.vg-li .v{font-family:var(--f-display);font-size:1.08rem;white-space:nowrap}.vg-li .sub{padding-left:12px;border-top-style:dashed}.vg-li .sub>span>b{font-weight:500}.vg-li .sub .v{font-size:.96rem;font-weight:600}
.vg-o3{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}.vg-o3>div{display:flex;flex-direction:column;gap:6px;min-width:0}
.vg-sm{border:1px dashed var(--neu);border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:10px}.vg-sm .h{display:flex;gap:8px;align-items:center;font-size:.82rem}.vg-sm p{display:flex;align-items:baseline;gap:4px 10px;flex-wrap:wrap;font-size:.86rem}.vg-sm p b{font-family:var(--f-display);font-size:1.25rem;white-space:nowrap}
.vg-sg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border:1px solid var(--line);border-radius:10px;overflow:hidden}.vg-sg button{border:0;border-left:1px solid var(--line);background:none;padding:10px 4px;font-weight:600;font-size:.9rem}.vg-sg button:first-child{border-left:0}.vg-sg button[aria-pressed="true"]{background:var(--ac);color:var(--surface)}
.vg-cats{display:grid;grid-template-columns:minmax(0,1fr);gap:18px}.vg-cats>div{display:flex;flex-direction:column;gap:8px;min-width:0}.vg-cats .t,.vg-ob .t{display:flex;justify-content:space-between;align-items:center;gap:10px}
.vg dl{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px 10px}.vg dl>div{min-width:0}.vg dt{font-size:.74rem;color:var(--muted)}.vg dd{margin:0;font-size:.88rem;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.vg-cd{border-top:1px solid var(--line)}.vg-cd:first-child{border-top:0}.vg-cd>summary{display:grid;grid-template-columns:minmax(0,1fr) auto 9px;gap:2px 12px;align-items:center;padding:10px 0;font-weight:400}.vg-cd .n{font-size:.96rem}.vg-cd .m,.vg-cd .o{grid-column:1/3;font-size:.86rem;color:var(--muted)}.vg-cd .o{color:var(--ink)}.vg-cd>summary::after{grid-column:3;grid-row:1}.vg-cd .pill{justify-self:end}.vg-cd dl{padding:4px 0 12px}.vg-dl{margin-left:6px}.vg-tb .vg-dl{margin:0}
.vg-bt{border:0;border-radius:10px;background:var(--ac);color:var(--surface);font-weight:600;font-size:.92rem;padding:11px 16px;width:100%;margin-bottom:12px}.vg-bt[disabled]{opacity:.6}.vg-mais{border:1px solid var(--line);border-radius:10px;background:none;color:var(--ac);font-weight:600;font-size:.88rem;padding:10px;width:100%}.vg-lk{border:0;background:none;color:var(--ac);font-weight:600;font-size:.82rem;padding:6px 0;text-decoration:underline;text-underline-offset:3px}
.vg-cols{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:4px;padding-top:18px}.vg-cols>div{display:flex;flex-direction:column;gap:4px;align-items:stretch;min-width:0;text-align:center}.vg-cols .pl{position:relative;height:104px;display:block;border-bottom:1px solid var(--neu)}.vg-cols i{position:absolute;bottom:0;left:14%;right:14%;border-radius:4px 4px 0 0;background:var(--claro)}.vg-cols .sim i{background:var(--fill)}.vg-cols .at i{background:repeating-linear-gradient(135deg,var(--fill) 0 3px,var(--claro) 3px 6px)}.vg-cols u{position:absolute;left:2%;right:2%;height:2px;margin-bottom:-1px;background:var(--ink)}.vg-cols .pl b{position:absolute;left:50%;transform:translateX(-50%);font-size:.76rem;line-height:1.6;white-space:nowrap}.vg-cols.mt>div:last-child b{left:auto;right:0;transform:none}.vg-cols small{font-size:.72rem}
.vg-lg i{width:12px;height:12px;border-radius:3px}.vg-lg{gap:4px 14px;font-size:.76rem}.vg-lg .f{background:var(--fill)}.vg-lg .c{background:var(--claro)}.vg-lg .t{height:2px;border-radius:0;background:var(--ink)}.vg-lg .p{background:repeating-linear-gradient(135deg,var(--fill) 0 3px,var(--claro) 3px 6px)}
.vg table{font-size:.82rem}.vg thead th{font-size:.74rem;text-transform:none;letter-spacing:0;white-space:normal;vertical-align:bottom}.vg th small,.vg td small{display:block}.vg td:first-child{white-space:normal}.vg-tg th:first-child{width:36%}.vg-tg:not(.d3) td:nth-child(2),.vg-tg.d3 td:nth-child(3){font-weight:600}.vg-tg tr.g th{text-align:left;font-size:.76rem;font-weight:600;color:var(--muted);white-space:normal;padding-top:14px}.vg tbody tr:last-child td{border-bottom:0}
.vg-dt{display:grid;grid-template-columns:minmax(0,1fr);gap:20px 28px}.vg-dt>div{display:flex;flex-direction:column;gap:6px;min-width:0}
.vg-dv{display:flex;flex-direction:column;gap:8px}.vg-dv>div{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1.3fr) 76px;gap:10px;align-items:center;font-size:.86rem}.vg-dv b{text-align:right;white-space:nowrap}.vg-dv .tr{position:relative;height:12px;background:linear-gradient(var(--neu),var(--neu)) center/1px 100% no-repeat}.vg-dv i{position:absolute;top:0;bottom:0}.vg-dv i.d{right:50%;background:var(--bad);border-radius:4px 0 0 4px}.vg-dv i.u{left:50%;background:var(--good);border-radius:0 4px 4px 0}
.vg-id{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:.82rem}.vg-id i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px}.vg-id .a{background:var(--fill)}.vg-id .m{background:var(--amb)}.vg-id .v{background:var(--bad)}
.vg-ob{display:flex;flex-direction:column;gap:5px;font-size:.9rem}.vg-ob .num{font-weight:700}.vg-cq{display:flex;flex-direction:column}.vg-cq>div{display:flex;justify-content:space-between;align-items:baseline;gap:4px 12px;padding:8px 0;border-top:1px solid var(--line);font-size:.86rem}.vg-cq>div:first-child{border-top:0}.vg-cq .r{flex-wrap:wrap}.vg-cq .r>span{flex:1;min-width:0;overflow-wrap:anywhere}.vg-cq .w{flex-basis:100%}
.vg-fm{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:end}.vg-fm .w,.vg-fm #vg-rm:not(:empty){grid-column:1/-1}.vg-fm .vg-bt{margin:0}.vg-fm #vg-rm{font-size:.84rem;color:var(--bad)}
.vg-top{scroll-margin-top:12px;display:flex;flex-direction:column;align-items:flex-start;gap:3px}.vg-top h2{font-size:1.7rem;line-height:1.1}.vg-top .muted{font-size:.84rem}.vg-vt{border:1px solid var(--line);background:var(--surface);border-radius:99px;padding:8px 16px;font-weight:600;font-size:.86rem;color:var(--ac);margin-bottom:8px}
.vg-nv{display:flex;justify-content:space-between;gap:10px}.vg-nv button{border:1px solid var(--line);background:var(--surface);border-radius:10px;padding:11px 14px;font-weight:600;font-size:.88rem;color:var(--ac);min-width:0}
#vg-tip{position:fixed;z-index:60;max-width:250px;background:var(--ink);color:var(--bg);font-size:.8rem;line-height:1.35;padding:7px 10px;border-radius:8px;pointer-events:none}#vg-tip[hidden]{display:none}
@media (min-width:640px){.vg-k{grid-template-columns:repeat(3,minmax(0,1fr))}.vg-lj{grid-template-columns:repeat(2,minmax(0,1fr));gap:0 24px}.vg-dt{grid-template-columns:repeat(2,minmax(0,1fr))}.vg .vg-cats dl{grid-template-columns:repeat(5,minmax(0,1fr))}.vg-bt{width:auto}}
@media (min-width:1000px){main .inner.vg,.hdr:has(+main .vg) .inner{max-width:1180px}.vg .card{padding:20px}.vg-gr{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.vg-res,.vg-eq,.vg-var,.vg-op,.vg-cat,.vg-cmp,.vg-det,.vg-fa,.vg-fh{grid-column:1/-1}.vg-res .vg-in,.vg-fa .vg-in{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px 32px}.vg-res .vg-in>.vg-n,.vg-g.w{grid-column:1/-1}.vg-fa .vg-k{grid-column:2;grid-row:1/3}.vg-o3{grid-template-columns:repeat(2,minmax(0,1fr));gap:32px}.vg-v2,.vg-dt{grid-template-columns:repeat(2,minmax(0,1fr))}.vg-v2{gap:32px}.vg-cats{grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:24px 32px}.vg-cat .vg-cats dl{grid-template-columns:repeat(3,minmax(0,1fr))}.vg-or{max-width:300px}.vg-pl{height:140px}.vg-tb{font-size:.86rem}.vg-tb th,.vg-tb td{padding:9px 8px}}
@media (max-width:639px){.vg-tg.d3 tr{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}.vg-tg.d3 th:first-child{display:none}.vg-tg.d3 th,.vg-tg.d3 td{text-align:left}.vg-tg.d3 td:first-child{grid-column:1/-1;border-bottom:0;padding:9px 4px 0;font-weight:600}.vg-tg.d3 td small{display:inline;margin-left:6px;font-weight:400}}
@media (min-width:1000px) and (max-width:1120px){.vg .vg-cats dl{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:479px){.vg-fm{grid-template-columns:minmax(0,1fr)}}
@media (max-width:374px){.vg dd{font-size:.78rem}.vg-cols.mt small{font-size:.62rem;letter-spacing:-.02em}.vg select{padding-left:9px;padding-right:4px}.vg-dv>div{grid-template-columns:minmax(0,1.2fr) minmax(0,.9fr) 72px;gap:8px}.vg table{font-size:.78rem}.vg-ts button{padding:7px 6px}.vg-ts button span{font-size:.72rem}}
@media (max-width:899px){.vg-v2:not(.tudo) .k:not(.ritmo) button>span:last-child,.vg-v2:not(.tudo)~.vg-n .cerca{display:none}}
@media (max-width:345px){.vg table{font-size:.7rem}.vg thead th{font-size:.66rem}.vg th,.vg td{padding:6px 2px}.vg dd{font-size:.72rem}}
`;
  const contas = (g, k) => { G = g; c = { esc: String }; st = inicio(); crit = { ...CRIT, ...k }; return { resultado, baseLoja, serieLojas, seriePessoa, janela, equipe, pessoa, variacoes, daLoja, gamificacao, convSemana, regular, junto, pt, rc, rs }; }; // para conferir os cálculos fora da tela
  return { abrir, limpar, contas };
})();
