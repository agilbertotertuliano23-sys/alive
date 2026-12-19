<?php
// Alive · recebe a corrida (e as filmagens) enviadas pelo botão "Enviar para análise".
// Guarda numa pasta fora do site (alive-envios, ao lado de public_html). Se não puder, usa _envios com acesso negado.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

const MAX_CORRIDA = 3 * 1024 * 1024;      // 3 MB de JSON
const MAX_VIDEO   = 40 * 1024 * 1024;     // 40 MB por filmagem
const MAX_VIDEOS  = 5;                    // por envio
const MAX_ENVIOS  = 300;                  // pastas guardadas

function sai(int $codigo, string $msg, array $extra = []): void {
  http_response_code($codigo);
  echo json_encode(['ok' => $codigo < 300, 'msg' => $msg] + $extra, JSON_UNESCAPED_UNICODE);
  exit;
}

function pastaBase(): string {
  $env = getenv('ALIVE_ENVIOS');
  if ($env) { @mkdir($env, 0750, true); return $env; }
  $fora = dirname(__DIR__, 2) . '/alive-envios';
  if ((is_dir($fora) && is_writable($fora)) || (!file_exists($fora) && @mkdir($fora, 0750, true))) return $fora;
  $dentro = dirname(__DIR__) . '/_envios';
  if (!is_dir($dentro)) @mkdir($dentro, 0750, true);
  @file_put_contents($dentro . '/.htaccess', "Require all denied\nDeny from all\n");
  return $dentro;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') sai(405, 'Use POST.');
$base = pastaBase();
if (!is_dir($base) || !is_writable($base)) sai(500, 'Pasta de envios indisponível.');
$acao = $_POST['acao'] ?? '';

if ($acao === 'corrida') {
  if (count(glob($base . '/*', GLOB_ONLYDIR) ?: []) >= MAX_ENVIOS) sai(507, 'Limite de envios atingido.');
  $dados = $_POST['dados'] ?? '';
  if ($dados === '' || strlen($dados) > MAX_CORRIDA) sai(413, 'Corrida vazia ou grande demais.');
  $j = json_decode($dados, true);
  if (!is_array($j) || ($j['app'] ?? '') !== 'Alive' || !isset($j['sessao']['id'], $j['sessao']['resumo'])) sai(422, 'Arquivo de corrida inválido.');
  $id = date('Ymd-His') . '-' . bin2hex(random_bytes(4));
  $dir = $base . '/' . $id;
  if (!mkdir($dir, 0750)) sai(500, 'Não consegui criar a pasta do envio.');
  file_put_contents($dir . '/corrida.json', json_encode($j, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
  $nota = trim((string)($_POST['nota'] ?? ''));
  if ($nota !== '') file_put_contents($dir . '/nota.txt', mb_substr($nota, 0, 500));
  sai(200, 'Corrida recebida.', ['envio' => $id]);
}

if ($acao === 'clipe') {
  $id = $_POST['envio'] ?? '';
  if (!preg_match('/^\d{8}-\d{6}-[a-f0-9]{8}$/', $id) || !is_dir($base . '/' . $id)) sai(404, 'Envio não encontrado.');
  $arq = $_FILES['video'] ?? null;
  if (!$arq || $arq['error'] !== UPLOAD_ERR_OK) sai(400, 'Filmagem não recebida (código ' . ($arq['error'] ?? '?') . ').');
  if ($arq['size'] <= 0 || $arq['size'] > MAX_VIDEO) sai(413, 'Filmagem vazia ou grande demais.');
  $cabeca = file_get_contents($arq['tmp_name'], false, null, 0, 12);
  $ext = str_starts_with($cabeca, "\x1A\x45\xDF\xA3") ? 'webm' : (substr($cabeca, 4, 4) === 'ftyp' ? 'mp4' : null);
  if (!$ext) sai(415, 'Formato de vídeo não aceito.');
  $dir = $base . '/' . $id;
  $n = count(glob($dir . '/clipe-*') ?: []) + 1;
  if ($n > MAX_VIDEOS) sai(429, 'Filmagens demais neste envio.');
  if (!move_uploaded_file($arq['tmp_name'], "$dir/clipe-$n.$ext")) sai(500, 'Não consegui guardar a filmagem.');
  sai(200, 'Filmagem recebida.', ['envio' => $id, 'arquivo' => "clipe-$n.$ext"]);
}

sai(400, 'Ação desconhecida.');
