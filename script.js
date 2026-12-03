// ===== Dados =====
const PRODUTOS = [
  { id: 1, nome: "Hambúrguer", preco: 18.0 },
  { id: 2, nome: "Cachorro-quente", preco: 12.0 },
  { id: 3, nome: "Batata frita", preco: 10.0 },
  { id: 4, nome: "Refrigerante", preco: 6.0 },
  { id: 5, nome: "Suco natural", preco: 8.0 },
];

const LIMITE_DESCONTO = 50.0; // subtotal >= R$ 50,00 ganha 10%
const DESCONTO_SUBTOTAL = 0.1;
const DESCONTO_PIX = 0.05;
const CHAVE_STORAGE = "lanchonete_historico";

let pedidoAtual = []; // itens: { id, nome, preco, quantidade }
let historico = carregarHistorico();

// ===== Elementos =====
const inputNome = document.getElementById("nome-cliente");
const selectProduto = document.getElementById("produto");
const inputQuantidade = document.getElementById("quantidade");
const corpoItens = document.getElementById("itens-pedido");
const corpoHistorico = document.getElementById("historico");
const mensagem = document.getElementById("mensagem");

// ===== Utilidades =====
function formatarMoeda(valor) {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function arredondar(valor) {
  return Math.round(valor * 100) / 100;
}

function mostrarMensagem(texto, tipo) {
  mensagem.textContent = texto;
  mensagem.className = "mensagem " + tipo;
}

function formaPagamentoSelecionada() {
  return document.querySelector('input[name="pagamento"]:checked').value;
}

// ===== Regras de negócio =====
// Calcula subtotal, desconto e total de uma lista de itens.
function calcularValores(itens, formaPagamento) {
  const subtotal = arredondar(
    itens.reduce((soma, item) => soma + item.preco * item.quantidade, 0)
  );

  let valor = subtotal;

  // 10% para pedidos com subtotal igual ou superior a R$ 50,00
  if (subtotal >= LIMITE_DESCONTO) {
    valor = arredondar(valor * (1 - DESCONTO_SUBTOTAL));
  }

  // Pix: mais 5% sobre o valor após o primeiro desconto
  if (formaPagamento === "Pix") {
    valor = arredondar(valor * (1 - DESCONTO_PIX));
  }

  return {
    subtotal: subtotal,
    desconto: arredondar(subtotal - valor),
    total: valor,
  };
}

// ===== Pedido atual =====

function adicionarProduto() {
  const id = Number(selectProduto.value);
  const quantidade = parseInt(inputQuantidade.value, 10);
  const produto = PRODUTOS.find((item) => item.id === id);

  if (!produto) {
    mostrarMensagem("Escolha um produto.", "erro");
    return;
  }

  if (Number.isNaN(quantidade) || quantidade < 1) {
    mostrarMensagem("Quantidade inválida.", "erro");
    inputQuantidade.focus();
    return;
  }

  // Junta produtos iguais para não repetir linhas
  const itemExistente = pedidoAtual.find((item) => item.id === id);

  if (itemExistente) {
    itemExistente.quantidade += quantidade;
  } else {
    pedidoAtual.push({
      id: produto.id,
      nome: produto.nome,
      preco: produto.preco,
      quantidade: quantidade,
    });
  }

  inputQuantidade.value = "1";
  mostrarMensagem(produto.nome + " adicionado.", "sucesso");
  atualizarPedido();
}

function removerProduto(id) {
  pedidoAtual = pedidoAtual.filter((item) => item.id !== id);
  mostrarMensagem("Produto removido.", "sucesso");
  atualizarPedido();
}

function atualizarPedido() {
  corpoItens.innerHTML = "";

  if (pedidoAtual.length === 0) {
    corpoItens.innerHTML = '<tr class="vazio"><td colspan="5">Nenhum produto adicionado.</td></tr>';
  }

  pedidoAtual.forEach((item) => {
    const linha = document.createElement("tr");
    linha.innerHTML =
      "<td>" + item.nome + "</td>" +
      "<td>" + item.quantidade + "</td>" +
      "<td>" + formatarMoeda(item.preco) + "</td>" +
      "<td>" + formatarMoeda(item.preco * item.quantidade) + "</td>";

    const celulaBotao = document.createElement("td");
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "btn btn-remover";
    botao.textContent = "Remover";
    botao.addEventListener("click", () => removerProduto(item.id));
    celulaBotao.appendChild(botao);
    linha.appendChild(celulaBotao);

    corpoItens.appendChild(linha);
  });

  const valores = calcularValores(pedidoAtual, formaPagamentoSelecionada());
  document.getElementById("subtotal").textContent = formatarMoeda(valores.subtotal);
  document.getElementById("desconto").textContent = formatarMoeda(valores.desconto);
  document.getElementById("total").textContent = formatarMoeda(valores.total);
}

function limparPedido() {
  pedidoAtual = [];
  inputNome.value = "";
  inputQuantidade.value = 1;
  selectProduto.selectedIndex = 0;
  document.querySelector('input[name="pagamento"][value="Dinheiro"]').checked = true;
  atualizarPedido();
}

function finalizarPedido() {
  const nome = inputNome.value.trim();

  if (nome === "") {
    mostrarMensagem("Pedido inválido: informe o nome do cliente.", "erro");
    inputNome.focus();
    return;
  }

  if (pedidoAtual.length === 0) {
    mostrarMensagem("Pedido inválido: adicione pelo menos um produto.", "erro");
    return;
  }

  const formaPagamento = formaPagamentoSelecionada();
  const valores = calcularValores(pedidoAtual, formaPagamento);

  const pedido = {
    numero: historico.length + 1,
    cliente: nome,
    itens: pedidoAtual.map((item) => ({ nome: item.nome, quantidade: item.quantidade })),
    subtotal: valores.subtotal,
    formaPagamento: formaPagamento,
    desconto: valores.desconto,
    total: valores.total,
  };

  historico.push(pedido);
  salvarHistorico();
  atualizarHistorico();

  mostrarMensagem("Pedido de " + nome + " finalizado: " + formatarMoeda(valores.total) + ".", "sucesso");
  limparPedido();
}

// ===== Histórico e indicadores =====
function carregarHistorico() {
  try {
    const dados = localStorage.getItem(CHAVE_STORAGE);
    return dados ? JSON.parse(dados) : [];
  } catch (erro) {
    return [];
  }
}

function salvarHistorico() {
  try {
    localStorage.setItem(CHAVE_STORAGE, JSON.stringify(historico));
  } catch (erro) {
    // Se o localStorage não estiver disponível, os dados ficam só no array
  }
}

function atualizarHistorico() {
  corpoHistorico.innerHTML = "";

  if (historico.length === 0) {
    corpoHistorico.innerHTML = '<tr class="vazio"><td colspan="7">Nenhum pedido finalizado.</td></tr>';
  }

  historico.forEach((pedido) => {
    const linha = document.createElement("tr");

    const celulas = [
      pedido.numero,
      pedido.cliente,
      null, // produtos (lista)
      formatarMoeda(pedido.subtotal),
      pedido.formaPagamento,
      formatarMoeda(pedido.desconto),
      formatarMoeda(pedido.total),
    ];

    celulas.forEach((conteudo, indice) => {
      const td = document.createElement("td");
      if (indice === 2) {
        const lista = document.createElement("ul");
        pedido.itens.forEach((item) => {
          const li = document.createElement("li");
          li.textContent = item.quantidade + "x " + item.nome;
          lista.appendChild(li);
        });
        td.appendChild(lista);
      } else {
        td.textContent = conteudo; // textContent evita injeção de HTML pelo nome
      }
      linha.appendChild(td);
    });

    corpoHistorico.appendChild(linha);
  });

  atualizarIndicadores();
}

function atualizarIndicadores() {
  const quantidade = historico.length;
  const arrecadado = historico.reduce((soma, p) => soma + p.total, 0);
  const descontos = historico.reduce((soma, p) => soma + p.desconto, 0);
  const medio = quantidade > 0 ? arrecadado / quantidade : 0;

  document.getElementById("ind-quantidade").textContent = quantidade;
  document.getElementById("ind-arrecadado").textContent = formatarMoeda(arredondar(arrecadado));
  document.getElementById("ind-descontos").textContent = formatarMoeda(arredondar(descontos));
  document.getElementById("ind-medio").textContent = formatarMoeda(arredondar(medio));
}

function limparHistorico() {
  historico = [];
  salvarHistorico();
  atualizarHistorico();
  mostrarMensagem("Histórico limpo.", "sucesso");
}

// ===== Inicialização =====
function preencherProdutos() {
  PRODUTOS.forEach((produto) => {
    const opcao = document.createElement("option");
    opcao.value = produto.id;
    opcao.textContent = produto.nome + " - " + formatarMoeda(produto.preco);
    selectProduto.appendChild(opcao);
  });
}

document.getElementById("btn-adicionar").addEventListener("click", adicionarProduto);
document.getElementById("btn-finalizar").addEventListener("click", finalizarPedido);
document.getElementById("btn-cancelar").addEventListener("click", () => {
  limparPedido();
  mostrarMensagem("Pedido cancelado.", "sucesso");
});
document.getElementById("btn-limpar-historico").addEventListener("click", limparHistorico);
document.querySelectorAll('input[name="pagamento"]').forEach((radio) => {
  radio.addEventListener("change", atualizarPedido);
});
inputQuantidade.addEventListener("keydown", (e) => {
  if (e.key === "Enter") adicionarProduto();
});

preencherProdutos();
atualizarPedido();
atualizarHistorico();
