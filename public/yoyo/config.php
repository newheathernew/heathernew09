<?php
// Secrets and saved progress live outside public_html, in yoyo-private/ next to it,
// so the repo (public on GitHub) never holds the PIN and a deploy's rsync --delete
// can never wipe the saved tricks.
//   yoyo-private/pin.txt    the saving PIN (one line)
//   yoyo-private/.htpasswd  the page password, used by ../.htaccess
//   yoyo-private/tricks.php saved progress, made on the first save
define('YOYO_PRIVATE', dirname(__DIR__, 2) . '/yoyo-private');
define('YOYO_PIN', trim((string)@file_get_contents(YOYO_PRIVATE . '/pin.txt')) ?: 'change-me');
