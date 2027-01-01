<?php
// Wzór ustawień serwera TURN dla trybu online. Skopiuj jako mp-config.php i wpisz własne dane.
// Plik mp-config.php nie trafia do repozytorium (.gitignore).
// TURN przekazuje jazdę i głos, gdy dwa urządzenia nie mogą połączyć się bezpośrednio (typowe na 4G/5G).
// Pusta lista = gra działa bez TURN.
const TURN_SERVERS = [
    [
        'urls' => ['turn:free.expressturn.com:3478?transport=udp', 'turn:free.expressturn.com:3478?transport=tcp'],
        'username' => 'TWOJ_LOGIN',
        'credential' => 'TWOJE_HASLO',
    ],
];
