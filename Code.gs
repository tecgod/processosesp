/**
 * Relatório de Processos
 * Backend em Google Apps Script.
 *
 * COMO IMPLANTAR:
 * 1. Crie uma planilha nova no Google Sheets (pode ficar em branco, as abas
 *    são criadas automaticamente na primeira execução).
 * 2. Nela, abra Extensões > Apps Script.
 * 3. Apague o conteúdo padrão do Code.gs e cole todo este arquivo.
 * 4. Clique em Implantar > Nova implantação.
 *    - Tipo: "App da Web".
 *    - Executar como: "Eu".
 *    - Quem pode acessar: "Qualquer pessoa" (necessário para o app funcionar
 *      sem login pedindo permissão a cada uso).
 * 5. Autorize as permissões pedidas (é a sua própria planilha).
 * 6. Copie a URL do app da Web gerada (termina em /exec).
 * 7. Cole essa URL na tela de configuração do arquivo index.html.
 *
 * Sempre que você editar este script, gere uma NOVA implantação (ou
 * gerencie implantações > editar > nova versão) para as mudanças valerem
 * na URL já configurada no app.
 */

var SHEET_ANALISTAS = 'Analistas';
var SHEET_PROCESSOS = 'Processos';
var SHEET_REGISTROS = 'Registros';
var SHEET_USUARIOS = 'Usuarios';
var TIMEZONE = 'America/Fortaleza';
var NIVEIS_VALIDOS = ['administrador', 'operador', 'consulta'];

function doGet(e) {
  try {
    return jsonOutput({ success: true, data: getAllData() });
  } catch (err) {
    return jsonOutput({ success: false, error: err.message });
  }
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    var action = body.action;
    var result;

    switch (action) {
      case 'addAnalista':
        result = addAnalista(body.nome);
        break;
      case 'addProcesso':
        result = addProcesso(body.nome);
        break;
      case 'addRegistro':
        result = addRegistro(body.tipoProcesso, body.quantidade, body.analista);
        break;
      case 'addRegistrosLote':
        result = addRegistrosLote(body.itens);
        break;
      case 'login':
        result = login(body.usuario, body.senha);
        break;
      case 'addUsuario':
        result = addUsuario(body.usuario, body.senha, body.nivel, body.solicitanteNivel);
        break;
      case 'deleteUsuario':
        result = deleteUsuario(body.id, body.solicitanteNivel);
        break;
      case 'trocarSenha':
        result = trocarSenha(body.id, body.senhaAtual, body.novaSenha);
        break;
      case 'resetSenhaUsuario':
        result = resetSenhaUsuario(body.id, body.novaSenha, body.solicitanteNivel);
        break;
      case 'deleteAnalista':
        result = deleteRow(SHEET_ANALISTAS, body.id);
        break;
      case 'deleteProcesso':
        result = deleteRow(SHEET_PROCESSOS, body.id);
        break;
      case 'deleteRegistro':
        result = deleteRow(SHEET_REGISTROS, body.id);
        break;
      case 'getBackupCompleto':
        result = getBackupCompleto();
        break;
      case 'restaurarBackup':
        result = restaurarBackup(body.dados, body.solicitanteNivel);
        break;
      default:
        throw new Error('Ação desconhecida: ' + action);
    }

    return jsonOutput({ success: true, result: result, data: getAllData() });
  } catch (err) {
    return jsonOutput({ success: false, error: err.message });
  }
}

function getSheet(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    if (name === SHEET_ANALISTAS) {
      sheet.appendRow(['ID', 'Nome', 'DataCadastro']);
    } else if (name === SHEET_PROCESSOS) {
      sheet.appendRow(['ID', 'Nome', 'DataCadastro']);
    } else if (name === SHEET_REGISTROS) {
      sheet.appendRow(['ID', 'Data', 'TipoProcesso', 'Quantidade', 'Analista', 'DataHoraRegistro']);
    } else if (name === SHEET_USUARIOS) {
      sheet.appendRow(['ID', 'Usuario', 'Senha', 'Nivel', 'DataCadastro']);
      // Usuário administrador padrão criado na primeira execução.
      // IMPORTANTE: troque essa senha assim que possível em "Minha conta".
      sheet.appendRow([Utilities.getUuid(), 'admin', hashSenha('admin123'), 'administrador', nowDataHora()]);
    }
    sheet.getRange(1, 1, 1, sheet.getLastColumn()).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function nowData() {
  return Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd');
}

function nowDataHora() {
  return Utilities.formatDate(new Date(), TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss");
}

function addAnalista(nome) {
  if (!nome || !nome.toString().trim()) throw new Error('Nome do analista é obrigatório.');
  nome = nome.toString().trim();
  var sheet = getSheet(SHEET_ANALISTAS);
  var existentes = sheetToObjects(sheet);
  var duplicado = existentes.some(function (a) {
    return a.Nome && a.Nome.toString().trim().toLowerCase() === nome.toLowerCase();
  });
  if (duplicado) throw new Error('Já existe um analista cadastrado com esse nome.');
  var id = Utilities.getUuid();
  sheet.appendRow([id, nome, nowDataHora()]);
  return id;
}

function addProcesso(nome) {
  if (!nome || !nome.toString().trim()) throw new Error('Tipo de processo é obrigatório.');
  nome = nome.toString().trim();
  var sheet = getSheet(SHEET_PROCESSOS);
  var existentes = sheetToObjects(sheet);
  var duplicado = existentes.some(function (p) {
    return p.Nome && p.Nome.toString().trim().toLowerCase() === nome.toLowerCase();
  });
  if (duplicado) throw new Error('Já existe um tipo de processo cadastrado com esse nome.');
  var id = Utilities.getUuid();
  sheet.appendRow([id, nome, nowDataHora()]);
  return id;
}

function addRegistrosLote(itens) {
  if (!itens || !itens.length) throw new Error('Nenhum item para enviar.');
  var sheet = getSheet(SHEET_REGISTROS);
  var linhas = [];
  var dataHora = nowDataHora();
  var hoje = nowData();
  for (var i = 0; i < itens.length; i++) {
    var item = itens[i];
    if (!item.tipoProcesso) throw new Error('Item ' + (i + 1) + ': tipo de processo é obrigatório.');
    if (!item.analista) throw new Error('Item ' + (i + 1) + ': analista é obrigatório.');
    var qtd = parseInt(item.quantidade, 10);
    if (!qtd || qtd <= 0) throw new Error('Item ' + (i + 1) + ': quantidade inválida.');
    var dataItem = item.data && /^\d{4}-\d{2}-\d{2}$/.test(item.data) ? item.data : hoje;
    if (dataItem > hoje) throw new Error('Item ' + (i + 1) + ': a data não pode ser no futuro.');
    linhas.push([Utilities.getUuid(), dataItem, item.tipoProcesso, qtd, item.analista, dataHora]);
  }
  var startRow = sheet.getLastRow() + 1;
  sheet.getRange(startRow, 1, linhas.length, 6).setValues(linhas);
  return linhas.length;
}

function addRegistro(tipoProcesso, quantidade, analista) {
  if (!tipoProcesso) throw new Error('Selecione o tipo de processo.');
  if (!analista) throw new Error('Selecione o analista.');
  var qtd = parseInt(quantidade, 10);
  if (!qtd || qtd <= 0) throw new Error('Informe uma quantidade válida.');
  var sheet = getSheet(SHEET_REGISTROS);
  var id = Utilities.getUuid();
  sheet.appendRow([id, nowData(), tipoProcesso, qtd, analista, nowDataHora()]);
  return id;
}

function hashSenha(senha) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, senha.toString(), Utilities.Charset.UTF_8);
  return bytes.map(function (b) {
    var v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function login(usuario, senha) {
  if (!usuario || !senha) throw new Error('Informe usuário e senha.');
  var lista = sheetToObjects(getSheet(SHEET_USUARIOS));
  var alvo = usuario.toString().trim().toLowerCase();
  var hash = hashSenha(senha);
  for (var i = 0; i < lista.length; i++) {
    var u = lista[i];
    if (u.Usuario && u.Usuario.toString().trim().toLowerCase() === alvo) {
      if (u.Senha === hash) return { id: u.ID, usuario: u.Usuario, nivel: u.Nivel };
      throw new Error('Usuário ou senha inválidos.');
    }
  }
  throw new Error('Usuário ou senha inválidos.');
}

function addUsuario(usuario, senha, nivel, solicitanteNivel) {
  if (!usuario || !usuario.toString().trim()) throw new Error('Nome de usuário é obrigatório.');
  if (!senha || senha.toString().length < 4) throw new Error('A senha deve ter pelo menos 4 caracteres.');
  if (NIVEIS_VALIDOS.indexOf(nivel) === -1) throw new Error('Nível de acesso inválido.');
  var podeCriar = (solicitanteNivel === 'administrador') || (solicitanteNivel === 'operador' && nivel === 'consulta');
  if (!podeCriar) throw new Error('Você não tem permissão para criar esse tipo de usuário.');
  usuario = usuario.toString().trim();
  var sheet = getSheet(SHEET_USUARIOS);
  var existentes = sheetToObjects(sheet);
  var duplicado = existentes.some(function (u) {
    return u.Usuario && u.Usuario.toString().trim().toLowerCase() === usuario.toLowerCase();
  });
  if (duplicado) throw new Error('Já existe um usuário cadastrado com esse nome.');
  var id = Utilities.getUuid();
  sheet.appendRow([id, usuario, hashSenha(senha), nivel, nowDataHora()]);
  return id;
}

function deleteUsuario(id, solicitanteNivel) {
  if (!id) throw new Error('ID não informado.');
  var lista = sheetToObjects(getSheet(SHEET_USUARIOS));
  var alvo = lista.filter(function (u) { return u.ID === id; })[0];
  if (!alvo) throw new Error('Usuário não encontrado.');
  var podeExcluir = (solicitanteNivel === 'administrador') || (solicitanteNivel === 'operador' && alvo.Nivel === 'consulta');
  if (!podeExcluir) throw new Error('Você não tem permissão para excluir esse usuário.');
  if (alvo.Nivel === 'administrador') {
    var totalAdmins = lista.filter(function (u) { return u.Nivel === 'administrador'; }).length;
    if (totalAdmins <= 1) throw new Error('Não é possível excluir o único administrador do sistema.');
  }
  return deleteRow(SHEET_USUARIOS, id);
}

function trocarSenha(id, senhaAtual, novaSenha) {
  if (!id) throw new Error('Usuário não identificado.');
  if (!novaSenha || novaSenha.toString().length < 4) throw new Error('A nova senha deve ter pelo menos 4 caracteres.');
  var sheet = getSheet(SHEET_USUARIOS);
  var values = sheet.getDataRange().getValues();
  var headers = values[0];
  var colSenha = headers.indexOf('Senha');
  for (var i = 1; i < values.length; i++) {
    if (values[i][0] === id) {
      if (values[i][colSenha] !== hashSenha(senhaAtual)) throw new Error('Senha atual incorreta.');
      sheet.getRange(i + 1, colSenha + 1).setValue(hashSenha(novaSenha));
      return true;
    }
  }
  throw new Error('Usuário não encontrado.');
}

// Redefine a senha de outro usuário sem exigir a senha atual — usado
// quando alguém esquece a própria senha. Só administrador pode resetar
// qualquer usuário; operador só pode resetar usuário de nível "consulta"
// (mesma regra já usada em deleteUsuario, por consistência).
function resetSenhaUsuario(id, novaSenha, solicitanteNivel) {
  if (!id) throw new Error('Usuário não informado.');
  if (!novaSenha || novaSenha.toString().length < 4) throw new Error('A nova senha deve ter pelo menos 4 caracteres.');
  var sheet = getSheet(SHEET_USUARIOS);
  var lista = sheetToObjects(sheet);
  var alvo = lista.filter(function (u) { return u.ID === id; })[0];
  if (!alvo) throw new Error('Usuário não encontrado.');
  var podeResetar = (solicitanteNivel === 'administrador') || (solicitanteNivel === 'operador' && alvo.Nivel === 'consulta');
  if (!podeResetar) throw new Error('Você não tem permissão para redefinir a senha desse usuário.');

  var values = sheet.getDataRange().getValues();
  var headers = values[0];
  var colSenha = headers.indexOf('Senha');
  for (var i = 1; i < values.length; i++) {
    if (values[i][0] === id) {
      sheet.getRange(i + 1, colSenha + 1).setValue(hashSenha(novaSenha));
      return true;
    }
  }
  throw new Error('Usuário não encontrado.');
}

function deleteRow(sheetName, id) {
  if (!id) throw new Error('ID não informado.');
  var sheet = getSheet(sheetName);
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (values[i][0] === id) {
      sheet.deleteRow(i + 1);
      return true;
    }
  }
  throw new Error('Registro não encontrado.');
}

function sheetToObjects(sheet) {
  var values = sheet.getDataRange().getValues();
  if (values.length < 1) return [];
  var headers = values[0];
  var out = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var vazio = row.every(function (c) { return c === '' || c === null; });
    if (vazio) continue;
    var obj = {};
    for (var j = 0; j < headers.length; j++) obj[headers[j]] = row[j];
    out.push(obj);
  }
  return out;
}

function getAllData() {
  var analistas = sheetToObjects(getSheet(SHEET_ANALISTAS));
  var processos = sheetToObjects(getSheet(SHEET_PROCESSOS));
  var registros = sheetToObjects(getSheet(SHEET_REGISTROS));
  var usuarios = sheetToObjects(getSheet(SHEET_USUARIOS)).map(function (u) {
    return { ID: u.ID, Usuario: u.Usuario, Nivel: u.Nivel, DataCadastro: u.DataCadastro };
  });

  registros.forEach(function (r) {
    if (Object.prototype.toString.call(r.Data) === '[object Date]') {
      r.Data = Utilities.formatDate(r.Data, TIMEZONE, 'yyyy-MM-dd');
    }
    r.Quantidade = Number(r.Quantidade);
  });

  return { analistas: analistas, processos: processos, registros: registros, usuarios: usuarios };
}

// ---------------------------------------------------------------------
// Backup e Restauração
// ---------------------------------------------------------------------

// Esquema fixo de colunas de cada aba, na ordem em que foram criadas em
// getSheet(). É usado tanto para montar o backup quanto para restaurar,
// garantindo que os dados voltem exatamente para as colunas certas mesmo
// que a ordem das chaves no JSON varie.
var ESQUEMA_ABAS = {};
ESQUEMA_ABAS[SHEET_ANALISTAS] = ['ID', 'Nome', 'DataCadastro'];
ESQUEMA_ABAS[SHEET_PROCESSOS] = ['ID', 'Nome', 'DataCadastro'];
ESQUEMA_ABAS[SHEET_REGISTROS] = ['ID', 'Data', 'TipoProcesso', 'Quantidade', 'Analista', 'DataHoraRegistro'];
ESQUEMA_ABAS[SHEET_USUARIOS] = ['ID', 'Usuario', 'Senha', 'Nivel', 'DataCadastro'];

/**
 * Monta um backup completo com TODOS os dados das 4 abas, incluindo a
 * senha (já em formato de hash, nunca em texto puro) para que a restauração
 * devolva o sistema a um estado 100% funcional, inclusive para login.
 */
function getBackupCompleto() {
  var registros = sheetToObjects(getSheet(SHEET_REGISTROS));
  registros.forEach(function (r) {
    if (Object.prototype.toString.call(r.Data) === '[object Date]') {
      r.Data = Utilities.formatDate(r.Data, TIMEZONE, 'yyyy-MM-dd');
    }
  });
  return {
    versao: 1,
    geradoEm: nowDataHora(),
    planilha: SpreadsheetApp.getActiveSpreadsheet().getName(),
    analistas: sheetToObjects(getSheet(SHEET_ANALISTAS)),
    processos: sheetToObjects(getSheet(SHEET_PROCESSOS)),
    registros: registros,
    usuarios: sheetToObjects(getSheet(SHEET_USUARIOS))
  };
}

/**
 * Restaura um backup completo, sobrescrevendo o conteúdo atual das 4 abas.
 * Apenas administradores podem executar esta ação. É uma operação
 * destrutiva: os dados atuais são substituídos pelos dados do backup.
 */
function restaurarBackup(dados, solicitanteNivel) {
  if (solicitanteNivel !== 'administrador') {
    throw new Error('Apenas administradores podem restaurar um backup.');
  }
  if (!dados || typeof dados !== 'object') {
    throw new Error('Arquivo de backup inválido ou vazio.');
  }
  var abasEsperadas = ['analistas', 'processos', 'registros', 'usuarios'];
  var temAlguma = abasEsperadas.some(function (k) { return Array.isArray(dados[k]); });
  if (!temAlguma) {
    throw new Error('O arquivo enviado não parece ser um backup válido deste sistema.');
  }

  restaurarAba(SHEET_ANALISTAS, dados.analistas);
  restaurarAba(SHEET_PROCESSOS, dados.processos);
  restaurarAba(SHEET_REGISTROS, dados.registros);
  restaurarAba(SHEET_USUARIOS, dados.usuarios);

  // Garante que sempre sobre pelo menos um administrador após a
  // restauração, para que o sistema não fique inacessível.
  var usuariosFinal = sheetToObjects(getSheet(SHEET_USUARIOS));
  var temAdmin = usuariosFinal.some(function (u) { return u.Nivel === 'administrador'; });
  if (!temAdmin) {
    var sheet = getSheet(SHEET_USUARIOS);
    sheet.appendRow([Utilities.getUuid(), 'admin', hashSenha('admin123'), 'administrador', nowDataHora()]);
  }

  return true;
}

function restaurarAba(sheetName, itens) {
  if (!Array.isArray(itens)) return; // aba ausente no backup: mantém como está
  var headers = ESQUEMA_ABAS[sheetName];
  var sheet = getSheet(sheetName);
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, sheet.getLastColumn()).clearContent();
  }
  if (!itens.length) return;
  var linhas = itens.map(function (item) {
    return headers.map(function (h) {
      var v = item[h];
      return (v === undefined || v === null) ? '' : v;
    });
  });
  sheet.getRange(2, 1, linhas.length, headers.length).setValues(linhas);
}

// ---------------------------------------------------------------------
// Reset de emergência (uso manual, fora do app)
// ---------------------------------------------------------------------
// Esta função NÃO é acessível pela internet — ela não está no roteador
// do doPost, então só pode ser executada por quem tem acesso ao editor
// do Apps Script (Extensões > Apps Script), manualmente.
//
// Use isto apenas se TODOS os administradores perderam a senha e não há
// mais ninguém com acesso para redefinir pela tela "Usuários" do app.
//
// COMO USAR:
// 1. Abra Extensões > Apps Script na planilha deste sistema.
// 2. Selecione esta função (resetEmergenciaAdmin) no seletor de funções,
//    no topo da barra de ferramentas do editor.
// 3. Clique em "Executar". Autorize se for pedido.
// 4. Veja o resultado em Ver > Registros (Execution log).
// 5. Entre no app com o usuário/senha informados no log e troque a senha
//    imediatamente em "Minha conta".
function resetEmergenciaAdmin() {
  var USUARIO_ALVO = 'admin';      // troque aqui se quiser resetar outro usuário administrador
  var SENHA_TEMPORARIA = 'reset' + Math.floor(1000 + Math.random() * 9000);

  var sheet = getSheet(SHEET_USUARIOS);
  var values = sheet.getDataRange().getValues();
  var headers = values[0];
  var colUsuario = headers.indexOf('Usuario');
  var colSenha = headers.indexOf('Senha');
  var colNivel = headers.indexOf('Nivel');

  for (var i = 1; i < values.length; i++) {
    if (values[i][colUsuario].toString().trim().toLowerCase() === USUARIO_ALVO.toLowerCase()) {
      sheet.getRange(i + 1, colSenha + 1).setValue(hashSenha(SENHA_TEMPORARIA));
      Logger.log('Senha redefinida para o usuário "%s". Nova senha temporária: %s', USUARIO_ALVO, SENHA_TEMPORARIA);
      Logger.log('Entre no app e troque essa senha imediatamente em "Minha conta".');
      return;
    }
  }

  // Usuário alvo não existe: cria um administrador novo do zero.
  var id = Utilities.getUuid();
  sheet.appendRow([id, USUARIO_ALVO, hashSenha(SENHA_TEMPORARIA), 'administrador', nowDataHora()]);
  Logger.log('Usuário "%s" não existia. Administrador novo criado. Senha temporária: %s', USUARIO_ALVO, SENHA_TEMPORARIA);
  Logger.log('Entre no app e troque essa senha imediatamente em "Minha conta".');
}

function jsonOutput(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
