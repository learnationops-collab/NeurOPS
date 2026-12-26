<?php
// Lo corre leer.sh, que le antepone $F (los filtros en base64). Va directo a la base, en una transacción de solo lectura.
$p = ['dias' => 7, 'limite' => 60];
foreach (explode("\n", trim(base64_decode($F))) as $l) {
    if (! str_contains($l, '=')) { continue; }
    [$k, $v] = explode('=', trim($l), 2);
    if (! in_array($k, ['canales', 'canal', 'dias', 'buscar', 'persona', 'hilo', 'directas', 'limite'], true)) { exit("Filtro desconocido: $k\n"); }
    $p[$k] = $v;
}
$e = fn ($k) => getenv($k) ?: '';
$db = new PDO("mysql:host={$e('DB_HOST')};port={$e('DB_PORT')};dbname={$e('DB_DATABASE')};charset=utf8mb4", $e('DB_USERNAME'), $e('DB_PASSWORD'),
    [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
$db->exec('SET SESSION TRANSACTION READ ONLY');
$desde = gmdate('Y-m-d H:i:s', time() - max(1, (int) $p['dias']) * 86400);
$hora = fn ($t) => (new DateTime($t, new DateTimeZone('UTC')))->setTimezone(new DateTimeZone('America/Argentina/Buenos_Aires'))->format('d/m H:i');

// Los canales del equipo. Las directas son de sus dos personas y los hilos de alumnos llevan datos personales: afuera,
// salvo `directas=<correo>`, que trae solo las de esa persona.
$donde = ["c.type <> 'private'"];
$con = [];
if (! empty($p['directas'])) {
    $u = $db->prepare('select id from users where email = ?');
    $u->execute([$p['directas']]);
    $id = $u->fetchColumn() ?: exit("No hay cuenta con ese correo en la Academia\n");
    $donde = ["(c.slug like ? or c.slug like ?)"];
    $con = ["dm-$id-%", "dm-%-$id"];
}
if (isset($p['canales'])) {
    $s = $db->prepare('select c.slug, c.name, count(m.id) n, max(m.created_at) ult from chat_channels c join chat_messages m on m.channel_id = c.id
        where '.implode(' and ', $donde).' and m.created_at >= ? group by c.id, c.slug, c.name order by n desc');
    $s->execute([...$con, $desde]);
    foreach ($s as $r) { echo "{$r['slug']} | {$r['name']} | {$r['n']} mensajes | último {$hora($r['ult'])}\n"; }
    exit;
}
if (! empty($p['hilo'])) {
    array_push($donde, '(m.id = ? or m.parent_id = ?)');
    array_push($con, (int) $p['hilo'], (int) $p['hilo']);
} else {
    $donde[] = 'm.created_at >= ?';
    $con[] = $desde;
}
if (! empty($p['canal'])) { $donde[] = 'c.slug = ?'; $con[] = $p['canal']; }
if (! empty($p['persona'])) { $donde[] = 'u.name like ?'; $con[] = "%{$p['persona']}%"; }
if (! empty($p['buscar'])) { $donde[] = 'm.content like ?'; $con[] = "%{$p['buscar']}%"; }
$limite = min(300, max(1, (int) $p['limite']));
$s = $db->prepare('select m.id, m.parent_id, m.content, m.meta, m.created_at, c.slug, u.name from chat_messages m join chat_channels c on c.id = m.channel_id
    left join users u on u.id = m.user_id where '.implode(' and ', $donde).' order by m.id desc limit '.($limite + 1));
$s->execute($con);
$filas = $s->fetchAll();
$mas = count($filas) > $limite;
foreach (array_reverse(array_slice($filas, 0, $limite)) as $r) {
    $meta = json_decode($r['meta'] ?? '', true) ?: [];
    if (! empty($meta['deleted_at'])) { continue; }
    $autor = $r['name'] ?? (is_string($meta['author'] ?? null) ? $meta['author'] : ($meta['author']['name'] ?? 'Aviso automático'));
    $extra = ($r['parent_id'] ? " (responde a #{$r['parent_id']})" : '').(empty($meta['files']) ? '' : ' [adjunto]').(empty($meta['card']) ? '' : ' [tarjeta]');
    echo "#{$r['id']} {$hora($r['created_at'])} {$r['slug']} · {$autor}{$extra}\n  ".str_replace("\n", "\n  ", mb_substr(trim((string) $r['content']), 0, 1500))."\n";
}
echo $filas ? '' : "Sin mensajes con esos filtros.\n";
echo $mas ? "(hay más: subí limite o achicá el período)\n" : '';
