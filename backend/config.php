<?php

declare(strict_types=1);

return [
    'db_host' => getenv('DB_HOST') ?: '127.0.0.1',
    'db_port' => getenv('DB_PORT') ?: '3306',
    'db_name' => getenv('DB_NAME') ?: 'puertaapuerta',
    'db_user' => getenv('DB_USER') ?: 'root',
    'db_pass' => getenv('DB_PASS') ?: '',
    'cors_origin' => getenv('CORS_ORIGIN') ?: '*',
    'token_ttl_days' => 30,
    'vapid_subject' => getenv('VAPID_SUBJECT') ?: 'mailto:admin@rutasco.local',
    'vapid_public' => getenv('VAPID_PUBLIC_KEY') ?: '',
    'vapid_private' => getenv('VAPID_PRIVATE_KEY') ?: '',
    'cron_secret' => getenv('CRON_SECRET') ?: '',
    'operator_phone' => getenv('OPERATOR_PHONE') ?: '',
];
