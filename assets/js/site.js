/* Elpee — site. Sem dependências. Nada de terceiros carrega antes do consentimento. */
(function () {
  "use strict";
  var C = window.ELPEE_CFG || {};
  var K = "elpee_consent_v1";
  var R = C.rastreamento || {};
  var temRastreio = !!(R.ga4 || R.google_ads || R.meta_pixel);
  var carregado = false;

  function ler() { try { return localStorage.getItem(K); } catch (e) { return null; } }
  function gravar(v) { try { localStorage.setItem(K, v); } catch (e) { /* sem armazenamento: pergunta de novo na próxima visita */ } }

  function evento(nome, params) {
    if (!carregado) return;
    try {
      if (window.gtag) window.gtag("event", nome, params || {});
      if (window.fbq && nome === "generate_lead") window.fbq("track", "Lead");
    } catch (e) { /* medição nunca quebra a página */ }
  }
  window.elpeeEvento = evento;

  function carregarRastreio() {
    if (carregado || !temRastreio) return;
    carregado = true;
    var gid = R.ga4 || R.google_ads;
    if (gid) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag("js", new Date());
      if (R.ga4) window.gtag("config", R.ga4);
      if (R.google_ads) window.gtag("config", R.google_ads);
      var s = document.createElement("script");
      s.async = true;
      s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(gid);
      document.head.appendChild(s);
    }
    if (R.meta_pixel) {
      (function (f, b, e, v, n, t, s) {
        if (f.fbq) return;
        n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
        if (!f._fbq) f._fbq = n;
        n.push = n; n.loaded = true; n.version = "2.0"; n.queue = [];
        t = b.createElement(e); t.async = true; t.src = v;
        s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
      })(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
      window.fbq("init", R.meta_pixel);
      window.fbq("track", "PageView");
    }
  }

  function banner() {
    var el = document.getElementById("consent");
    if (!el) return;
    var estado = ler();
    if (estado === "sim") { carregarRastreio(); el.hidden = true; return; }
    el.hidden = estado === "nao";
    var aceitar = el.querySelector("[data-consent=sim]");
    var recusar = el.querySelector("[data-consent=nao]");
    aceitar.onclick = function () { gravar("sim"); el.hidden = true; carregarRastreio(); };
    recusar.onclick = function () { var antes = carregado; gravar("nao"); el.hidden = true; if (antes) location.reload(); };
  }

  document.addEventListener("click", function (ev) {
    var p = ev.target.closest("[data-cookie-prefs]");
    if (p) { var el = document.getElementById("consent"); if (el) { el.hidden = false; var b = el.querySelector("button"); if (b) b.focus(); } }
    var t = ev.target.closest("[data-evento]");
    if (t) evento(t.getAttribute("data-evento"), { origem: t.getAttribute("data-origem") || location.pathname });
  });

  /* Origem do acesso (UTM): só vai junto com a mensagem enviada pelo visitante. */
  var UTMS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
  function utms() {
    var o = {}, q = new URLSearchParams(location.search), achou = false;
    UTMS.forEach(function (k) { if (q.get(k)) { o[k] = q.get(k).slice(0, 120); achou = true; } });
    try {
      if (achou) sessionStorage.setItem("elpee_utm", JSON.stringify(o));
      else { var s = sessionStorage.getItem("elpee_utm"); if (s) o = JSON.parse(s); }
    } catch (e) { /* ignora */ }
    return o;
  }

  /* Frase da página inicial: leva a atividade e o objetivo para o contato. */
  var go = document.querySelector("[data-frase-go]");
  if (go) {
    go.addEventListener("click", function (e) {
      e.preventDefault();
      var a = document.getElementById("frase-atividade").value;
      var o = document.getElementById("frase-objetivo").value;
      /* 07/12/2026 - a atividade so viaja quando a PESSOA escolheu. Enquanto a lista
         esta passando sozinha, o que esta na tela e sorteio e nao resposta: mandar isso
         ao formulario faria um medico chegar escrito como "dona de loja virtual".
         Sem escolha, o campo vai vazio e ela escolhe no proprio formulario.
         07/12/2026, segunda volta - a pergunta certa e "o que esta na tela e sorteio?",
         e nao "o relogio parou?". Medido por execucao: quem pede menos movimento no
         sistema nunca ve o relogio andar, e quem toca no seletor no celular e fecha a
         roda sem escolher tambem para o relogio - nos dois casos o sorteio viajava como
         resposta. Marca ausente quer dizer "ninguem sorteou nada", que e o caminho de
         quando o ciclo nem roda, e ai o valor da pagina viaja como viajava antes. */
      var dados = { objetivo: o, origem: "capa" };
      if (!window.__elpeeAtividadeSorteada) { dados.atividade = a; }
      var q = new URLSearchParams(dados);
      var u = utms();
      Object.keys(u).forEach(function (k) { q.set(k, u[k]); });
      location.href = "contato.html?" + q.toString() + "#formulario";
    });
  }


  /* 07/12/2026 - A LISTA DE ATIVIDADES PASSA, EM VEZ DE FICAR PARADA NUMA SO.
     Parada em "psicologa", a capa parecia dizer que esta e a especialidade da casa,
     e nao e. Agora as atividades se revezam. Cada regra abaixo tem motivo:
     - comeca numa atividade sorteada, para nenhuma ser a primeira sempre;
     - "outra atividade" fica fora do rodizio, porque e saida e nao identidade;
     - para DE VEZ no primeiro sinal de que a pessoa quer escolher (toque, clique, foco
       ou tecla): lista que continua girando debaixo da mao e defeito, nao enfeite.
       No celular isso tambem resolve a roda do seletor, que so abre com o foco;
     - nao roda com a aba escondida, nem para quem pediu menos movimento no sistema,
       que e a preferencia de acessibilidade de quem passa mal com animacao;
     - enquanto roda, o valor nao e resposta de ninguem: ver o bloco do botao acima. */
  (function () {
    var sel = document.getElementById("frase-atividade");
    if (!sel || sel.options.length < 3) { return; }
    var ultimo = sel.options.length - 1;
    var fim = /outra atividade/i.test(sel.options[ultimo].textContent) ? ultimo : sel.options.length;
    if (fim < 2) { return; }
    sel.selectedIndex = Math.floor(Math.random() * fim);
    /* A marca nasce aqui, junto com o sorteio, e nao depois do relogio: quem pede menos
       movimento sai desta funcao antes do relogio existir, e o valor da tela dele e
       sorteio do mesmo jeito. */
    window.__elpeeAtividadeSorteada = true;
    var menosMovimento = false;
    try { menosMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { /* navegador antigo: roda normal */ }
    if (menosMovimento) { return; }
    window.__elpeeAtividadeRodando = true;
    var relogio = setInterval(function () {
      if (!window.__elpeeAtividadeRodando || document.hidden) { return; }
      sel.selectedIndex = (sel.selectedIndex + 1) % fim;
    }, 1900);
    function parar() {
      if (!window.__elpeeAtividadeRodando) { return; }
      window.__elpeeAtividadeRodando = false;
      clearInterval(relogio);
    }
    ["pointerdown", "mousedown", "touchstart", "focus", "keydown", "change"].forEach(function (ev) {
      sel.addEventListener(ev, parar);
    });
    /* Escolher e trocar o valor. Tocar, focar ou abrir a roda e so querer olhar, e por
       isso para o relogio sem transformar o sorteio em resposta. LIMITE DECLARADO: quem
       abre a roda e confirma a MESMA atividade que ja estava na tela nao dispara troca,
       e o campo chega vazio ao formulario, onde ela escolhe de novo. Fica vazio em vez
       de errado, que e o lado seguro. */
    sel.addEventListener("change", function () { window.__elpeeAtividadeSorteada = false; });
  })();


  /* 24/11/2026 (v8) — DE ONDE A PESSOA VEIO e POR ONDE ELA ENTROU.
     Defeito medido na revisão da versão de teste: pagina_origem guardava o caminho do
     referenciador, qualquer que fosse. Quem chegava do Google e preenchia o formulário
     gravava "/" — o caminho do Google —, a página do site em que a pessoa clicou não ia
     para lugar nenhum, e a primeira página da visita também não. Agora são três campos:
     a origem do pedido, a página de onde ela clicou e a página em que a visita começou. */
  var CHAVE_ENTRADA = "elpee_entrada";
  function paginaDeEntrada() {
    var atual = location.pathname;
    try {
      var guardada = sessionStorage.getItem(CHAVE_ENTRADA);
      if (guardada) { return guardada; }
      sessionStorage.setItem(CHAVE_ENTRADA, atual);
    } catch (e) { /* sem sessionStorage: vale a página atual */ }
    return atual;
  }
  paginaDeEntrada();  /* grava a primeira página da visita, em TODA página do site */
  function deOndeVeio() {
    if (!document.referrer) { return "direto"; }
    try {
      var u = new URL(document.referrer);
      if (u.host === location.host) { return u.pathname; }
      return "fora: " + u.host;
    } catch (e) { return "direto"; }
  }
  function origemDoPedido() {
    var q = new URLSearchParams(location.search).get("origem");
    if (q) { return q.slice(0, 120); }
    var ent = paginaDeEntrada();
    if (ent === "/" || ent === "/index.html") { return "capa"; }
    return "site: " + ent;
  }

  /* Formulário de contato. */
  var f = document.getElementById("form-contato");
  if (f) {
    var qs = new URLSearchParams(location.search);
    ["atividade", "objetivo"].forEach(function (n) {
      var v = qs.get(n); var sel = f.elements[n];
      if (!v || !sel) return;
      var existe = Array.prototype.some.call(sel.options, function (op) { return op.value === v; });
      if (!existe) { var op = document.createElement("option"); op.textContent = v.slice(0, 80); op.value = v.slice(0, 80); sel.appendChild(op); }
      sel.value = v.slice(0, 80);
    });
    var u0 = utms();
    function reporOcultos() {
      UTMS.forEach(function (k) { if (f.elements[k]) { f.elements[k].value = u0[k] || ""; } });
      if (f.elements.pagina_origem) { f.elements.pagina_origem.value = deOndeVeio(); }
      if (f.elements.pagina_entrada) { f.elements.pagina_entrada.value = paginaDeEntrada(); }
      if (f.elements.origem) { f.elements.origem.value = origemDoPedido(); }
    }
    reporOcultos();

    var status = document.getElementById("form-status");
    function marcar(campo, ruim) { var b = campo.closest(".campo"); if (b) b.classList.toggle("invalido", ruim); }
    function validar() {
      var ok = true;
      [["nome", function (v) { return v.trim().length >= 2; }],
       ["email", function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()); }],
       ["mensagem", function (v) { return v.trim().length >= 5; }]].forEach(function (r) {
        var c = f.elements[r[0]]; var ruim = !r[1](c.value); marcar(c, ruim); if (ruim) ok = false;
      });
      var ac = f.elements.aceite; marcar(ac, !ac.checked); if (!ac.checked) ok = false;
      return ok;
    }
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      status.textContent = "";
      if (f.elements.empresa_site.value) {
        /* Armadilha de robô. Preenchida, nada sai e nada se grava. Responde a mesma
           frase do envio aceito — que é o que o recebedor já faz do lado do servidor —
           para o robô não aprender o que falhou. Antes disto a página ficava muda:
           nenhuma mensagem, nenhum pedido, o formulário cheio. Quem chegasse aqui por
           preenchimento automático do navegador ficava olhando uma tela sem resposta. */
        status.textContent = "Recebemos a sua mensagem. Respondemos em até 1 dia útil.";
        f.reset();
        reporOcultos();
        return;
      }
      if (!validar()) { status.textContent = "Confira os campos destacados."; var p = f.querySelector(".invalido input,.invalido select,.invalido textarea"); if (p) p.focus(); return; }
      var d = {};
      Array.prototype.forEach.call(f.elements, function (c) { if (c.name && c.name !== "empresa_site" && c.type !== "checkbox") d[c.name] = c.value; });
      d.aceite_politica = "sim";
      d.enviado_em = new Date().toISOString();
      /* a origem vem do campo escondido, enchido por reporOcultos() */
      if (C.form_endpoint) {
        var corpo = new URLSearchParams(d);
        var botao = f.querySelector("button[type=submit]");
        if (botao) { botao.disabled = true; }
        status.textContent = "Enviando...";
        fetch(C.form_endpoint, { method: "POST", body: corpo })
          .then(function (resp) { return resp.json(); })
          .then(function (res) {
            if (res && res.ok) {
              status.textContent = res.mensagem || "Recebemos a sua mensagem. Respondemos em até 1 dia útil.";
              f.reset();
              /* O reset limpa também os campos escondidos de origem. Sem
                 estas duas linhas, um segundo envio feito da mesma página
                 chegaria sem a origem e sem a página de onde a pessoa veio. */
              reporOcultos();
              evento("generate_lead", { origem: "formulario" });
            } else {
              /* O recebedor manda o texto já pronto para a tela, em
                 português e acentuado. Mostra-se o dele, não um genérico. */
              status.textContent = (res && res.erro) ? res.erro : "Confira os campos e tente de novo.";
            }
          })
          .catch(function () {
            status.textContent = "Não conseguimos enviar agora. Escreva para " + C.email + " e responderemos por lá.";
          })
          .then(function () { if (botao) { botao.disabled = false; } });
      } else {
        var assunto = "Contato pelo site — " + (d.atividade || "atividade não informada");
        var texto = ["Nome: " + d.nome, "E-mail: " + d.email, d.telefone ? "Telefone: " + d.telefone : "", "Atividade: " + (d.atividade || ""), "Quero: " + (d.objetivo || ""), "", d.mensagem].filter(function (x, i) { return x !== "" || i > 4; }).join("\n");
        location.href = "mailto:" + C.email + "?subject=" + encodeURIComponent(assunto) + "&body=" + encodeURIComponent(texto);
        status.textContent = "Abrimos o seu aplicativo de e-mail com a mensagem pronta. É só enviar.";
        evento("generate_lead", { origem: "mailto" });
      }
    });
  }

  if (temRastreio) banner();
})();

/* 06/12/2026 - Botao de WhatsApp do escritorio, em todas as paginas que carregam este arquivo.
   Numero da Elpee: +55 11 93770-2177. Bloco proprio, para nao mexer no que ja estava funcionando.
   2a versao do mesmo dia: a mensagem ja preenchida leva o assunto da pagina ou da opcao escolhida,
   para a equipe nao precisar perguntar de onde a pessoa veio. */
(function () {
  "use strict";
  var NUMERO = "5511937702177";
  var GENERICA = "Oi! Vim pelo site da Elpee e queria falar com voc\u00EAs.";

  var PORPAGINA = [
    [/calculadoras\/domestica/, "Oi! Usei a calculadora de empregada doméstica no site da Elpee e queria tirar uma dúvida."],
    [/calculadoras\/fator-r/, "Oi! Usei a calculadora do Fator R no site da Elpee e queria tirar uma dúvida."],
    [/calculadoras\/teto-mei/, "Oi! Usei a calculadora do teto do MEI no site da Elpee e queria tirar uma dúvida."],
    [/nichos\/medicina/, "Oi! Vi a página de contabilidade para médicos e queria saber como vocês trabalham."],
    [/nichos\/odontologia/, "Oi! Vi a página de contabilidade para dentistas e queria saber como funciona."],
    [/nichos\/psicologia/, "Oi! Vi a página de contabilidade para psicólogos e queria saber como vocês trabalham."],
    [/nichos\/fisioterapia/, "Oi! Vi a página de contabilidade para fisioterapeutas e queria saber como funciona."],
    [/nichos\/nutricao/, "Oi! Vi a página de contabilidade para nutricionistas e queria saber como funciona."],
    [/nichos\/arquitetura/, "Oi! Vi a página de contabilidade para arquitetos e queria saber como vocês trabalham."],
    [/nichos\/engenharia/, "Oi! Vi a página de contabilidade para engenheiros e queria saber como vocês trabalham."],
    [/nichos\/imobiliaria-corretor/, "Oi! Vi a página de vocês para imobiliária e corretor e queria saber como funciona."],
    [/nichos\/audiovisual/, "Oi! Vi a página de contabilidade para produtora e audiovisual e queria saber como vocês trabalham."],
    [/nichos\/tecnologia-da-informacao/, "Oi! Vi a página de contabilidade para empresa de tecnologia e queria saber como funciona."],
    [/nichos\/turismo/, "Oi! Vi a página de contabilidade para agência de turismo e queria saber como funciona."],
    [/nichos\/terceiro-setor/, "Oi! Vi a página de vocês para associação e instituto e queria saber como funciona."],
    [/nichos\/transporte-entrega-aplicativo/, "Oi! Vi a página de vocês para motorista e entregador de aplicativo e queria tirar uma dúvida."],
    [/nichos\/empregador-domestico/, "Oi! Vi a página de vocês sobre empregada doméstica e queria tirar uma dúvida."],
    [/nichos\/reforma-tributaria/, "Oi! Vi a página de vocês sobre a reforma tributária e queria entender o que muda na minha empresa."]
  ];

  /* Na pagina de contato o assunto vem do que a pessoa escolheu, pelo endereco ou na tela. */
  var POROBJETIVO = [
    [/trocar de contador/i, "Oi! Vim pelo site da Elpee e queria saber como funciona para trocar de contador."]
  ];

  function objetivoAtual() {
    var campo = document.getElementById("frase-objetivo");
    if (campo && campo.value) { return campo.value; }
    var f = document.getElementById("form-contato");
    if (f && f.elements && f.elements.objetivo && f.elements.objetivo.value) { return f.elements.objetivo.value; }
    return new URLSearchParams(location.search).get("objetivo") || "";
  }

  function texto() {
    var p = location.pathname;
    for (var i = 0; i < PORPAGINA.length; i++) {
      if (PORPAGINA[i][0].test(p)) { return PORPAGINA[i][1]; }
    }
    var obj = objetivoAtual();
    for (var j = 0; j < POROBJETIVO.length; j++) {
      if (POROBJETIVO[j][0].test(obj)) { return POROBJETIVO[j][1]; }
    }
    return GENERICA;
  }

  var a = document.createElement("a");
  function atualiza() {
    var t = encodeURIComponent(texto());
    a.href = "https://wa.me/" + NUMERO + "?text=" + t;
    /* Os links escritos no rodape e na pagina de contato ganham a mesma mensagem.
       Sem JavaScript eles continuam funcionando, so sem a mensagem pronta. */
    var fixos = document.querySelectorAll("a[data-zap-rodape]");
    for (var i = 0; i < fixos.length; i++) {
      fixos[i].href = "https://wa.me/" + NUMERO + "?text=" + t;
    }
  }
  atualiza();
  /* Botao ja criado por outra execucao: os links fixos acabaram de ser atualizados
     acima, e o botao nao se duplica. */
  if (document.querySelector("[data-zap]")) { return; }
  a.target = "_blank";
  a.rel = "noopener";
  a.setAttribute("data-zap", "1");
  a.setAttribute("data-evento", "cta_whatsapp");
  a.setAttribute("aria-label", "Falar no WhatsApp com a Elpee");
  var SVGNS = "http://www.w3.org/2000/svg";
  var icone = document.createElementNS(SVGNS, "svg");
  icone.setAttribute("width", "18");
  icone.setAttribute("height", "18");
  icone.setAttribute("viewBox", "0 0 24 24");
  icone.setAttribute("fill", "#fff");
  icone.setAttribute("aria-hidden", "true");
  icone.setAttribute("focusable", "false");
  var balao = document.createElementNS(SVGNS, "path");
  /* Balao de conversa generico. Nao e a marca do WhatsApp, que e de terceiro. */
  balao.setAttribute("d", "M12 3.2C6.9 3.2 2.8 6.7 2.8 11c0 2.2 1.1 4.2 2.8 5.6-.1 1-.5 2.4-1.3 3.4 0 0 2.6-.4 4.4-1.6 1 .3 2.1.4 3.3.4 5.1 0 9.2-3.5 9.2-7.8S17.1 3.2 12 3.2z");
  icone.appendChild(balao);
  var rotulo = document.createElement("span");
  rotulo.textContent = "Falar no WhatsApp";
  a.appendChild(icone);
  a.appendChild(rotulo);
  a.style.cssText = "position:fixed;right:18px;bottom:18px;z-index:9999;display:inline-flex;align-items:center;gap:9px;padding:13px 20px;border-radius:999px;background:#25D366;color:#fff;font:600 15px/1 inherit;text-decoration:none;box-shadow:0 6px 18px rgba(0,0,0,.25)";
  document.body.appendChild(a);

  /* Se a pessoa trocar o assunto na tela, o botao acompanha. */
  document.addEventListener("change", function (ev) {
    if (ev.target && (ev.target.id === "frase-objetivo" || ev.target.name === "objetivo")) { atualiza(); }
  });
})();
